/**
 * Removes seeded demo orders and nothing else.
 *
 *   npm run demo:clear
 *
 * Every seeded order carries DEMO_TAG in its notes, so this deletes by that tag
 * rather than by date or by "everything" — a real order placed during a
 * rehearsal is never at risk.
 */

require('dotenv').config();
const { DEMO_TAG } = require('../src/data/demoOrders');

(async () => {
  if (!process.env.DATABASE_URL) {
    console.log('No DATABASE_URL — the memory store is cleared by restarting the server.');
    process.exit(0);
  }

  const { PrismaClient } = require('@prisma/client');
  const prisma = new PrismaClient();

  try {
    const doomed = await prisma.order.findMany({
      where: { notes: { contains: DEMO_TAG } },
      select: { id: true, orderNo: true },
    });

    if (!doomed.length) {
      console.log('No demo orders found. Nothing to do.');
      return;
    }

    console.log(`Found ${doomed.length} demo orders:`);
    doomed.forEach((o) => console.log('  ' + o.orderNo));

    const ids = doomed.map((o) => o.id);
    // Children first — order items and any shipment or ledger rows hanging off
    // these orders — so no foreign key is left dangling.
    await prisma.orderItem.deleteMany({ where: { orderId: { in: ids } } });
    await prisma.shipment.deleteMany({ where: { orderId: { in: ids } } }).catch(() => {});
    await prisma.codLedger.deleteMany({ where: { orderId: { in: ids } } }).catch(() => {});
    const { count } = await prisma.order.deleteMany({ where: { id: { in: ids } } });

    console.log(`\nDeleted ${count} demo orders. Real orders untouched.`);
  } finally {
    await prisma.$disconnect();
  }
})().catch((e) => {
  console.error('Failed:', e.message);
  process.exit(1);
});
