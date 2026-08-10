const router = require('express').Router();
const jwt = require('jsonwebtoken');
const { orderStore } = require('../store/orderStore');
const { opsStore } = require('../store/opsStore');
const { partCacheStore } = require('../store/partCacheStore');
const { auditStore } = require('../store/auditStore');
const { geoStore } = require('../store/geoStore');
const { getSettings, DEFAULTS } = require('../pricing');
const settingsStore = require('../store/settingsStore');
const { requireAdmin, COOKIE, SECRET } = require('../middleware/requireAdmin');
const geo = require('../data/nepalGeo');

const ADMIN_KEY = process.env.ADMIN_KEY || 'vrijji-dev';
const MAX_AGE = 12 * 60 * 60 * 1000; // 12h — an ops shift, not a month

/* ------------------------------------------------------------------ session */

// The panel lives at /admin with no link anywhere on the storefront. Obscurity
// is not the control though — this passcode gates every route below it.
router.post('/session', (req, res) => {
  const key = String(req.body?.key || '');
  if (!key || key !== ADMIN_KEY) {
    return res.status(401).json({ error: 'That passcode is not right.' });
  }
  const token = jwt.sign({ scope: 'admin' }, SECRET, { expiresIn: '12h' });
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: MAX_AGE,
    path: '/',
  });
  res.json({ ok: true });
});

router.post('/logout', (req, res) => {
  res.clearCookie(COOKIE, { path: '/' });
  res.json({ ok: true });
});

router.get('/session', (req, res) => {
  try {
    const claims = jwt.verify(req.cookies?.[COOKIE] || '', SECRET);
    res.json({ signedIn: claims.scope === 'admin' });
  } catch {
    res.json({ signedIn: false });
  }
});

// Everything past this point is operators only.
router.use(requireAdmin);

/* -------------------------------------------------------------- enrichment */

const INDIA_STEPS = ['PLACED', 'PROCURING', 'SUPPLIER_SHIPPED', 'AT_HUB'];
const NEPAL_STEPS = ['EXPORT_READY', 'IN_TRANSIT', 'CUSTOMS', 'OUT_FOR_DELIVERY', 'DELIVERED'];

const hoursSince = (iso) => (Date.now() - new Date(iso).getTime()) / 36e5;

/** Estimated weight from the part snapshots stored on the order. */
function estimatedKg(order) {
  return order.items.reduce((sum, i) => sum + (i.weightKg || 0) * i.qty, 0);
}

/** Everything the panel needs that the storefront does not.
 *  Async because ops records are persisted now, not held in memory. */
async function enrich(order) {
  const [weighIn, collection, consignment, opsNotes] = await Promise.all([
    opsStore.getWeighIn(order.orderNo),
    opsStore.getCollection(order.orderNo),
    opsStore.consignmentFor(order.orderNo),
    opsStore.getNotes(order.orderNo),
  ]);
  const estKg = estimatedKg(order);
  const ageHours = hoursSince(order.placedAt);

  return {
    ...order,
    ageHours: Math.round(ageHours * 10) / 10,
    // Late if it has not reached the India hub inside two days.
    stalled: order.statusIndia !== 'AT_HUB' && ageHours > 48,
    estimatedKg: Math.round(estKg * 100) / 100,
    weighIn,
    weightVariancePct:
      weighIn && estKg > 0
        ? Math.round(((weighIn.actualKg - estKg) / estKg) * 1000) / 10
        : null,
    collection,
    consignmentRef: consignment?.ref || null,
    // Seeded rehearsal data, so the panel can label it rather than letting it
    // pass for a real customer order.
    isDemo: typeof order.notes === 'string' && order.notes.includes('[demo-seed]'),
    notes: opsNotes,
  };
}

async function allOrders() {
  const rows = await orderStore.list({ limit: 500 });
  return Promise.all(rows.map(enrich));
}

/* ------------------------------------------------------------------- stats */

router.get('/stats', async (req, res, next) => {
  try {
    const orders = await allOrders();
    const today = new Date().toISOString().slice(0, 10);

    const open = orders.filter(
      (o) => o.statusNepal !== 'DELIVERED' && o.statusIndia !== 'CANCELLED'
    );

    const codOutstanding = orders
      .filter((o) => !o.collection && o.statusIndia !== 'CANCELLED')
      .reduce((n, o) => n + o.codDueNpr, 0);

    const collectedToday = orders
      .filter((o) => o.collection?.at?.slice(0, 10) === today)
      .reduce((n, o) => n + o.collection.collectedNpr, 0);

    // Order count per day for the last 14 days, oldest first.
    const series = [];
    for (let d = 13; d >= 0; d--) {
      const day = new Date(Date.now() - d * 864e5).toISOString().slice(0, 10);
      series.push({ day, count: orders.filter((o) => o.placedAt.slice(0, 10) === day).length });
    }

    const byMode = ['AIR', 'COURIER', 'ROAD'].map((mode) => ({
      mode,
      count: orders.filter((o) => o.logisticsMode === mode).length,
    }));

    const byDistrict = Object.entries(
      orders.reduce((acc, o) => {
        const k = o.address?.district || 'Unknown';
        acc[k] = (acc[k] || 0) + 1;
        return acc;
      }, {})
    )
      .map(([district, count]) => ({ district, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    const s = getSettings();

    res.json({
      totals: {
        orders: orders.length,
        open: open.length,
        delivered: orders.filter((o) => o.statusNepal === 'DELIVERED').length,
        stalled: orders.filter((o) => o.stalled).length,
        gmvNpr: Math.round(orders.reduce((n, o) => n + o.quote.total, 0)),
        marginNpr: Math.round(orders.reduce((n, o) => n + (o.quote.marginNpr || 0), 0)),
        codOutstandingNpr: Math.round(codOutstanding),
        collectedTodayNpr: Math.round(collectedToday),
      },
      series,
      byMode,
      byDistrict,
      pricingLive: {
        freight: s.freight.enabled,
        insurance: s.insurance.enabled,
        duty: s.duty.enabled,
        vat: s.vat.enabled,
        margin: s.margin.enabled,
      },
      storage: process.env.DATABASE_URL ? 'mysql' : 'memory',
      partCache: await partCacheStore.stats(),
      catalog: process.env.CATALOG_SOURCE || 'mock',
    });
  } catch (e) { next(e); }
});

/* ------------------------------------------------------------------ orders */

router.get('/orders', async (req, res, next) => {
  try {
    let rows = await allOrders();
    const { q, mode, leg, status } = req.query;

    if (mode) rows = rows.filter((o) => o.logisticsMode === mode);
    if (status) rows = rows.filter((o) => o.statusIndia === status || o.statusNepal === status);
    if (leg === 'india') rows = rows.filter((o) => o.statusIndia !== 'AT_HUB');
    if (leg === 'nepal') rows = rows.filter((o) => o.statusIndia === 'AT_HUB');
    if (leg === 'stalled') rows = rows.filter((o) => o.stalled);
    if (q) {
      const needle = String(q).toLowerCase();
      rows = rows.filter(
        (o) =>
          o.orderNo.toLowerCase().includes(needle) ||
          (o.address?.fullName || '').toLowerCase().includes(needle) ||
          (o.address?.phone || '').includes(needle) ||
          (o.address?.district || '').toLowerCase().includes(needle)
      );
    }
    res.json({ total: rows.length, rows });
  } catch (e) { next(e); }
});

router.get('/orders/:orderNo', async (req, res, next) => {
  try {
    const order = await orderStore.findByNo(req.params.orderNo.toUpperCase());
    if (!order) return res.status(404).json({ error: 'No order with that number' });
    res.json(await enrich(order));
  } catch (e) { next(e); }
});

router.patch('/orders/:orderNo/status', async (req, res, next) => {
  try {
    const orderNo = req.params.orderNo.toUpperCase();
    const { statusIndia, statusNepal } = req.body || {};

    if (statusIndia && ![...INDIA_STEPS, 'CANCELLED'].includes(statusIndia)) {
      return res.status(400).json({ error: 'Unknown India status' });
    }
    if (statusNepal && !['PENDING', ...NEPAL_STEPS, 'REFUSED', 'FAILED'].includes(statusNepal)) {
      return res.status(400).json({ error: 'Unknown Nepal status' });
    }

    const before = await orderStore.findByNo(orderNo);
    const updated = await orderStore.setStatus(orderNo, { statusIndia, statusNepal });
    if (!updated) return res.status(404).json({ error: 'No order with that number' });

    auditStore.log({
      action: 'order.status', entity: 'order', entityId: orderNo,
      before: before && { statusIndia: before.statusIndia, statusNepal: before.statusNepal },
      after: { statusIndia: updated.statusIndia, statusNepal: updated.statusNepal },
    });
    res.json(await enrich(updated));
  } catch (e) { next(e); }
});

router.post('/orders/:orderNo/notes', async (req, res, next) => {
  try {
    const orderNo = req.params.orderNo.toUpperCase();
    const body = String(req.body?.body || '').trim();
    if (!body) return res.status(400).json({ error: 'Note is empty' });
    await opsStore.addNote(orderNo, { body });
    res.status(201).json({ notes: await opsStore.getNotes(orderNo) });
  } catch (e) { next(e); }
});

/* ------------------------------------------------------------- procurement */

// The consolidated buy-list. One row is one purchase decision, not one order,
// which is how you actually place a bulk order against the supplier.
router.get('/procurement', async (req, res, next) => {
  try {
    const orders = (await allOrders()).filter((o) =>
      ['PLACED', 'PROCURING'].includes(o.statusIndia)
    );

    const lines = new Map();
    for (const o of orders) {
      for (const item of o.items) {
        const hit = lines.get(item.slug) || {
          slug: item.slug,
          name: item.name,
          brand: item.brand,
          category: item.category,
          unitPriceInr: item.unitPriceInr,
          qty: 0,
          orderNos: [],
        };
        hit.qty += item.qty;
        if (!hit.orderNos.includes(o.orderNo)) hit.orderNos.push(o.orderNo);
        lines.set(item.slug, hit);
      }
    }

    const rows = [...lines.values()].sort((a, b) => b.qty - a.qty);
    res.json({
      rows,
      orderCount: orders.length,
      totalInr: rows.reduce((n, r) => n + r.unitPriceInr * r.qty, 0),
    });
  } catch (e) { next(e); }
});

router.post('/procurement/mark', async (req, res, next) => {
  try {
    const orderNos = Array.isArray(req.body?.orderNos) ? req.body.orderNos : [];
    if (!orderNos.length) return res.status(400).json({ error: 'No orders selected' });
    for (const no of orderNos) {
      await orderStore.setStatus(String(no).toUpperCase(), { statusIndia: 'PROCURING' });
    }
    res.json({ ok: true, updated: orderNos.length });
  } catch (e) { next(e); }
});

/* --------------------------------------------------------------------- hub */

router.get('/hub', async (req, res, next) => {
  try {
    const orders = await allOrders();
    res.json({
      inbound: orders.filter((o) => o.statusIndia === 'SUPPLIER_SHIPPED'),
      received: orders.filter((o) => o.statusIndia === 'AT_HUB'),
    });
  } catch (e) { next(e); }
});

router.post('/hub/:orderNo/weigh', async (req, res, next) => {
  try {
    const orderNo = req.params.orderNo.toUpperCase();
    const order = await orderStore.findByNo(orderNo);
    if (!order) return res.status(404).json({ error: 'No order with that number' });

    const actualKg = Number(req.body?.actualKg);
    if (!(actualKg > 0)) return res.status(400).json({ error: 'Enter a weight above zero' });

    await opsStore.weighIn(orderNo, { actualKg, notes: req.body?.notes });
    auditStore.log({
      action: 'hub.weigh', entity: 'order', entityId: orderNo,
      before: { estimatedKg: estimatedKg(order) }, after: { actualKg },
    });

    // The learning loop §12 asks for: a single-line order that has been weighed
    // teaches us that part's real mass, so every future quote uses it instead of
    // the category estimate. Multi-line parcels are ambiguous and are skipped.
    if (order.items.length === 1 && order.items[0].qty === 1) {
      const item = order.items[0];
      if (item.supplierId || item.slug) {
        await partCacheStore.setWeight(item.supplierId || item.slug, actualKg);
      }
    }
    if (order.statusIndia !== 'AT_HUB') {
      await orderStore.setStatus(orderNo, { statusIndia: 'AT_HUB' });
    }
    res.json(await enrich(await orderStore.findByNo(orderNo)));
  } catch (e) { next(e); }
});

/* --------------------------------------------------------------- shipments */

router.get('/shipments', async (req, res, next) => {
  try {
    const orders = await allOrders();
    const byNo = new Map(orders.map((o) => [o.orderNo, o]));

    const consignments = (await opsStore.listConsignments()).map((c) => {
      const rows = c.orderNos.map((n) => byNo.get(n)).filter(Boolean);
      return {
        ...c,
        orders: rows,
        totalNpr: rows.reduce((n, o) => n + o.quote.total, 0),
        chargeableKg:
          Math.round(
            rows.reduce((n, o) => n + (o.weighIn?.actualKg ?? o.estimatedKg), 0) * 100
          ) / 100,
      };
    });

    // Ready to pack: received at the India hub, not yet on a consignment, and
    // not already moving on the Nepal leg — otherwise packing an order that is
    // already at customs would drag its status backwards.
    const readyToPack = orders.filter(
      (o) => o.statusIndia === 'AT_HUB' && !o.consignmentRef && o.statusNepal === 'PENDING'
    );

    res.json({ consignments, readyToPack });
  } catch (e) { next(e); }
});

router.post('/shipments', async (req, res, next) => {
  try {
    const { mode, orderNos } = req.body || {};
    if (!['AIR', 'COURIER', 'ROAD'].includes(mode)) {
      return res.status(400).json({ error: 'Pick a logistics mode' });
    }
    if (!Array.isArray(orderNos) || !orderNos.length) {
      return res.status(400).json({ error: 'Select at least one order' });
    }
    // Refuse anything already past EXPORT_READY on the Nepal leg.
    const eligible = [];
    for (const raw of orderNos) {
      const no = String(raw).toUpperCase();
      const order = await orderStore.findByNo(no);
      if (!order) return res.status(404).json({ error: `No order ${no}` });
      if (order.statusIndia !== 'AT_HUB') {
        return res.status(409).json({ error: `${no} has not reached the hub yet` });
      }
      if (order.statusNepal !== 'PENDING') {
        return res.status(409).json({ error: `${no} is already on its way to Nepal` });
      }
      eligible.push(no);
    }

    const consignment = await opsStore.createConsignment({ mode, orderNos: eligible });
    for (const no of eligible) {
      await orderStore.setStatus(no, { statusNepal: 'EXPORT_READY' });
    }
    res.status(201).json(consignment);
  } catch (e) { next(e); }
});

router.post('/shipments/:ref/dispatch', async (req, res, next) => {
  try {
    const consignment = await opsStore.dispatchConsignment(req.params.ref);
    if (!consignment) return res.status(404).json({ error: 'No consignment with that reference' });
    for (const no of consignment.orderNos) {
      await orderStore.setStatus(no, { statusNepal: 'IN_TRANSIT' });
    }
    res.json(consignment);
  } catch (e) { next(e); }
});

/* --------------------------------------------------------------------- COD */

router.get('/cod', async (req, res, next) => {
  try {
    const orders = (await allOrders()).filter((o) => o.statusIndia !== 'CANCELLED');

    const rows = orders.map((o) => ({
      orderNo: o.orderNo,
      customer: o.address?.fullName,
      phone: o.address?.phone,
      district: o.address?.district,
      expectedNpr: o.codDueNpr,
      collectedNpr: o.collection?.collectedNpr ?? null,
      collectedBy: o.collection?.collectedBy ?? null,
      collectedAt: o.collection?.at ?? null,
      varianceNpr: o.collection ? o.collection.collectedNpr - o.codDueNpr : null,
      statusNepal: o.statusNepal,
    }));

    // Cash sitting with each agent until it is deposited.
    const byAgent = Object.entries(
      rows.reduce((acc, r) => {
        if (!r.collectedBy) return acc;
        acc[r.collectedBy] = (acc[r.collectedBy] || 0) + r.collectedNpr;
        return acc;
      }, {})
    ).map(([agent, npr]) => ({ agent, npr }));

    res.json({
      rows,
      summary: {
        expectedNpr: rows.reduce((n, r) => n + r.expectedNpr, 0),
        collectedNpr: rows.reduce((n, r) => n + (r.collectedNpr || 0), 0),
        outstandingNpr: rows
          .filter((r) => r.collectedNpr == null)
          .reduce((n, r) => n + r.expectedNpr, 0),
        varianceNpr: rows.reduce((n, r) => n + (r.varianceNpr || 0), 0),
      },
      byAgent,
    });
  } catch (e) { next(e); }
});

router.post('/cod/:orderNo/collect', async (req, res, next) => {
  try {
    const orderNo = req.params.orderNo.toUpperCase();
    const order = await orderStore.findByNo(orderNo);
    if (!order) return res.status(404).json({ error: 'No order with that number' });

    const collectedNpr = Number(req.body?.collectedNpr);
    if (!(collectedNpr >= 0)) return res.status(400).json({ error: 'Enter the amount collected' });

    await opsStore.collect(orderNo, {
      collectedNpr,
      collectedBy: req.body?.collectedBy,
      notes: req.body?.notes,
    });

    // Cash. If any entry in the trail matters, it is this one.
    auditStore.log({
      action: 'cod.collect', entity: 'order', entityId: orderNo,
      before: { expectedNpr: order.codDueNpr },
      after: { collectedNpr, collectedBy: req.body?.collectedBy || 'unassigned' },
    });
    await orderStore.setStatus(orderNo, { statusNepal: 'DELIVERED' });
    res.json(await enrich(await orderStore.findByNo(orderNo)));
  } catch (e) { next(e); }
});

/* ---------------------------------------------------------------- settings */

router.get('/settings', (req, res) => {
  res.json({
    settings: getSettings(),
    defaults: DEFAULTS,
    // The UI tells the operator whether an edit will survive a restart.
    persisted: Boolean(process.env.DATABASE_URL),
  });
});

// Whole sub-objects only. pricing.js does a shallow merge, so posting a partial
// `freight` would silently drop the mode rate table.
// Anything the pricing engine exposes must be listed here, or a PATCH returns
// 200 and quietly changes nothing. That has now caught four settings.
const WRITABLE = [
  'fxInrToNpr', 'freight', 'insurance', 'duty', 'vat', 'margin', 'rounding',
  'advance', 'carriage',
  // Added with the FY 2083/84 tariff; they were not writable until now.
  'excise', 'greenTax',
];

router.patch('/settings', async (req, res, next) => {
  try {
    const patch = {};
    for (const key of WRITABLE) {
      if (req.body?.[key] !== undefined) patch[key] = req.body[key];
    }
    if (!Object.keys(patch).length) return res.status(400).json({ error: 'Nothing to change' });

    const before = JSON.parse(JSON.stringify(getSettings()));
    const result = await settingsStore.save(patch);

    // Pricing edits change what every customer is charged, so they are the
    // single most important thing in the trail.
    auditStore.log({
      action: 'settings.update', entity: 'settings',
      before: Object.fromEntries(Object.keys(patch).map((k) => [k, before[k]])),
      after: patch,
    });

    res.json(result);
  } catch (e) { next(e); }
});

router.post('/settings/reset', async (req, res, next) => {
  try {
    const settings = await settingsStore.reset();
    res.json({ settings, persisted: Boolean(process.env.DATABASE_URL) });
  } catch (e) { next(e); }
});

/* ---------------------------------------------------------- serviceability */

router.get('/geo', async (req, res, next) => {
  try {
    const rows = await geoStore.list();
    res.json({
      persisted: geoStore.persisted,
      rows: rows.map((r) => ({
        province: r.province,
        district: r.district,
        municipalities: r.municipalities.length,
        serviceable: r.serviceable,
        surchargeNpr: r.surchargeNpr,
      })),
    });
  } catch (e) { next(e); }
});

router.patch('/geo/:district', async (req, res, next) => {
  try {
    const district = req.params.district;
    const current = (await geoStore.list()).find(
      (r) => r.district.toLowerCase() === district.toLowerCase()
    );
    if (!current) return res.status(404).json({ error: 'No such district' });
    // Snapshot, not a reference — setDistrict mutates the row in place, which
    // made the audit entry read "changed from X to X".
    const before = { serviceable: current.serviceable, surchargeNpr: current.surchargeNpr };

    const row = await geoStore.setDistrict(district, {
      serviceable: req.body?.serviceable,
      surchargeNpr: req.body?.surchargeNpr,
    });

    auditStore.log({
      action: 'geo.update', entity: 'geo', entityId: district,
      before: { serviceable: before.serviceable, surchargeNpr: before.surchargeNpr },
      after: { serviceable: row.serviceable, surchargeNpr: row.surchargeNpr },
    });

    res.json(row);
  } catch (e) { next(e); }
});

/** Recent activity, newest first. */
router.get('/audit', async (req, res, next) => {
  try {
    res.json({
      persisted: auditStore.persisted,
      rows: await auditStore.list({
        limit: Number(req.query.limit) || 100,
        entity: req.query.entity,
        entityId: req.query.entityId,
      }),
    });
  } catch (e) { next(e); }
});

module.exports = router;
