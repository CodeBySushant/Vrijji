const router = require('express').Router();
const geo = require('../data/nepalGeo');

router.get('/provinces', (req, res) => res.json(Object.keys(geo)));
router.get('/districts', (req, res) => {
  res.json(Object.keys(geo[req.query.province] || {}));
});
router.get('/municipalities', (req, res) => {
  const p = geo[req.query.province] || {};
  res.json(p[req.query.district] || []);
});
module.exports = router;
