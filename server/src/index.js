require('dotenv').config();
const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const { hasDb, checkDb } = require('./db');
const { orderStore } = require('./store/orderStore');
const settingsStore = require('./store/settingsStore');

const app = express();
app.use(cors({ origin: process.env.CLIENT_ORIGIN || true, credentials: true }));
app.use(express.json());
app.use(cookieParser());

app.get('/api/health', async (req, res) => {
  const db = await checkDb();
  const { supabasePricing } = require('./pricing/supabaseSource');
  res.json({
    ok: true,
    catalog: process.env.CATALOG_SOURCE || 'mock',
    storage: hasDb && db.connected ? 'mysql' : 'memory',
    pricingEngine: supabasePricing.configured ? 'supabase' : 'local',
    db,
  });
});

app.use('/api/auth', require('./routes/auth'));
app.use('/api/catalog', require('./routes/catalog'));
app.use('/api/pricing', require('./routes/pricing'));
app.use('/api/geo', require('./routes/geo'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/admin', require('./routes/admin'));

/* ---- Serving the built client ----
 *
 * In development Vite serves the app and proxies /api here. In production there
 * is no Vite, and nothing was serving the React build at all — the API would
 * come up and the site would be a 404. One Node process now serves both, which
 * also means one port to expose and no CORS between them.
 *
 * Mounted after every /api route so it can never shadow one, and before the
 * 404 handler so unknown paths still reach the SPA.
 */
const CLIENT_DIST = process.env.CLIENT_DIST || path.join(__dirname, '..', '..', 'client', 'dist');

if (fs.existsSync(path.join(CLIENT_DIST, 'index.html'))) {
  // Hashed assets are immutable; index.html must never be cached or a deploy
  // leaves people on the old bundle.
  app.use(express.static(CLIENT_DIST, {
    index: false,
    setHeaders(res, filePath) {
      if (/\/assets\//.test(filePath)) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      }
    },
  }));

  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.set('Cache-Control', 'no-cache');
    res.sendFile(path.join(CLIENT_DIST, 'index.html'));
  });
  console.log('client: serving build from', CLIENT_DIST);
} else {
  console.log('client: no build found at', CLIENT_DIST, '(fine in development)');
}

app.use((req, res) => res.status(404).json({ error: 'Route not found' }));
app.use((err, req, res, next) => {
  // A malformed JSON body is the caller's problem, not a server fault, and
  // reporting it as 500 sends people hunting in the wrong place.
  if (err?.type === 'entity.parse.failed' || err instanceof SyntaxError) {
    return res.status(400).json({
      error: 'That request body is not valid JSON',
      detail: err.message,
    });
  }
  /* Errors that carry a 4xx statusCode are verdicts about the request —
   * InvalidModeError, UnpricedPartError — and the caller needs to see which one
   * and why. Anything else stays a generic 500: a server fault must not leak
   * internals, and PricingConfigError in particular names our settings shape. */
  const status = Number(err?.statusCode);
  if (Number.isInteger(status) && status >= 400 && status < 500) {
    const body = { error: err.message };
    if (err.allowed) body.allowed = err.allowed;
    if (err.parts) body.parts = err.parts;
    if (err.block) body.block = err.block;
    return res.status(status).json(body);
  }

  console.error(err);
  res.status(500).json({ error: 'Something broke on our side. Try again.' });
});

/* A background rejection used to kill the process outright, which looks from
 * the client like ECONNRESET followed by ECONNREFUSED and says nothing about
 * why. Log it loudly and keep serving: an unhandled rejection in a cache write
 * or an audit entry is not a reason to take the shop offline. */
process.on('unhandledRejection', (reason) => {
  console.error('UNHANDLED REJECTION (server kept running):', reason);
});

// An uncaught exception is a different matter — state may be unsound — so this
// reports properly and then exits, rather than dying silently.
process.on('uncaughtException', (err) => {
  console.error('UNCAUGHT EXCEPTION — shutting down:', err);
  process.exit(1);
});

/* Things that fail silently in production and are miserable to diagnose, so
 * they are checked at boot instead. */
if (process.env.NODE_ENV === 'production') {
  const problems = [];
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET === 'dev-only-change-me') {
    problems.push('JWT_SECRET is unset or still the development default');
  }
  if (!process.env.ADMIN_KEY || process.env.ADMIN_KEY === 'vrijji-dev') {
    problems.push('ADMIN_KEY is unset or still the development default');
  }
  if (process.env.SEED_DEMO_ORDERS === 'true') {
    problems.push('SEED_DEMO_ORDERS is true — demo orders would be created in production');
  }
  if (!process.env.CLIENT_ORIGIN) {
    problems.push('CLIENT_ORIGIN is unset — set it to your https:// domain');
  }
  if (problems.length) {
    console.error('\nREFUSING TO START IN PRODUCTION:');
    problems.forEach((p) => console.error('  - ' + p));
    console.error('\nFix these in .env and start again.\n');
    process.exit(1);
  }
  // Session cookies are set `secure` in production, so they are simply not
  // stored over plain HTTP and sign-in fails with no visible error.
  if (!/^https:/.test(process.env.CLIENT_ORIGIN)) {
    console.warn('WARNING: CLIENT_ORIGIN is not https. Sign-in cookies are marked');
    console.warn('secure in production and browsers will discard them over http.');
  }
}

const port = process.env.PORT || 4000;

(async () => {
  if (hasDb) {
    const db = await checkDb();
    if (db.connected) console.log('storage: mysql');
    else console.warn('storage: DATABASE_URL is set but unreachable —', db.reason);
  } else {
    console.log('storage: in-memory (set DATABASE_URL to persist orders)');
  }

  // Saved pricing rates come back before the first request, so an admin edit
  // survives a restart rather than silently reverting to the code defaults.
  const rates = await settingsStore.load();
  console.log(rates.loaded
    ? `pricing: ${rates.keys} setting groups loaded from the database`
    : `pricing: using code defaults (${rates.reason})`);

  // Demo orders so the operations panel opens onto a populated queue.
  //
  // On memory this is on by default (nothing there is real). On a database it
  // must be switched on deliberately with SEED_DEMO_ORDERS=true, and even then
  // it does nothing unless the order table is empty — so it can never mix demo
  // rows into a live book or duplicate on restart.
  const wantSeed = hasDb
    ? process.env.SEED_DEMO_ORDERS === 'true'
    : process.env.SEED_DEMO_ORDERS !== 'false';

  if (wantSeed) {
    try {
      const r = await require('./data/demoOrders').seed(orderStore);
      if (r.skipped) console.log(`demo orders: skipped (${r.reason})`);
      else console.log(`demo orders: seeded ${r.made} for the operations panel`);
    } catch (e) {
      // A failed demo seed must never stop the server starting.
      console.warn('demo orders: seeding failed —', e.message);
    }
  }

  app.listen(port, () => console.log('vrijji api on :' + port));
})();
