require('dotenv').config();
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
