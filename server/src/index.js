require('dotenv').config();
const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors({ origin: process.env.CLIENT_ORIGIN || '*' }));
app.use(express.json());

app.get('/api/health', (req, res) =>
  res.json({ ok: true, catalog: process.env.CATALOG_SOURCE || 'mock' })
);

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
app.listen(port, () => console.log('vrijji api on :' + port));
