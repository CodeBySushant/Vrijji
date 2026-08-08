const { CatalogProvider } = require('./provider');

// Stub. Fill in once the API documentation URL and live credentials arrive.
// Auth is Basic per the March 2026 email; endpoints below are placeholders.
class BoodmoProvider extends CatalogProvider {
  constructor({ baseUrl, login, password }) {
    super();
    this.baseUrl = baseUrl;
    this.auth = 'Basic ' + Buffer.from(login + ':' + password).toString('base64');
  }
  async _get(path, params) {
    const url = new URL(path, this.baseUrl);
    Object.entries(params || {}).forEach(([k, v]) => v != null && url.searchParams.set(k, v));
    const res = await fetch(url, { headers: { Authorization: this.auth } });
    if (!res.ok) throw new Error('boodmo ' + res.status + ' on ' + path);
    return res.json();
  }
  async getBrands() { return this._get('/catalog/brands'); }
  async getModels(brand) { return this._get('/catalog/models', { brand }); }
  async getVariants(brand, model) { return this._get('/catalog/variants', { brand, model }); }
  async getCategories() { return this._get('/catalog/categories'); }
  async getParts(query) { return this._get('/catalog/parts', query); }
  async getPartBySlug(slug) { return this._get('/catalog/parts/' + slug); }
  async search(q) { return this._get('/catalog/search', { q }); }
  async placeSupplierOrder(items, shipTo) {
    const res = await fetch(new URL('/orders', this.baseUrl), {
      method: 'POST',
      headers: { Authorization: this.auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({ items, shipTo }),
    });
    if (!res.ok) throw new Error('boodmo order failed ' + res.status);
    return res.json();
  }
}
module.exports = { BoodmoProvider };
