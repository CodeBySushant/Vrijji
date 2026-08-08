const router = require('express').Router();
const { provider } = require('../catalog');
const { priceOrder, getSettings } = require('../pricing');

// Quote a whole cart as one consolidated shipment.
router.post('/quote', async (req, res, next) => {
  try {
    const { items = [], mode = 'ROAD' } = req.body;
    const lines = [];
    for (const it of items) {
      const part = await provider.getPartBySlug(it.slug);
      if (part) lines.push({ part, qty: Math.max(1, Number(it.qty) || 1) });
    }
    if (!lines.length) return res.status(400).json({ error: 'Cart is empty' });
    res.json(priceOrder(lines, mode));
  } catch (e) { next(e); }
});

router.get('/settings', (req, res) => res.json(getSettings()));
module.exports = router;
