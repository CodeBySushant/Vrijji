/**
 * Runs the real BoodmoProvider against the live API and prints what came back.
 *
 *   node verify-boodmo.mjs
 *
 * Read-only: every call is a GET and no order is placed. It picks a real maker,
 * walks down to a configuration, lists parts, opens one, and reports fitment,
 * pricing and the fields the storefront depends on.
 */

import { createRequire } from 'module';
const require = createRequire(import.meta.url);
require('dotenv').config();

const { BoodmoProvider } = require('./src/catalog/boodmoProvider');

const p = new BoodmoProvider({
  baseUrl: process.env.BOODMO_API_URL || 'https://demoapi.boodmo.in',
  login: process.env.BOODMO_LOGIN || 'demoapi',
  password: process.env.BOODMO_PASSWORD || '3434536656',
  mediaBase: process.env.BOODMO_MEDIA_URL || 'https://boodmo.com',
});

const ok = (s) => console.log('  \x1b[32m✔\x1b[0m ' + s);
const bad = (s) => console.log('  \x1b[31m✘\x1b[0m ' + s);
const warn = (s) => console.log('  \x1b[33m!\x1b[0m ' + s);

let failures = 0;

async function step(label, fn) {
  console.log('\n' + label);
  try { await fn(); } catch (e) { bad(e.message); failures++; }
}

await step('1. Vehicle cascade', async () => {
  const brands = await p.getBrands();
  ok(`${brands.length} makers, ${brands.filter(b => b.popular).length} featured`);
  console.log('     featured: ' + brands.filter(b => b.popular).map(b => b.name).join(', '));

  // Prefer a maker likely to have Nepal-market stock.
  const pick = ['MARUTI', 'MARUTI SUZUKI', 'HYUNDAI', 'TATA']
    .map(n => brands.find(b => b.name.toUpperCase() === n))
    .find(Boolean) || brands.find(b => b.popular) || brands[0];
  globalThis.__brand = pick.name;
  ok(`using maker: ${pick.name}`);

  const models = await p.getModels(pick.name);
  ok(`${models.length} lines`);
  console.log('     ' + models.slice(0, 8).map(m => m.name).join(', '));
  if (!models.length) throw new Error('no lines returned for ' + pick.name);
  globalThis.__model = models[0].name;

  const v = await p.getVariants(pick.name, models[0].name);
  ok(`${v.configurations.length} configurations, ${v.years.length} years`);
  console.log('     years:   ' + v.years.slice(0, 8).join(', '));
  console.log('     configs: ' + v.variants.slice(0, 3).join(' | '));
  if (!v.configurations.length) throw new Error('no configurations');
  globalThis.__configId = v.configurations[0].id;
  ok(`using configurationId ${globalThis.__configId}`);
});

await step('2. Categories', async () => {
  const cats = await p.getCategories();
  ok(`${cats.length} top-level categories`);
  console.log('     ' + cats.slice(0, 6).map(c => c.name).join(', '));
  const withKids = cats.find(c => c.children.length);
  if (withKids) {
    ok(`"${withKids.name}" has ${withKids.children.length} children`);
    globalThis.__catId = withKids.children[0].id;
  } else {
    globalThis.__catId = cats[0]?.id;
  }
  if (cats[0]?.image) ok('category image: ' + cats[0].image);
  else warn('no category image — check BOODMO_MEDIA_URL');
});

await step('3. Part listing (the call that used to 400)', async () => {
  const empty = await p.getParts({});
  if (empty.needsFilter) ok('no-filter request short-circuits without hitting the API');

  let list = await p.getParts({ configurationId: globalThis.__configId, limit: 12 });
  if (!list.rows.length) {
    warn('nothing for that configuration alone, retrying with a category');
    list = await p.getParts({ category: globalThis.__catId, limit: 12 });
  }
  ok(`total ${list.total}, mapped ${list.rows.length} priced rows`);
  if (!list.rows.length) throw new Error('no parts returned — widen the filter');

  const r = list.rows[0];
  console.log(`     ${r.brand} — ${r.name}`);
  console.log(`     partNumber ${r.partNumber} | Rs ${r.priceInr} | HSN ${r.hsCategory} | ${r.weightKg}kg (est)`);
  if (r.hsCategory) ok('HSN normalised for the duty table'); else warn('no HSN on this part');
  if (r.image) ok('image resolved'); else warn('no image — check BOODMO_MEDIA_URL');
  globalThis.__slug = r.slug;
});

await step('4. Part detail, offers and fitment', async () => {
  const part = await p.getPartBySlug(globalThis.__slug);
  if (!part) throw new Error('slug did not resolve: ' + globalThis.__slug);
  ok(`${part.brand} — ${part.name}`);
  console.log(`     price Rs ${part.priceInr} (${part.priceSource}), MRP ${part.mrpInr}`);
  console.log(`     offers ${part.offerCount} | stock ${part.stock} | ETA ${part.etaDays}d | seller ${part.sellerName}`);
  if (part.offerCount > 0) ok('live offer pricing'); else warn('no offers — falling back to MRP');

  console.log(`     images ${part.images.length}`);
  if (part.fitment.length) {
    ok(`REAL FITMENT: ${part.fitment.length} of ${part.fitmentTotal} vehicles`);
    part.fitment.slice(0, 3).forEach(f =>
      console.log(`       ${f.maker} ${f.line} ${f.configuration} ${f.from || ''}–${f.to || 'now'}`));
  } else warn('no compatibility rows for this part');

  if (part.alternatives.length) ok(`${part.alternatives.length} replacements (analogues)`);
  else warn('no replacements');

  if (part.partNumber) ok('numberPublic present');
  if ('number' in part) { bad('INTERNAL number leaked into output'); failures++; }
  else ok('internal number correctly withheld');
});

await step('5. Search (the call that used to 500)', async () => {
  for (const term of ['brake pad for swift', 'oil filter', 'maruti swift brake pads 2015']) {
    const r = await p.search(term);
    const how = r.resolved
      ? `smartsearch -> category ${r.resolved.categoryId}, vehicle ${r.resolved.vehicleId}`
      : r.matchedCategory
        ? `fallback -> category "${r.matchedCategory}"`
        : 'no match';
    const line = `"${term}": ${r.rows.length} rows (${how})`;
    r.rows.length ? ok(line) : warn(line);
    if (r.needsClarification) console.log('       smartsearch wanted clarification; fallback used');
  }
});

await step('6. Weight estimates (no weight exists in the API)', async () => {
  const list = await p.getParts({ category: globalThis.__catId, limit: 10 });
  for (const r of list.rows.slice(0, 6)) {
    console.log(`     ${String(r.weightKg).padStart(6)} kg  ${r.className || '-'}  |  ${r.name.slice(0, 44)}`);
  }
  const silly = list.rows.filter((r) => /nut|bolt|clip|screw|washer|seal|gasket/i.test(r.className || '') && r.weightKg > 1);
  if (silly.length) { bad(`${silly.length} small fastener(s) estimated over 1kg`); failures++; }
  else ok('no small fastener over-estimated');
});

console.log('\n' + '-'.repeat(60));
if (failures) {
  console.log(`\x1b[31m${failures} check(s) failed.\x1b[0m Send me the output above.`);
  process.exit(1);
}
console.log('\x1b[32mAll checks passed.\x1b[0m Set CATALOG_SOURCE=boodmo and restart the server.');
