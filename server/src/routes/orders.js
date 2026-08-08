const router = require('express').Router();
const { provider } = require('../catalog');
const { priceOrder } = require('../pricing');

// In-memory store for the MVP demo. Swap for Prisma once MySQL is provisioned;
// the shape below mirrors the Order / OrderItem models exactly.
const ORDERS = new Map();

const orderNo = () =>
  'VJ' + Date.now().toString(36).toUpperCase().slice(-6) +
  Math.floor(Math.random() * 90 + 10);

const INDIA_STEPS = ['PLACED', 'PROCURING', 'SUPPLIER_SHIPPED', 'AT_HUB'];
const NEPAL_STEPS = ['EXPORT_READY', 'IN_TRANSIT', 'CUSTOMS', 'OUT_FOR_DELIVERY', 'DELIVERED'];

router.post('/', async (req, res, next) => {
  try {
    const { items = [], mode = 'ROAD', address = {}, advanceNpr = 0 } = req.body;

    const required = ['fullName', 'phone', 'province', 'district', 'municipality', 'ward', 'tole'];
    const missing = required.filter((k) => !String(address[k] ?? '').trim());
    if (missing.length) {
      return res.status(400).json({ error: 'Address incomplete', missing });
    }

    const lines = [];
    for (const it of items) {
      const part = await provider.getPartBySlug(it.slug);
      if (part) lines.push({ part, qty: Math.max(1, Number(it.qty) || 1) });
    }
    if (!lines.length) return res.status(400).json({ error: 'Cart is empty' });

    const quote = priceOrder(lines, mode);
    const no = orderNo();

    const order = {
      orderNo: no,
      placedAt: new Date().toISOString(),
      logisticsMode: mode,
      statusIndia: 'PLACED',
      statusNepal: 'PENDING',
      address,
      // Snapshotted. Never recomputed from live supplier data.
      items: lines.map((l) => ({
        slug: l.part.slug,
        name: l.part.name,
        brand: l.part.brand,
        category: l.part.category,
        qty: l.qty,
        unitPriceInr: l.part.priceInr,
        unitLandedNpr: Math.round(l.part.priceInr * quote.fxRate),
      })),
      quote,
      advanceNpr: Number(advanceNpr) || 0,
      codDueNpr: quote.total - (Number(advanceNpr) || 0),
      timeline: { india: INDIA_STEPS, nepal: NEPAL_STEPS },
    };

    ORDERS.set(no, order);
    res.status(201).json(order);
  } catch (e) { next(e); }
});

router.get('/:orderNo', (req, res) => {
  const order = ORDERS.get(req.params.orderNo.toUpperCase());
  if (!order) return res.status(404).json({ error: 'No order with that number' });
  res.json(order);
});

module.exports = router;
