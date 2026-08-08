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
  res.json({
    ok: true,
    catalog: process.env.CATALOG_SOURCE || 'mock',
    storage: hasDb && db.connected ? 'mysql' : 'memory',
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
  console.error(err);
  res.status(500).json({ error: 'Something broke on our side. Try again.' });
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

  // Demo orders so the operations panel opens onto a populated queue without
  // MySQL. In-memory only — this can never reach a real database.
  // Set SEED_DEMO_ORDERS=false to start empty.
  if (!hasDb && process.env.SEED_DEMO_ORDERS !== 'false') {
    const count = await require('./data/demoOrders').seed(orderStore);
    console.log(`seeded ${count} demo orders for the operations panel`);
  }

  app.listen(port, () => console.log('vrijji api on :' + port));
})();
