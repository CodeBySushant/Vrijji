const router = require('express').Router();
const { provider } = require('../catalog');
const { priceUnit } = require('../pricing');
const { partCacheStore, applyWeightOverrides } = require('../store/partCacheStore');
const { supabasePricing } = require('../pricing/supabaseSource');

// Logged once per distinct message, so a persistent cache fault does not fill
// the console on every page view.
const warned = new Set();
function cacheWarn(e) {
  const msg = e?.message || String(e);
  if (warned.has(msg)) return;
  warned.add(msg);
  console.warn('part cache write failed (ignored) —', msg);
}

/**
 * Attach NPR pricing. When Riddi's Supabase function is configured it is the
 * source of truth (his handover's first rule: one implementation, not two) and
 * the local engine is the fallback for anything it cannot price.
 */
async function attachPrices(parts) {
  const list = Array.isArray(parts) ? parts : [parts].filter(Boolean);

  if (!supabasePricing.configured) {
    for (const p of list) p.priceNpr = priceUnit(p);
    return parts;
  }

  await Promise.all(list.map(async (p) => {
    const r = await supabasePricing.priceOne({
      priceInr: p.priceInr,
      brand: p.brand,
      hsCategory: p.hsCategory,
      category: p.categoryName || null,
    });
    if (r?.npr) {
      p.priceNpr = r.npr;
      p.priceSourceEngine = 'supabase';
      p.dutyPct = r.dutyPct;
    } else {
      // Never leave a part unpriced because a remote call failed.
      p.priceNpr = priceUnit(p);
      p.priceSourceEngine = 'local';
    }
  }));
  return parts;
}

// Attach NPR pricing at the API edge so no client ever sees a raw INR figure
// it could mis-convert.
// priceNpr is null when the supplier published no price. The UI shows
// "price on request" instead of a number, and checkout refuses the line.
const withPrice = (p) => ({ ...p, priceNpr: priceUnit(p) });

router.get('/brands', async (req, res, next) => {
  try { res.json(await provider.getBrands()); } catch (e) { next(e); }
});
router.get('/models', async (req, res, next) => {
  try { res.json(await provider.getModels(req.query.brand)); } catch (e) { next(e); }
});
router.get('/variants', async (req, res, next) => {
  try {
    res.json(await provider.getVariants(req.query.brand, req.query.model, req.query.year));
  } catch (e) { next(e); }
});
router.get('/categories', async (req, res, next) => {
  try { res.json(await provider.getCategories()); } catch (e) { next(e); }
});
router.get('/parts', async (req, res, next) => {
  try {
    const out = await provider.getParts({
      category: req.query.category,
      brand: req.query.brand,
      // Vehicle scoping. MockProvider ignores these; BoodmoProvider needs them
      // because its part listing requires at least one filter.
      configurationId: req.query.configurationId,
      year: req.query.year,
      sort: req.query.sort,
      limit: Number(req.query.limit) || 60,
      offset: Number(req.query.offset) || 0,
    });
    // Ops-corrected weights win over the category estimate, and they must be
    // applied before pricing or the freight figure uses the wrong mass.
    await applyWeightOverrides(out.rows);
    // Fire and forget so caching never delays a page — but with a catch, or an
    // unhandled rejection terminates the process on Node 15+. Caching failing
    // must not take the shop down with it.
    partCacheStore.putMany(out.rows).catch(cacheWarn);
    await attachPrices(out.rows);
    res.json({ total: out.total, rows: out.rows });
  } catch (e) { next(e); }
});
router.get('/parts/:slug', async (req, res, next) => {
  try {
    const part = await provider.getPartBySlug(req.params.slug);
    if (!part) return res.status(404).json({ error: 'Part not found' });

    await applyWeightOverrides([part, ...(part.alternatives || []), ...(part.related || [])]);
    partCacheStore.put(part).catch(cacheWarn);
    await attachPrices([part, ...(part.alternatives || []), ...(part.related || [])]);
    res.json(part);
  } catch (e) { next(e); }
});
router.get('/search', async (req, res, next) => {
  try {
    const out = await provider.search(req.query.q);
    await applyWeightOverrides(out.rows);
    await attachPrices(out.rows);
    res.json({ total: out.total, rows: out.rows });
  } catch (e) { next(e); }
});
module.exports = router;
