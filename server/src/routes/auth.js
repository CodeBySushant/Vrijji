const router = require('express').Router();
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const { userStore, publicUser, verifyPassword } = require('../store/userStore');

const SECRET = process.env.JWT_SECRET || 'dev-only-change-me';
const MAX_AGE = 30 * 24 * 60 * 60 * 1000; // 30 days
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '';
const googleClient = GOOGLE_CLIENT_ID ? new OAuth2Client(GOOGLE_CLIENT_ID) : null;

// httpOnly cookie: JavaScript cannot read it, so an XSS bug cannot steal the
// session. The Vite proxy makes this same-origin in development.
function issueSession(res, user) {
  const token = jwt.sign({ sub: user.id, role: user.role }, SECRET, { expiresIn: '30d' });
  res.cookie('vrijji_session', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: MAX_AGE,
    path: '/',
  });
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

router.post('/register', async (req, res, next) => {
  try {
    const { email = '', password = '', name = '' } = req.body;

    if (!EMAIL_RE.test(email.trim())) {
      return res.status(400).json({ error: 'That email address does not look right.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Use at least 8 characters for your password.' });
    }
    if (!name.trim()) {
      return res.status(400).json({ error: 'Tell us your name so we know who to call.' });
    }

    const existing = await userStore.findByEmail(email.trim());
    if (existing) {
      return res.status(409).json({ error: 'An account already uses that email. Sign in instead.' });
    }

    const user = await userStore.createWithPassword({
      email: email.trim(), password, name: name.trim(),
    });
    issueSession(res, user);
    res.status(201).json({ user: publicUser(user) });
  } catch (e) { next(e); }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email = '', password = '' } = req.body;
    const user = await userStore.findByEmail(email.trim());

    // Same message either way — do not reveal which emails have accounts.
    const ok = user && (await verifyPassword(password, user.passwordHash));
    if (!ok) {
      return res.status(401).json({ error: 'That email and password do not match.' });
    }

    await userStore.touchLogin(user.id);
    issueSession(res, user);
    res.json({ user: publicUser(user) });
  } catch (e) { next(e); }
});

router.post('/google', async (req, res, next) => {
  try {
    if (!googleClient) {
      return res.status(503).json({ error: 'Google sign-in is not configured on this server.' });
    }
    const { credential } = req.body;
    if (!credential) return res.status(400).json({ error: 'Missing Google credential.' });

    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: GOOGLE_CLIENT_ID,
    });
    const p = ticket.getPayload();
    if (!p?.sub) return res.status(401).json({ error: 'Google could not verify that sign-in.' });

    let user = await userStore.findByGoogleId(p.sub);

    // Existing email account signing in with Google for the first time —
    // link the two rather than creating a duplicate.
    if (!user && p.email) {
      const byEmail = await userStore.findByEmail(p.email);
      if (byEmail) {
        user = await userStore.linkGoogle(byEmail.id, {
          googleId: p.sub, avatarUrl: p.picture,
        });
      }
    }

    if (!user) {
      user = await userStore.createWithGoogle({
        email: p.email, googleId: p.sub, name: p.name, avatarUrl: p.picture,
      });
    } else {
      await userStore.touchLogin(user.id);
    }

    issueSession(res, user);
    res.json({ user: publicUser(user) });
  } catch (e) {
    if (String(e.message || '').toLowerCase().includes('token')) {
      return res.status(401).json({ error: 'That Google sign-in has expired. Try again.' });
    }
    next(e);
  }
});

router.post('/logout', (req, res) => {
  res.clearCookie('vrijji_session', { path: '/' });
  res.json({ ok: true });
});

router.get('/me', async (req, res, next) => {
  try {
    const token = req.cookies?.vrijji_session;
    if (!token) return res.json({ user: null });
    const { sub } = jwt.verify(token, SECRET);
    const user = await userStore.findById(sub);
    res.json({ user: publicUser(user) });
  } catch {
    res.json({ user: null });
  }
});

router.patch('/locale', async (req, res, next) => {
  try {
    const token = req.cookies?.vrijji_session;
    if (!token) return res.json({ ok: true });
    const { sub } = jwt.verify(token, SECRET);
    const locale = req.body.locale === 'ne' ? 'ne' : 'en';
    await userStore.setLocale(sub, locale);
    res.json({ ok: true, locale });
  } catch {
    res.json({ ok: true });
  }
});

router.get('/config', (req, res) => {
  res.json({ googleEnabled: Boolean(googleClient) });
});

module.exports = router;
