// Pricing settings persistence.
//
// pricing.js holds the live settings in memory because it must be synchronous —
// it is called on every product card render. This store is the bridge to the
// Setting table: load once at boot, write through on every admin edit.
//
// With no DATABASE_URL it degrades to memory-only, exactly like orderStore, so
// the panel stays usable in a demo. The admin UI reads `persisted` to say so.

const { prisma, hasDb } = require('../db');
const { getSettings, updateSettings, replaceSettings, DEFAULTS } = require('../pricing');

// One row per top-level key, matching the shape seed.js already writes.
const KEYS = Object.keys(DEFAULTS);

/** Pull saved rates out of the database and into the live pricing engine. */
async function load() {
  if (!hasDb) return { loaded: false, reason: 'no database configured' };
  try {
    const rows = await prisma.setting.findMany({ where: { key: { in: KEYS } } });
    if (!rows.length) return { loaded: false, reason: 'no saved settings yet' };

    const patch = {};
    for (const row of rows) {
      // Prisma gives JSON columns back already parsed.
      if (row.value !== null && row.value !== undefined) patch[row.key] = row.value;
    }
    // updateSettings merges one level deep, so a row saved before a key existed
    // — `duty` without `requireTariff`, say — keeps the code default for it
    // rather than resurrecting it as undefined.
    updateSettings(patch);
    return { loaded: true, keys: Object.keys(patch).length };
  } catch (e) {
    // A settings table that is missing or unreachable must not stop the server
    // booting — it just means the in-code defaults stay in force.
    return { loaded: false, reason: e.message };
  }
}

/** Apply an edit to the live engine, then write it through. */
async function save(patch) {
  const settings = updateSettings(patch);

  if (!hasDb) return { settings, persisted: false, reason: 'no database configured' };

  try {
    // Sequential rather than a transaction: each key is independent, and a
    // partial write is still a correct set of rates.
    for (const [key, value] of Object.entries(patch)) {
      await prisma.setting.upsert({
        where: { key },
        update: { value },
        create: { key, value },
      });
    }
    return { settings, persisted: true };
  } catch (e) {
    return { settings, persisted: false, reason: e.message };
  }
}

/** Drop every saved override and go back to the values in pricing.js. */
async function reset() {
  // Replace, not merge: updateSettings now merges one level deep, which would
  // leave a stale key inside a block surviving the reset meant to remove it.
  replaceSettings(DEFAULTS);
  if (hasDb) {
    try { await prisma.setting.deleteMany({ where: { key: { in: KEYS } } }); }
    catch { /* leaving stale rows is harmless — load() only reads known keys */ }
  }
  return getSettings();
}

module.exports = { load, save, reset, KEYS };
