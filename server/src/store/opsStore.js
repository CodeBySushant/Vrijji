// Operational annotations that sit on top of an order: hub weigh-ins,
// outbound consignments, and cash collected on delivery.
//
// Memory-backed for now, keyed by orderNo. The Shipment and CodLedger tables
// already exist in the Prisma schema; moving this store onto them is a
// follow-up that pairs with the auth work, because both need the real
// order id rather than the public order number.

const weighIns = new Map();     // orderNo -> { actualKg, notes, at, by }
const collections = new Map();  // orderNo -> { collectedNpr, collectedBy, at, notes }
const notes = new Map();        // orderNo -> [{ body, at, by }]
const consignments = new Map(); // ref     -> { ref, mode, orderNos, createdAt, dispatchedAt }

let consignmentSeq = 1;

const opsStore = {
  /* ---- hub weigh-in ---- */
  weighIn(orderNo, { actualKg, notes: n, by = 'ops' }) {
    const row = { actualKg: Number(actualKg) || 0, notes: n || '', at: new Date().toISOString(), by };
    weighIns.set(orderNo, row);
    return row;
  },
  getWeighIn(orderNo) {
    return weighIns.get(orderNo) || null;
  },

  /* ---- cash collection ---- */
  collect(orderNo, { collectedNpr, collectedBy, notes: n }) {
    const row = {
      collectedNpr: Number(collectedNpr) || 0,
      collectedBy: collectedBy || 'unassigned',
      notes: n || '',
      at: new Date().toISOString(),
    };
    collections.set(orderNo, row);
    return row;
  },
  getCollection(orderNo) {
    return collections.get(orderNo) || null;
  },

  /* ---- internal notes ---- */
  addNote(orderNo, { body, by = 'ops' }) {
    const list = notes.get(orderNo) || [];
    const row = { body, by, at: new Date().toISOString() };
    list.push(row);
    notes.set(orderNo, list);
    return row;
  },
  getNotes(orderNo) {
    return notes.get(orderNo) || [];
  },

  /* ---- outbound consignments ---- */
  createConsignment({ mode, orderNos }) {
    const ref = 'CN-' + String(consignmentSeq++).padStart(4, '0');
    const row = {
      ref,
      mode,
      orderNos: [...orderNos],
      createdAt: new Date().toISOString(),
      dispatchedAt: null,
    };
    consignments.set(ref, row);
    return row;
  },
  dispatchConsignment(ref) {
    const row = consignments.get(ref);
    if (!row) return null;
    row.dispatchedAt = new Date().toISOString();
    return row;
  },
  listConsignments() {
    return [...consignments.values()].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  },
  consignmentFor(orderNo) {
    return [...consignments.values()].find((c) => c.orderNos.includes(orderNo)) || null;
  },
};

module.exports = { opsStore };
