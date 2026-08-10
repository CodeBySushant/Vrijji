/**
 * Resolves the signed-in customer from the session cookie, if there is one.
 *
 * Deliberately permissive: checkout stays open to guests, so a missing or
 * expired token is not an error — it simply means no user. Order routes use
 * this to stamp `userId` on the order, which is what lets someone see their own
 * order history instead of having to keep the order number.
 */

const jwt = require('jsonwebtoken');

const SECRET = process.env.JWT_SECRET || 'dev-only-change-me';

/** User id from the session cookie, or null. Never throws. */
function currentUserId(req) {
  try {
    const token = req.cookies?.vrijji_session;
    if (!token) return null;
    const { sub } = jwt.verify(token, SECRET);
    return sub || null;
  } catch {
    return null;
  }
}

/** Express middleware form: sets req.userId and always continues. */
function attachUser(req, res, next) {
  req.userId = currentUserId(req);
  next();
}

/** For routes that genuinely require a signed-in customer. */
function requireUser(req, res, next) {
  const id = currentUserId(req);
  if (!id) return res.status(401).json({ error: 'Sign in to see your orders.' });
  req.userId = id;
  next();
}

module.exports = { currentUserId, attachUser, requireUser };
