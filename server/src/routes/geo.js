const router = require('express').Router();
const geo = require('../data/nepalGeo');
const { geoStore } = require('../store/geoStore');

router.get('/provinces', (req, res) => res.json(Object.keys(geo)));
router.get('/districts', (req, res) => {
  res.json(Object.keys(geo[req.query.province] || {}));
});
router.get('/municipalities', (req, res) => {
  const p = geo[req.query.province] || {};
  res.json(p[req.query.district] || []);
});
// Checkout calls this as soon as a district is chosen, so the customer learns
// about a surcharge or an exclusion before filling in the rest of the form.
router.get('/check', async (req, res, next) => {
  try {
    res.json(await geoStore.check(req.query.district));
  } catch (e) { next(e); }
});

module.exports = router;
