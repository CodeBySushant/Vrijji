const { CatalogProvider } = require('./provider');
const { VEHICLES, CATEGORIES, PARTS } = require('../data/catalog');

// Local dataset. Guarantees the demo runs with no external dependency.
class MockProvider extends CatalogProvider {
  async getBrands() {
    return VEHICLES.map((v) => ({
      name: v.brand,
      models: v.models.length,
      popular: Boolean(v.popular),
    }));
  }
  async getModels(brand) {
    const v = VEHICLES.find((x) => x.brand === brand);
    return v ? v.models.map((m) => ({ name: m.name, years: m.years })) : [];
  }
  async getVariants(brand, model) {
    const v = VEHICLES.find((x) => x.brand === brand);
    const m = v && v.models.find((x) => x.name === model);
    // `configurations` is empty here: the mock dataset has no supplier ids to
    // filter on, and the selector treats a missing id as "cannot scope".
    return m
      ? { years: m.years, variants: m.variants, configurations: [] }
      : { years: [], variants: [], configurations: [] };
  }
  async getCategories() {
    return CATEGORIES.map((c) => ({
      ...c,
      count: PARTS.filter((p) => p.category === c.id).length,
    }));
  }
  // configurationId is accepted and ignored: the mock parts carry no fitment,
  // so honouring it would filter everything out.
  async getParts({ category, brand, sort, limit = 60, offset = 0 } = {}) {
    let rows = PARTS.slice();
    if (category) rows = rows.filter((p) => p.category === category);
    if (brand) rows = rows.filter((p) => p.brand === brand);
    if (sort === 'price_asc') rows.sort((a, b) => a.priceInr - b.priceInr);
    if (sort === 'price_desc') rows.sort((a, b) => b.priceInr - a.priceInr);
    return { total: rows.length, rows: rows.slice(offset, offset + limit) };
  }
  async getPartBySlug(slug) {
    const part = PARTS.find((p) => p.slug === slug);
    if (!part) return null;
    const alternatives = PARTS.filter((p) => p.name === part.name && p.slug !== part.slug);
    const related = PARTS.filter((p) => p.category === part.category && p.name !== part.name).slice(0, 4);
    return { ...part, alternatives, related };
  }
  async search(q) {
    const needle = String(q || '').toLowerCase().trim();
    if (!needle) return { total: 0, rows: [] };
    const rows = PARTS.filter(
      (p) =>
        p.name.toLowerCase().includes(needle) ||
        p.brand.toLowerCase().includes(needle) ||
        p.category.includes(needle)
    );
    return { total: rows.length, rows: rows.slice(0, 60) };
  }
  async placeSupplierOrder(items) {
    return {
      supplierOrderId: 'MOCK-' + Date.now().toString(36).toUpperCase(),
      accepted: items.map((i) => ({ id: i.id, status: 'CONFIRMED' })),
    };
  }
}
module.exports = { MockProvider };
