/**
 * Append-only audit trail for the operations panel.
 *
 * The panel is behind a single shared passcode, which is reasonable for a
 * three-person operation but means the system cannot tell one operator from
 * another. What it can do — and must, because this is cash — is record that a
 * thing happened, when, and what it changed. "Who marked that order collected?"
 * is unanswerable without it.
 *
 * Falls back to memory without a database, and never throws: a failed audit
 * write must not block the operation it is describing.
 */

const { prisma, hasDb } = require('../db');

const RING = 500; // memory fallback keeps the most recent entries only
const memory = [];

const auditStore = {
  persisted: hasDb,

  /**
   * @param {object} e
   * @param {string} e.action  'settings.update' | 'cod.collect' | 'order.status' | ...
   * @param {string} e.entity  'order' | 'settings' | 'geo' | 'part'
   */
  async log({ actor = 'ops', action, entity, entityId = null, before = null, after = null }) {
    const row = {
      actor, action, entity, entityId, before, after,
      at: new Date().toISOString(),
    };

    if (!hasDb) {
      memory.unshift(row);
      if (memory.length > RING) memory.pop();
      return row;
    }

    try {
      await prisma.auditLog.create({
        data: { actor, action, entity, entityId, before, after },
      });
    } catch {
      // Table may not exist yet if db push has not run. Keep it in memory so
      // the trail is not simply lost, and carry on.
      memory.unshift(row);
      if (memory.length > RING) memory.pop();
    }
    return row;
  },

  async list({ limit = 100, entity, entityId } = {}) {
    if (!hasDb) {
      return memory
        .filter((r) => (!entity || r.entity === entity) && (!entityId || r.entityId === entityId))
        .slice(0, limit);
    }
    try {
      const rows = await prisma.auditLog.findMany({
        where: { ...(entity ? { entity } : {}), ...(entityId ? { entityId } : {}) },
        orderBy: { at: 'desc' },
        take: limit,
      });
      return rows.map((r) => ({ ...r, at: r.at.toISOString() }));
    } catch {
      return memory.slice(0, limit);
    }
  },
};

module.exports = { auditStore };
