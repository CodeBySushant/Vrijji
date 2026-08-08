require('dotenv').config();
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const { hasDb, checkDb } = require('./db');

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
  app.listen(port, () => console.log('vrijji api on :' + port));
})();
