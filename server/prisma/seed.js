// Seeds the two reference tables the app needs on a fresh database:
// pricing settings and the Nepal geography tree.
//
//   npm run db:seed

require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const geo = require('../src/data/nepalGeo');
const { DEFAULTS } = require('../src/pricing');

const prisma = new PrismaClient();

async function seedSettings() {
  const entries = Object.entries(DEFAULTS);
  for (const [key, value] of entries) {
    await prisma.setting.upsert({
      where: { key },
      update: {},          // never overwrite rates an admin has already edited
      create: { key, value },
    });
  }
  console.log(`settings: ${entries.length} keys ready`);
}

async function seedGeo() {
  const existing = await prisma.geoNepal.count();
  if (existing > 0) {
    console.log(`geo: ${existing} rows already present, skipping`);
    return;
  }

  const rows = [];
  for (const [province, districts] of Object.entries(geo)) {
    for (const [district, munis] of Object.entries(districts)) {
      for (const municipality of munis) {
        rows.push({ province, district, municipality, serviceable: true, surchargeNpr: 0 });
      }
    }
  }

  await prisma.geoNepal.createMany({ data: rows });
  console.log(`geo: ${rows.length} municipalities seeded`);
}

async function main() {
  await seedSettings();
  await seedGeo();
}

main()
  .catch((e) => {
    console.error('seed failed:', e.message);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
