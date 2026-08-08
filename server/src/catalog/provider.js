// The one contract every supplier must satisfy. Nothing in the app talks to
// boodmo directly - it talks to this. Swapping suppliers is a one-line change.
class CatalogProvider {
  async getBrands() { throw new Error('not implemented'); }
  async getModels(brand) { throw new Error('not implemented'); }
  async getVariants(brand, model) { throw new Error('not implemented'); }
  async getCategories() { throw new Error('not implemented'); }
  async getParts(query) { throw new Error('not implemented'); }
  async getPartBySlug(slug) { throw new Error('not implemented'); }
  async search(q) { throw new Error('not implemented'); }
  async placeSupplierOrder(items, shipTo) { throw new Error('not implemented'); }
}
module.exports = { CatalogProvider };
