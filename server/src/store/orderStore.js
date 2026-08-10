// Order persistence, behind one interface.
//
// PrismaOrderStore is the real thing. MemoryOrderStore keeps the demo alive
// when there is no database. Both return the identical object shape, so
// nothing upstream of this file knows or cares which is running.

const { prisma, hasDb } = require('../db');

const INDIA_STEPS = ['PLACED', 'PROCURING', 'SUPPLIER_SHIPPED', 'AT_HUB'];
const NEPAL_STEPS = ['EXPORT_READY', 'IN_TRANSIT', 'CUSTOMS', 'OUT_FOR_DELIVERY', 'DELIVERED'];

// Two random digits on top of a millisecond timestamp is not enough entropy:
// orders placed in the same millisecond collide, which silently overwrites a
// row in the memory store and trips the unique constraint under Prisma. Four
// base36 characters (1.6m combinations) makes that vanishingly unlikely while
// keeping the number short enough to read down a phone line.
const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // no 0/1/I/O — misread aloud

function makeOrderNo() {
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  }
  return 'VJ' + Date.now().toString(36).toUpperCase().slice(-5) + suffix;
}

/** The single response shape the API returns, whichever store produced it. */
function shape(row) {
  return {
    orderNo: row.orderNo,
    userId: row.userId ?? null,
    placedAt: row.placedAt,
    logisticsMode: row.logisticsMode,
    statusIndia: row.statusIndia,
    statusNepal: row.statusNepal,
    address: row.address,
    items: row.items,
    quote: row.quote,
    advanceNpr: row.advanceNpr,
    codDueNpr: row.codDueNpr,
    // Carries the demo-seed tag when present, which is how the admin panel can
    // mark those rows and how demo:clear finds them.
    notes: row.notes ?? null,
    timeline: { india: INDIA_STEPS, nepal: NEPAL_STEPS },
  };
}

/* ---------------------------------------------------------------- Prisma */
class PrismaOrderStore {
  async create(input) {
    // P2002 is Prisma's unique-constraint violation. On the astronomically
    // unlikely order-number clash, generate another and retry.
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        return await this.#insert(input);
      } catch (e) {
        if (e.code !== 'P2002' || attempt === 4) throw e;
      }
    }
  }

  async #insert({ lines, quote, mode, address, advanceNpr, notes = null, userId = null }) {
    const orderNo = makeOrderNo();

    const row = await prisma.order.create({
      data: {
        orderNo,
        logisticsMode: mode,
        statusIndia: 'PLACED',
        statusNepal: 'PENDING',
        // Guest checkout still works; when someone is signed in the order is
        // linked to them so it appears in their history. The address stays on
        // guestPayload either way — it is the address used for this order, not
        // whatever is currently in their address book.
        userId,
        guestPayload: address,
        fxRate: quote.fxRate,
        goodsInr: Math.round(quote.goodsInr),
        goodsNpr: Math.round(quote.goodsNpr),
        freightNpr: Math.round(quote.freightNpr),
        dutyNpr: Math.round(quote.dutyNpr),
        vatNpr: Math.round(quote.vatNpr),
        marginNpr: Math.round(quote.marginNpr),
        totalNpr: quote.total,
        advanceNpr,
        codDueNpr: quote.total - advanceNpr,
        notes,
        quoteSnapshot: quote,
        items: {
          create: lines.map((l) => ({
            partSnapshot: {
              slug: l.part.slug,
              name: l.part.name,
              brand: l.part.brand,
              category: l.part.category,
              hsCategory: l.part.hsCategory,
              weightKg: l.part.weightKg,
            },
            qty: l.qty,
            unitPriceInr: l.part.priceInr,
            unitLandedNpr: Math.round(l.part.priceInr * quote.fxRate),
          })),
        },
      },
      include: { items: true },
    });

    return shape(this.#fromRow(row));
  }

  async findByNo(orderNo) {
    const row = await prisma.order.findUnique({
      where: { orderNo },
      include: { items: true },
    });
    return row ? shape(this.#fromRow(row)) : null;
  }

  async list({ limit = 50, status } = {}) {
    const rows = await prisma.order.findMany({
      where: status ? { statusIndia: status } : undefined,
      include: { items: true },
      orderBy: { placedAt: 'desc' },
      take: limit,
    });
    return rows.map((r) => shape(this.#fromRow(r)));
  }

  /** Demo-seed support only, mirroring MemoryOrderStore. Never used by the app. */
  async backdate(orderNo, placedAt) {
    const row = await prisma.order.update({
      where: { orderNo },
      data: { placedAt: new Date(placedAt) },
      include: { items: true },
    });
    return shape(row);
  }

  async count() {
    return prisma.order.count();
  }

  /** A customer's own orders, newest first. */
  async listForUser(userId, { limit = 50 } = {}) {
    const rows = await prisma.order.findMany({
      where: { userId },
      include: { items: true },
      orderBy: { placedAt: 'desc' },
      take: limit,
    });
    return rows.map((r) => shape(this.#fromRow(r)));
  }

  async setStatus(orderNo, { statusIndia, statusNepal }) {
    const row = await prisma.order.update({
      where: { orderNo },
      data: {
        ...(statusIndia ? { statusIndia } : {}),
        ...(statusNepal ? { statusNepal } : {}),
      },
      include: { items: true },
    });
    return shape(this.#fromRow(row));
  }

  /** Flatten the DB row back into the API shape. */
  #fromRow(row) {
    return {
      orderNo: row.orderNo,
      placedAt: row.placedAt.toISOString(),
      logisticsMode: row.logisticsMode,
      statusIndia: row.statusIndia,
      statusNepal: row.statusNepal,
      address: row.guestPayload,
      advanceNpr: row.advanceNpr,
      codDueNpr: row.codDueNpr,
      quote: row.quoteSnapshot,
      items: row.items.map((i) => ({
        ...i.partSnapshot,
        qty: i.qty,
        unitPriceInr: i.unitPriceInr,
        unitLandedNpr: i.unitLandedNpr,
        itemStatus: i.itemStatus,
      })),
    };
  }
}

/* ---------------------------------------------------------------- Memory */
class MemoryOrderStore {
  #rows = new Map();

  async create({ lines, quote, mode, address, advanceNpr, notes = null, userId = null }) {
    // Retry rather than trusting entropy alone — a duplicate here would
    // silently overwrite another customer's order.
    let orderNo = makeOrderNo();
    while (this.#rows.has(orderNo)) orderNo = makeOrderNo();

    const row = {
      orderNo,
      placedAt: new Date().toISOString(),
      logisticsMode: mode,
      statusIndia: 'PLACED',
      statusNepal: 'PENDING',
      address,
      advanceNpr,
      codDueNpr: quote.total - advanceNpr,
      notes,
      userId,
      quote,
      items: lines.map((l) => ({
        slug: l.part.slug,
        name: l.part.name,
        brand: l.part.brand,
        category: l.part.category,
        hsCategory: l.part.hsCategory,
        weightKg: l.part.weightKg,
        qty: l.qty,
        unitPriceInr: l.part.priceInr,
        unitLandedNpr: Math.round(l.part.priceInr * quote.fxRate),
        itemStatus: 'PENDING',
      })),
    };
    this.#rows.set(orderNo, row);
    return shape(row);
  }

  async findByNo(orderNo) {
    const row = this.#rows.get(orderNo);
    return row ? shape(row) : null;
  }

  async list({ limit = 50, status } = {}) {
    return [...this.#rows.values()]
      .filter((r) => !status || r.statusIndia === status)
      .sort((a, b) => (a.placedAt < b.placedAt ? 1 : -1))
      .slice(0, limit)
      .map(shape);
  }

  async setStatus(orderNo, { statusIndia, statusNepal }) {
    const row = this.#rows.get(orderNo);
    if (!row) return null;
    if (statusIndia) row.statusIndia = statusIndia;
    if (statusNepal) row.statusNepal = statusNepal;
    return shape(row);
  }

  /** Demo-seed support only, so seeded orders can carry a realistic age.
   *  Deliberately absent from PrismaOrderStore — a real order is never moved. */
  async count() {
    return this.#rows.size;
  }

  /** A customer's own orders, newest first. */
  async listForUser(userId, { limit = 50 } = {}) {
    return [...this.#rows.values()]
      .filter((r) => r.userId === userId)
      .sort((a, b) => (a.placedAt < b.placedAt ? 1 : -1))
      .slice(0, limit)
      .map(shape);
  }

  async backdate(orderNo, placedAt) {
    const row = this.#rows.get(orderNo);
    if (!row) return null;
    row.placedAt = placedAt;
    return shape(row);
  }
}

const orderStore = hasDb ? new PrismaOrderStore() : new MemoryOrderStore();

module.exports = { orderStore, INDIA_STEPS, NEPAL_STEPS };
