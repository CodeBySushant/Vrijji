/**
 * Serviceability: which districts Vrijji will actually deliver to, and what it
 * charges extra to reach them.
 *
 * Until now checkout accepted an order to any district in the dropdown. §9 of
 * the brief is explicit that remote districts need a surcharge or an exclusion,
 * and taking cash-on-delivery money for a place you cannot reach is the worst
 * possible way to discover that.
 *
 * Backed by the GeoNepal table when there is a database, and by an in-memory
 * copy of the seed otherwise, so the mock demo behaves identically.
 */

const { prisma, hasDb } = require('../db');
const geo = require('../data/nepalGeo');

/* The launch corridors from §9. Everything else defaults to serviceable with a
 * surcharge, since the business would rather quote high than refuse outright. */
const CORE_DISTRICTS = [
  'Kathmandu', 'Lalitpur', 'Bhaktapur', 'Parsa', 'Kaski', 'Rupandehi', 'Morang', 'Chitwan',
];
const DEFAULT_REMOTE_SURCHARGE = 350;

function seedRows() {
  const rows = [];
  for (const [province, districts] of Object.entries(geo)) {
    for (const [district, municipalities] of Object.entries(districts)) {
      const core = CORE_DISTRICTS.includes(district);
      rows.push({
        province,
        district,
        municipalities,
        serviceable: true,
        surchargeNpr: core ? 0 : DEFAULT_REMOTE_SURCHARGE,
      });
    }
  }
  return rows;
}

// Memory fallback, and the source the database is seeded from.
let memory = seedRows();

const geoStore = {
  persisted: hasDb,

  /** Every district with its serviceability. */
  async list() {
    if (!hasDb) return memory;
    try {
      const rows = await prisma.geoNepal.findMany({ orderBy: [{ province: 'asc' }, { district: 'asc' }] });
      if (!rows.length) return memory; // table not seeded yet

      // The table stores one row per municipality; the panel works by district.
      const byDistrict = new Map();
      for (const r of rows) {
        const key = r.province + '|' + r.district;
        const hit = byDistrict.get(key) || {
          province: r.province,
          district: r.district,
          municipalities: [],
          // A district is serviceable if any of its units is.
          serviceable: false,
          surchargeNpr: 0,
        };
        hit.municipalities.push(r.municipality);
        hit.serviceable = hit.serviceable || r.serviceable;
        hit.surchargeNpr = Math.max(hit.surchargeNpr, r.surchargeNpr);
        byDistrict.set(key, hit);
      }
      return [...byDistrict.values()];
    } catch {
      return memory;
    }
  },

  /** Can we deliver here, and what does it add? */
  async check(district) {
    const name = String(district || '').trim();
    if (!name) return { serviceable: false, surchargeNpr: 0, reason: 'no district given' };

    const rows = await this.list();
    const hit = rows.find((r) => r.district.toLowerCase() === name.toLowerCase());

    // A district we have never heard of is not a district we can promise to reach.
    if (!hit) return { serviceable: false, surchargeNpr: 0, reason: 'not in our delivery area' };

    return {
      serviceable: hit.serviceable,
      surchargeNpr: hit.serviceable ? hit.surchargeNpr : 0,
      district: hit.district,
      province: hit.province,
      reason: hit.serviceable ? null : 'not currently served',
    };
  },

  /** Admin edit. Applies to every municipality in the district. */
  async setDistrict(district, { serviceable, surchargeNpr }) {
    const patch = {};
    if (serviceable !== undefined) patch.serviceable = Boolean(serviceable);
    if (surchargeNpr !== undefined) patch.surchargeNpr = Math.max(0, Math.round(Number(surchargeNpr) || 0));
    if (!Object.keys(patch).length) return null;

    // Memory always tracks the change so a database-free demo still works.
    const row = memory.find((r) => r.district.toLowerCase() === String(district).toLowerCase());
    if (row) Object.assign(row, patch);

    if (hasDb) {
      try {
        await prisma.geoNepal.updateMany({ where: { district }, data: patch });
      } catch { /* fall through to the memory copy */ }
    }
    return row || { district, ...patch };
  },
};

module.exports = { geoStore, CORE_DISTRICTS, DEFAULT_REMOTE_SURCHARGE };
