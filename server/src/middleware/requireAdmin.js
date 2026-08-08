// One definition of "is this an operator", shared by the admin router and by
// the storefront routes that must not be public.
//
// Previously /api/orders exposed a list of every order — customer names, phone
// numbers and full delivery addresses — to anyone who asked. This is the gate.

const jwt = require('jsonwebtoken');

const SECRET = process.env.JWT_SECRET || 'dev-only-change-me';
const COOKIE = 'vrijji_admin';

function readAdmin(req) {
  try {
    const token = req.cookies?.[COOKIE];
    if (!token) return null;
    const claims = jwt.verify(token, SECRET);
    return claims.scope === 'admin' ? claims : null;
  } catch {
    return null;
  }
}

function requireAdmin(req, res, next) {
  const claims = readAdmin(req);
  if (!claims) {
    // Deliberately terse. An unauthenticated caller learns nothing about
    // whether the route or the resource exists.
    return res.status(404).json({ error: 'Route not found' });
  }
  req.admin = claims;
  next();
}

module.exports = { requireAdmin, readAdmin, COOKIE, SECRET };
