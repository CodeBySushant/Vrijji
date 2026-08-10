const { MockProvider } = require('./mockProvider');
const { BoodmoProvider } = require('./boodmoProvider');

function makeProvider() {
  if (process.env.CATALOG_SOURCE === 'boodmo') {
    return new BoodmoProvider({
      baseUrl: process.env.BOODMO_API_URL,
      login: process.env.BOODMO_LOGIN,
      password: process.env.BOODMO_PASSWORD,
      // Part and category images come back as relative paths; without a media
      // host they are dropped rather than rendered broken.
      mediaBase: process.env.BOODMO_MEDIA_URL || null,
      ttlMs: Number(process.env.BOODMO_CACHE_TTL_MS) || undefined,
    });
  }
  // MockProvider stays the default and the fallback. Section 11.2: the demo
  // must not depend on a supplier sandbox being up during a live meeting.
  return new MockProvider();
}

module.exports = { provider: makeProvider() };
