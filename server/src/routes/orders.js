const router = require('express').Router();
const { provider } = require('../catalog');
const { priceOrder } = require('../pricing');
const { orderStore } = require('../store/orderStore');

const REQUIRED = ['fullName', 'phone', 'province', 'district', 'municipality', 'ward', 'tole'];

// Resolve slugs against the live catalogue rather than trusting client prices.
async function resolveLines(items) {
  const lines = [];
  for (const it of items || []) {
    const part = await provider.getPartBySlug(it.slug);
    if (part) lines.push({ part, qty: Math.max(1, Number(it.qty) || 1) });
  }
  return lines;
}

router.post('/', async (req, res, next) => {
  try {
    const { items = [], mode = 'ROAD', address = {}, advanceNpr = 0 } = req.body;

    const missing = REQUIRED.filter((k) => !String(address[k] ?? '').trim());
    if (missing.length) return res.status(400).json({ error: 'Address incomplete', missing });

    const lines = await resolveLines(items);
    if (!lines.length) return res.status(400).json({ error: 'Cart is empty' });

    const quote = priceOrder(lines, mode);

    const order = await orderStore.create({
      lines,
      quote,
      mode,
      address: { ...address, ward: Number(address.ward) || 0 },
      advanceNpr: Number(advanceNpr) || 0,
    });

    res.status(201).json(order);
  } catch (e) { next(e); }
});

router.get('/:orderNo', async (req, res, next) => {
  try {
    const order = await orderStore.findByNo(req.params.orderNo.toUpperCase());
    if (!order) return res.status(404).json({ error: 'No order with that number' });
    res.json(order);
  } catch (e) { next(e); }
});

// Ops endpoints — the admin panel will sit on these.
router.get('/', async (req, res, next) => {
  try {
    res.json(await orderStore.list({
      limit: Number(req.query.limit) || 50,
      status: req.query.status,
    }));
  } catch (e) { next(e); }
});

router.patch('/:orderNo/status', async (req, res, next) => {
  try {
    const updated = await orderStore.setStatus(req.params.orderNo.toUpperCase(), {
      statusIndia: req.body.statusIndia,
      statusNepal: req.body.statusNepal,
    });
    if (!updated) return res.status(404).json({ error: 'No order with that number' });
    res.json(updated);
  } catch (e) { next(e); }
});

module.exports = router;
