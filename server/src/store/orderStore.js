// Order persistence, behind one interface.
//
// PrismaOrderStore is the real thing. MemoryOrderStore keeps the demo alive
// when there is no database. Both return the identical object shape, so
// nothing upstream of this file knows or cares which is running.

const { prisma, hasDb } = require('../db');

const INDIA_STEPS = ['PLACED', 'PROCURING', 'SUPPLIER_SHIPPED', 'AT_HUB'];
const NEPAL_STEPS = ['EXPORT_READY', 'IN_TRANSIT', 'CUSTOMS', 'OUT_FOR_DELIVERY', 'DELIVERED'];

function makeOrderNo() {
  return (
    'VJ' +
    Date.now().toString(36).toUpperCase().slice(-6) +
    Math.floor(Math.random() * 90 + 10)
  );
}

/** The single response shape the API returns, whichever store produced it. */
function shape(row) {
  return {
    orderNo: row.orderNo,
    placedAt: row.placedAt,
    logisticsMode: row.logisticsMode,
    statusIndia: row.statusIndia,
    statusNepal: row.statusNepal,
    address: row.address,
    items: row.items,
    quote: row.quote,
    advanceNpr: row.advanceNpr,
    codDueNpr: row.codDueNpr,
    timeline: { india: INDIA_STEPS, nepal: NEPAL_STEPS },
  };
}

/* ---------------------------------------------------------------- Prisma */
class PrismaOrderStore {
  async create({ lines, quote, mode, address, advanceNpr }) {
    const orderNo = makeOrderNo();

    const row = await prisma.order.create({
      data: {
        orderNo,
        logisticsMode: mode,
        statusIndia: 'PLACED',
        statusNepal: 'PENDING',
        // Guest checkout for the MVP. When accounts land, resolve userId and
        // addressId here and keep guestPayload null.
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

  async create({ lines, quote, mode, address, advanceNpr }) {
    const orderNo = makeOrderNo();
    const row = {
      orderNo,
      placedAt: new Date().toISOString(),
      logisticsMode: mode,
      statusIndia: 'PLACED',
      statusNepal: 'PENDING',
      address,
      advanceNpr,
      codDueNpr: quote.total - advanceNpr,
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
}

const orderStore = hasDb ? new PrismaOrderStore() : new MemoryOrderStore();

module.exports = { orderStore, INDIA_STEPS, NEPAL_STEPS };
