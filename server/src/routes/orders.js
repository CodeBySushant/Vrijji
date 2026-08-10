const router = require('express').Router();
const { provider } = require('../catalog');
const {
  priceOrder,
  carriageBlock,
  UnpricedPartError,
  ModeNotAllowedError,
} = require('../pricing');
const { orderStore } = require('../store/orderStore');
const { requireAdmin } = require('../middleware/requireAdmin');
const { currentUserId, requireUser } = require('../middleware/currentUser');
const { geoStore } = require('../store/geoStore');
const { advanceFor } = require('../pricing');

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

/* ---------------------------------------------------------------- public */

router.post('/', async (req, res, next) => {
  try {
    const { items = [], mode = 'ROAD', address = {}, advanceNpr = 0 } = req.body;

    const missing = REQUIRED.filter((k) => !String(address[k] ?? '').trim());
    if (missing.length) return res.status(400).json({ error: 'Address incomplete', missing });

    const lines = await resolveLines(items);
    if (!lines.length) return res.status(400).json({ error: 'Cart is empty' });

    // Refuse a district we cannot reach before taking anyone's money. §9 asks
    // for this; accepting COD for an undeliverable address is the worst way to
    // find out.
    const service = await geoStore.check(address.district);
    if (!service.serviceable) {
      return res.status(409).json({
        error: `We do not deliver to ${address.district} yet`,
        district: address.district,
        reason: service.reason,
      });
    }

    // Enforced here, not just hidden in the UI — a hand-built request must not
    // be able to put a battery on a plane.
    const block = carriageBlock(lines, mode);
    if (block) {
      return res.status(409).json({
        error: `This order cannot travel by ${String(mode).toLowerCase()}`,
        block,
      });
    }

    let quote;
    try {
      quote = priceOrder(lines, mode);
    } catch (e) {
      // An unpriced line is a bad cart, not a server fault.
      if (e instanceof UnpricedPartError) {
        return res.status(409).json({ error: e.message, parts: e.parts });
      }
      throw e;
    }

    // Remote-district surcharge rides on the quote as its own line so the
    // customer sees why the figure differs from the product page.
    if (service.surchargeNpr > 0) {
      quote.breakdown.push({
        key: 'serviceSurcharge',
        label: 'Remote area delivery',
        npr: service.surchargeNpr,
        always: true,
      });
      quote.total += service.surchargeNpr;
      quote.surchargeNpr = service.surchargeNpr;
      // Allocation stays exact: the surcharge lands on the last line.
      if (quote.lines?.length) {
        const last = quote.lines[quote.lines.length - 1];
        last.lineNpr += service.surchargeNpr;
        last.unitNpr = Math.round(last.lineNpr / last.qty);
      }
    }

    // The advance policy decides the split; a client-supplied figure is only
    // honoured when it meets or exceeds what policy requires.
    const policy = advanceFor(quote.total);
    const offered = Math.max(0, Math.min(Number(advanceNpr) || 0, quote.total));

    // Compare what the customer actually offered, not the corrected figure —
    // clamping first meant the guard could never fire.
    if (policy.required && offered < policy.amountNpr) {
      return res.status(409).json({
        error: 'This order needs an advance payment before we can source it',
        advance: policy,
      });
    }

    // Paying more than required is allowed; paying less is not.
    const takeAdvance = Math.max(policy.amountNpr, offered);

    const order = await orderStore.create({
      lines,
      quote,
      mode,
      address: { ...address, ward: Number(address.ward) || 0 },
      advanceNpr: takeAdvance,
      // Guests still check out; a signed-in customer gets the order linked so
      // it appears under "My orders" rather than being findable only by number.
      userId: currentUserId(req),
    });

    res.status(201).json(order);
  } catch (e) { next(e); }
});

// A customer's own order history. Declared before /:orderNo, otherwise the
// param route would treat "mine" as an order number.
router.get('/mine', requireUser, async (req, res, next) => {
  try {
    const rows = await orderStore.listForUser(req.userId, { limit: 50 });
    res.json({ total: rows.length, rows });
  } catch (e) { next(e); }
});

// Tracking by order number. Public by design — a customer checking their own
// order has no account in the MVP, and the number is the only thing they hold.
// This is safe only because order numbers are high-entropy and unguessable;
// if account-based orders land, scope this to the signed-in user instead.
router.get('/:orderNo', async (req, res, next) => {
  try {
    const order = await orderStore.findByNo(req.params.orderNo.toUpperCase());
    if (!order) return res.status(404).json({ error: 'No order with that number' });
    res.json(order);
  } catch (e) { next(e); }
});

/* ------------------------------------------------------------ operators */
//
// These two used to be open. Listing every order exposed every customer's name,
// phone number and delivery address, and the status endpoint let anyone mark any
// order delivered. The operations panel calls /api/admin/orders instead; these
// stay for compatibility but now require the same admin session.

router.get('/', requireAdmin, async (req, res, next) => {
  try {
    res.json(await orderStore.list({
      limit: Number(req.query.limit) || 50,
      status: req.query.status,
    }));
  } catch (e) { next(e); }
});

router.patch('/:orderNo/status', requireAdmin, async (req, res, next) => {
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
