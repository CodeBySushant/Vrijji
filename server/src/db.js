// Prisma client singleton.
//
// If DATABASE_URL is absent the app runs on an in-memory store instead, so a
// demo never dies because MySQL is unreachable. `hasDb` is the switch the
// order store reads.

const hasDb = Boolean(process.env.DATABASE_URL);

let prisma = null;

if (hasDb) {
  const { PrismaClient } = require('@prisma/client');
  // Reuse across hot reloads in dev so we don't exhaust the connection pool.
  prisma = global.__vrijjiPrisma || new PrismaClient({
    log: process.env.NODE_ENV === 'production' ? ['error'] : ['warn', 'error'],
  });
  if (process.env.NODE_ENV !== 'production') global.__vrijjiPrisma = prisma;
}

/** Verify the connection at boot so problems surface immediately, not on the
 *  first customer order. */
async function checkDb() {
  if (!prisma) return { connected: false, reason: 'DATABASE_URL not set' };
  try {
    await prisma.$queryRaw`SELECT 1`;
    return { connected: true };
  } catch (e) {
    return { connected: false, reason: e.message };
  }
}

module.exports = { prisma, hasDb, checkDb };
