/**
 * Operational records that sit on top of an order: hub weigh-ins, outbound
 * consignments, cash collected on delivery, and internal notes.
 *
 * These were memory-only, which meant a server restart destroyed the COD ledger
 * — a record of real money that had actually changed hands. They are now
 * written to the Shipment and CodLedger tables when a database is configured,
 * with the in-memory implementation kept as the no-database fallback so the
 * demo still runs without MySQL.
 *
 * Both implementations expose the same async interface, so callers never branch
 * on which one is active.
 */

const { prisma, hasDb } = require('../db');

/* ------------------------------------------------------------------ memory */

class MemoryOpsStore {
  #weighIns = new Map();     // orderNo -> weigh-in
  #collections = new Map();  // orderNo -> collection
  #notes = new Map();        // orderNo -> [note]
  #consignments = new Map(); // ref -> consignment
  #seq = 1;

  async weighIn(orderNo, { actualKg, notes = '', by = 'ops' }) {
    const row = { actualKg: Number(actualKg) || 0, notes, by, at: new Date().toISOString() };
    this.#weighIns.set(orderNo, row);
    return row;
  }
  async getWeighIn(orderNo) { return this.#weighIns.get(orderNo) || null; }

  async collect(orderNo, { collectedNpr, collectedBy, notes = '' }) {
    const row = {
      collectedNpr: Number(collectedNpr) || 0,
      collectedBy: collectedBy || 'unassigned',
      notes,
      at: new Date().toISOString(),
    };
    this.#collections.set(orderNo, row);
    return row;
  }
  async getCollection(orderNo) { return this.#collections.get(orderNo) || null; }

  async addNote(orderNo, { body, by = 'ops' }) {
    const list = this.#notes.get(orderNo) || [];
    const row = { body, by, at: new Date().toISOString() };
    list.push(row);
    this.#notes.set(orderNo, list);
    return row;
  }
  async getNotes(orderNo) { return this.#notes.get(orderNo) || []; }

  async createConsignment({ mode, orderNos }) {
    const ref = 'CN-' + String(this.#seq++).padStart(4, '0');
    const row = {
      ref, mode, orderNos: [...orderNos],
      createdAt: new Date().toISOString(), dispatchedAt: null,
    };
    this.#consignments.set(ref, row);
    return row;
  }
  async dispatchConsignment(ref) {
    const row = this.#consignments.get(ref);
    if (!row) return null;
    row.dispatchedAt = new Date().toISOString();
    return row;
  }
  async listConsignments() {
    return [...this.#consignments.values()].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  }
  async consignmentFor(orderNo) {
    return [...this.#consignments.values()].find((c) => c.orderNos.includes(orderNo)) || null;
  }
}

/* ------------------------------------------------------------------ prisma */

class PrismaOpsStore {
  /** Order rows are addressed by public orderNo everywhere; the tables need id. */
  async #idFor(orderNo) {
    const o = await prisma.order.findUnique({ where: { orderNo }, select: { id: true } });
    return o?.id || null;
  }

  /* ---- weigh-in: stored on the order's shipment row ---- */
  async weighIn(orderNo, { actualKg, notes = '', by = 'ops' }) {
    const orderId = await this.#idFor(orderNo);
    if (!orderId) return null;

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: { logisticsMode: true },
    });
    const existing = await prisma.shipment.findFirst({ where: { orderId } });
    const kg = Number(actualKg) || 0;

    if (existing) {
      await prisma.shipment.update({
        where: { id: existing.id },
        data: { actualWeightKg: kg, chargeableKg: kg },
      });
    } else {
      await prisma.shipment.create({
        data: {
          orderId,
          mode: order.logisticsMode,
          actualWeightKg: kg,
          chargeableKg: kg,
        },
      });
    }
    // The weigh-in note goes on the ledger's notes rather than inventing a
    // column; ops notes have their own store below.
    if (notes) await this.addNote(orderNo, { body: `Weigh-in: ${notes}`, by });

    return { actualKg: kg, notes, by, at: new Date().toISOString() };
  }

  async getWeighIn(orderNo) {
    const orderId = await this.#idFor(orderNo);
    if (!orderId) return null;
    const s = await prisma.shipment.findFirst({ where: { orderId } });
    if (!s || s.actualWeightKg == null) return null;
    return { actualKg: s.actualWeightKg, notes: '', by: 'ops', at: s.dispatchedAt || null };
  }

  /* ---- cash on delivery ---- */
  async collect(orderNo, { collectedNpr, collectedBy, notes = '' }) {
    const orderId = await this.#idFor(orderNo);
    if (!orderId) return null;

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: { codDueNpr: true },
    });
    const amount = Math.round(Number(collectedNpr) || 0);
    const agent = collectedBy || 'unassigned';
    const now = new Date();

    const existing = await prisma.codLedger.findFirst({ where: { orderId } });
    const data = {
      expectedNpr: order.codDueNpr,
      collectedNpr: amount,
      collectedBy: agent,
      collectedAt: now,
      notes: notes || null,
    };

    if (existing) await prisma.codLedger.update({ where: { id: existing.id }, data });
    else await prisma.codLedger.create({ data: { orderId, ...data } });

    return { collectedNpr: amount, collectedBy: agent, notes, at: now.toISOString() };
  }

  async getCollection(orderNo) {
    const orderId = await this.#idFor(orderNo);
    if (!orderId) return null;
    const l = await prisma.codLedger.findFirst({ where: { orderId } });
    if (!l || l.collectedAt == null) return null;
    return {
      collectedNpr: l.collectedNpr,
      collectedBy: l.collectedBy || 'unassigned',
      notes: l.notes || '',
      at: l.collectedAt.toISOString(),
    };
  }

  /* ---- internal notes: appended to the order's own notes column ---- */
  async addNote(orderNo, { body, by = 'ops' }) {
    const orderId = await this.#idFor(orderNo);
    if (!orderId) return null;
    const row = { body, by, at: new Date().toISOString() };

    const order = await prisma.order.findUnique({ where: { id: orderId }, select: { notes: true } });
    const list = parseNotes(order?.notes);
    list.push(row);
    await prisma.order.update({
      where: { id: orderId },
      data: { notes: serialiseNotes(order?.notes, list) },
    });
    return row;
  }

  async getNotes(orderNo) {
    const order = await prisma.order.findUnique({ where: { orderNo }, select: { notes: true } });
    return parseNotes(order?.notes);
  }

  /* ---- consignments ----
   * A consignment groups orders into one border crossing. There is no
   * consignment table, so the reference lives on each member order's shipment
   * row — which is where a tracking reference naturally belongs anyway.
   */
  async createConsignment({ mode, orderNos }) {
    const count = await prisma.shipment.count({ where: { trackingRef: { startsWith: 'CN-' } } });
    const ref = 'CN-' + String(count + 1).padStart(4, '0');
    const createdAt = new Date();

    for (const orderNo of orderNos) {
      const orderId = await this.#idFor(orderNo);
      if (!orderId) continue;
      const existing = await prisma.shipment.findFirst({ where: { orderId } });
      if (existing) {
        await prisma.shipment.update({ where: { id: existing.id }, data: { trackingRef: ref, mode } });
      } else {
        await prisma.shipment.create({ data: { orderId, mode, trackingRef: ref } });
      }
    }
    return { ref, mode, orderNos: [...orderNos], createdAt: createdAt.toISOString(), dispatchedAt: null };
  }

  async dispatchConsignment(ref) {
    const now = new Date();
    const { count } = await prisma.shipment.updateMany({
      where: { trackingRef: ref },
      data: { dispatchedAt: now },
    });
    if (!count) return null;
    return this.#readConsignment(ref);
  }

  async #readConsignment(ref) {
    const rows = await prisma.shipment.findMany({
      where: { trackingRef: ref },
      include: { order: { select: { orderNo: true } } },
    });
    if (!rows.length) return null;
    return {
      ref,
      mode: rows[0].mode,
      orderNos: rows.map((r) => r.order.orderNo),
      createdAt: null,
      dispatchedAt: rows[0].dispatchedAt ? rows[0].dispatchedAt.toISOString() : null,
    };
  }

  async listConsignments() {
    const rows = await prisma.shipment.findMany({
      where: { trackingRef: { startsWith: 'CN-' } },
      include: { order: { select: { orderNo: true } } },
    });
    const byRef = new Map();
    for (const r of rows) {
      const hit = byRef.get(r.trackingRef) || {
        ref: r.trackingRef,
        mode: r.mode,
        orderNos: [],
        createdAt: null,
        dispatchedAt: r.dispatchedAt ? r.dispatchedAt.toISOString() : null,
      };
      hit.orderNos.push(r.order.orderNo);
      byRef.set(r.trackingRef, hit);
    }
    return [...byRef.values()].sort((a, b) => (a.ref < b.ref ? 1 : -1));
  }

  async consignmentFor(orderNo) {
    const orderId = await this.#idFor(orderNo);
    if (!orderId) return null;
    const s = await prisma.shipment.findFirst({ where: { orderId, trackingRef: { startsWith: 'CN-' } } });
    return s ? this.#readConsignment(s.trackingRef) : null;
  }
}

/* ---- notes are stored as JSON in a text column, behind the demo tag ---- */

function parseNotes(raw) {
  if (!raw) return [];
  const i = raw.indexOf('[{');
  if (i === -1) return [];
  try {
    const parsed = JSON.parse(raw.slice(i));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** Keeps any leading tag (such as the demo marker) intact. */
function serialiseNotes(raw, list) {
  const i = raw ? raw.indexOf('[{') : -1;
  const prefix = i === -1 ? (raw || '') : raw.slice(0, i);
  return (prefix ? prefix.trim() + ' ' : '') + JSON.stringify(list);
}

const opsStore = hasDb ? new PrismaOpsStore() : new MemoryOpsStore();

module.exports = { opsStore, MemoryOpsStore, PrismaOpsStore };
