const { MockProvider } = require('./mockProvider');
const { BoodmoProvider } = require('./boodmoProvider');

function makeProvider() {
  if (process.env.CATALOG_SOURCE === 'boodmo') {
    return new BoodmoProvider({
      baseUrl: process.env.BOODMO_API_URL,
      login: process.env.BOODMO_LOGIN,
      password: process.env.BOODMO_PASSWORD,
    });
  }
  return new MockProvider();
}
module.exports = { provider: makeProvider() };
