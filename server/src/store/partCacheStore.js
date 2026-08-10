/**
 * Persistent cache for supplier parts, and the home for ops weight overrides.
 *
 * Two problems this solves.
 *
 * First, the provider's cache lived in process memory: every restart threw away
 * the whole catalogue and hammered boodmo again, and §17.7 (rate limits) is
 * still an unanswered question. The PartCache table existed in the schema and
 * was never used.
 *
 * Second, the API returns no weight at all, so freight rests on a category
 * estimate. Ops needs to be able to correct a specific part after weighing it,
 * and that correction has to outlive a restart to be worth anything. An
 * override stored here wins over the estimate everywhere — listing, product
 * page, cart and checkout — because it is applied on read.
 *
 * Degrades to a no-op without a database, so the mock demo is unaffected.
 */

const { prisma, hasDb } = require('../db');

const partCacheStore = {
  enabled: hasDb,

  /** Write through after a supplier fetch. Never throws — caching is optional. */
  async put(part) {
    if (!hasDb || !part?.supplierId) return null;
    try {
      const data = {
        supplierId: String(part.supplierId),
        slug: part.slug,
        name: part.name || '',
        brand: part.brand || '',
        category: String(part.category || ''),
        partNumber: part.partNumber || null,
        // Stored in whole rupees, matching the rest of the pricing path.
        priceInr: Math.round(Number(part.priceInr) || 0),
        stock: Number.isFinite(part.stock) ? part.stock : 0,
        etaDays: Number.isFinite(part.etaDays) ? part.etaDays : 4,
        hsCategory: part.hsCategory || null,
        images: part.images?.length ? part.images : (part.image ? [part.image] : null),
        fitment: part.fitment || null,
        cachedAt: new Date(),
      };
      await prisma.partCache.upsert({
        where: { supplierId: data.supplierId },
        // weightKg is deliberately absent: an ops override must not be
        // overwritten by the next catalogue refresh.
        update: data,
        create: { ...data, weightKg: null },
      });
      return data;
    } catch {
      return null;
    }
  },

  async putMany(parts) {
    if (!hasDb) return 0;
    let n = 0;
    for (const p of parts || []) if (await this.put(p)) n++;
    return n;
  },

  /** Ops-corrected weights for a set of supplier ids: { supplierId: kg }. */
  async weightOverrides(supplierIds) {
    if (!hasDb || !supplierIds?.length) return {};
    try {
      const rows = await prisma.partCache.findMany({
        where: { supplierId: { in: supplierIds.map(String) }, weightKg: { not: null } },
        select: { supplierId: true, weightKg: true },
      });
      return Object.fromEntries(rows.map((r) => [r.supplierId, r.weightKg]));
    } catch {
      return {};
    }
  },

  /** Record a real measured weight. This is what the hub weigh-in feeds. */
  async setWeight(supplierId, weightKg) {
    if (!hasDb) return null;
    const kg = Number(weightKg);
    if (!(kg > 0)) return null;
    try {
      return await prisma.partCache.update({
        where: { supplierId: String(supplierId) },
        data: { weightKg: kg },
      });
    } catch {
      return null;
    }
  },

  async clearWeight(supplierId) {
    if (!hasDb) return null;
    try {
      return await prisma.partCache.update({
        where: { supplierId: String(supplierId) },
        data: { weightKg: null },
      });
    } catch {
      return null;
    }
  },

  async stats() {
    if (!hasDb) return { enabled: false, parts: 0, overrides: 0 };
    try {
      const [parts, overrides] = await Promise.all([
        prisma.partCache.count(),
        prisma.partCache.count({ where: { weightKg: { not: null } } }),
      ]);
      return { enabled: true, parts, overrides };
    } catch {
      return { enabled: true, parts: 0, overrides: 0, error: true };
    }
  },
};

/**
 * Apply stored overrides to parts on their way out to the app.
 * A part carrying a real weighed value is marked weightIsEstimated: false.
 */
async function applyWeightOverrides(parts) {
  const list = Array.isArray(parts) ? parts : [parts].filter(Boolean);
  if (!partCacheStore.enabled || !list.length) return parts;

  const overrides = await partCacheStore.weightOverrides(list.map((p) => p.supplierId));
  if (!Object.keys(overrides).length) return parts;

  for (const p of list) {
    const kg = overrides[String(p.supplierId)];
    if (kg > 0) {
      p.weightKg = kg;
      p.weightIsEstimated = false;
    }
  }
  return parts;
}

module.exports = { partCacheStore, applyWeightOverrides };
