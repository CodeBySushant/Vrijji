const router = require('express').Router();
const { provider } = require('../catalog');
const { priceUnit } = require('../pricing');

// Attach NPR pricing at the API edge so no client ever sees a raw INR figure
// it could mis-convert.
const withPrice = (p) => ({ ...p, priceNpr: priceUnit(p) });

router.get('/brands', async (req, res, next) => {
  try { res.json(await provider.getBrands()); } catch (e) { next(e); }
});
router.get('/models', async (req, res, next) => {
  try { res.json(await provider.getModels(req.query.brand)); } catch (e) { next(e); }
});
router.get('/variants', async (req, res, next) => {
  try { res.json(await provider.getVariants(req.query.brand, req.query.model)); } catch (e) { next(e); }
});
router.get('/categories', async (req, res, next) => {
  try { res.json(await provider.getCategories()); } catch (e) { next(e); }
});
router.get('/parts', async (req, res, next) => {
  try {
    const out = await provider.getParts({
      category: req.query.category,
      brand: req.query.brand,
      sort: req.query.sort,
      limit: Number(req.query.limit) || 60,
      offset: Number(req.query.offset) || 0,
    });
    res.json({ total: out.total, rows: out.rows.map(withPrice) });
  } catch (e) { next(e); }
});
router.get('/parts/:slug', async (req, res, next) => {
  try {
    const part = await provider.getPartBySlug(req.params.slug);
    if (!part) return res.status(404).json({ error: 'Part not found' });
    res.json({
      ...withPrice(part),
      alternatives: part.alternatives.map(withPrice),
      related: part.related.map(withPrice),
    });
  } catch (e) { next(e); }
});
router.get('/search', async (req, res, next) => {
  try {
    const out = await provider.search(req.query.q);
    res.json({ total: out.total, rows: out.rows.map(withPrice) });
  } catch (e) { next(e); }
});
module.exports = router;
