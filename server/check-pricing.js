/**
 * Checks for the landed cost engine.
 *
 *   node check-pricing.js
 *
 * Plain node, no framework. Exits non-zero on the first failing assertion set,
 * after running them all — a partial pass is still worth reading.
 *
 * The subject here is the tariff guard: a part whose HS code matches no row in
 * the FY 2083/84 schedule must not be charged a guessed rate. `duty.defaultRate`
 * is 0.20, which is the correct customs rate for HS 8708 — the largest bucket in
 * the catalogue — so the old fall-through looked right on every spot check while
 * silently mispricing the tail.
 */

const assert = require('assert');
const {
  priceOrder, updateSettings, UnpricedPartError, DEFAULTS,
} = require('./src/pricing');

let passed = 0;
const failures = [];

function check(name, fn) {
  // Every case starts from a clean copy: settings are module-global and
  // updateSettings shallow-merges, so a leaked flag would corrupt the next case.
  updateSettings(structuredClone(DEFAULTS));
  try {
    fn();
    passed++;
    console.log('  ok   ' + name);
  } catch (err) {
    failures.push({ name, err });
    console.log('  FAIL ' + name + '\n         ' + (err && err.message));
  }
}

/** All four government stages on, with whatever duty tweaks the case needs. */
function allStagesOn(dutyPatch = {}) {
  updateSettings({
    duty: { ...structuredClone(DEFAULTS.duty), enabled: true, ...dutyPatch },
    excise: { ...structuredClone(DEFAULTS.excise), enabled: true },
    greenTax: { ...structuredClone(DEFAULTS.greenTax), enabled: true },
    vat: { ...structuredClone(DEFAULTS.vat), enabled: true },
  });
}

const part = (over = {}) => ({
  slug: 'test-part', name: 'Test Part', priceInr: 1000, hsCategory: '87083000', ...over,
});
const one = (over) => [{ part: part(over), qty: 1 }];

/** Run fn and return the UnpricedPartError it threw, failing if it did not. */
function throws(fn) {
  try {
    fn();
  } catch (err) {
    assert.ok(err instanceof UnpricedPartError, 'expected UnpricedPartError, got ' + err.name);
    assert.strictEqual(err.statusCode, 409, 'statusCode should stay 409');
    return err;
  }
  throw new assert.AssertionError({ message: 'expected a throw, none happened' });
}

const MATCHED = '87083000';    // brake parts, 20% customs — in the schedule
const UNMATCHED = '87514000';  // no such heading; chapter 87 stops at 8716

console.log('\nTariff guard\n');

check('unmatched HS + requireTariff on -> throws tariff_unknown', () => {
  allStagesOn({ requireTariff: true });
  const err = throws(() => priceOrder(one({ hsCategory: UNMATCHED })));
  assert.strictEqual(err.parts.length, 1);
  assert.strictEqual(err.parts[0].reason, 'tariff_unknown');
  assert.strictEqual(err.parts[0].hsCategory, UNMATCHED);
  assert.strictEqual(err.parts[0].slug, 'test-part');
});

check('empty hsCategory -> throws tariff_unknown', () => {
  allStagesOn({ requireTariff: true });
  const err = throws(() => priceOrder(one({ hsCategory: '' })));
  assert.strictEqual(err.parts[0].reason, 'tariff_unknown');
});

check('null hsCategory -> throws tariff_unknown', () => {
  allStagesOn({ requireTariff: true });
  const err = throws(() => priceOrder(one({ hsCategory: null })));
  assert.strictEqual(err.parts[0].reason, 'tariff_unknown');
});

check('absent hsCategory field -> throws tariff_unknown', () => {
  allStagesOn({ requireTariff: true });
  const p = part();
  delete p.hsCategory;
  const err = throws(() => priceOrder([{ part: p, qty: 1 }]));
  assert.strictEqual(err.parts[0].reason, 'tariff_unknown');
  assert.strictEqual(err.parts[0].hsCategory, null);
});

check('unmatched HS + requireTariff off -> old 20% behaviour still reachable', () => {
  allStagesOn({ requireTariff: false });
  const r = priceOrder(one({ hsCategory: UNMATCHED }));
  assert.strictEqual(r.dutyNpr, 320);     // 1000 x 1.6 x 0.20
  assert.strictEqual(r.total, 2170);
});

check('byHs override on an unmatched code -> prices, no throw', () => {
  allStagesOn({ requireTariff: true, byHs: { [UNMATCHED]: 0.05 } });
  const r = priceOrder(one({ hsCategory: UNMATCHED }));
  assert.strictEqual(r.dutyNpr, 80);      // 1600 x 0.05, the override not the default
});

check('duty disabled -> no throw regardless of requireTariff', () => {
  updateSettings({ duty: { ...structuredClone(DEFAULTS.duty), enabled: false, requireTariff: true } });
  const r = priceOrder(one({ hsCategory: UNMATCHED }));
  assert.strictEqual(r.dutyNpr, 0);
  assert.strictEqual(r.total, 1600);
});

check('useTariff off -> no throw, flat default applies', () => {
  allStagesOn({ requireTariff: true, useTariff: false });
  const r = priceOrder(one({ hsCategory: UNMATCHED }));
  assert.strictEqual(r.dutyNpr, 320);
});

check('mixed cart -> error lists exactly the unmatched line', () => {
  allStagesOn({ requireTariff: true });
  const err = throws(() => priceOrder([
    { part: part({ slug: 'good', name: 'Brake Pad', hsCategory: MATCHED }), qty: 1 },
    { part: part({ slug: 'bad', name: 'Mystery Part', hsCategory: UNMATCHED }), qty: 1 },
  ]));
  assert.strictEqual(err.parts.length, 1);
  assert.strictEqual(err.parts[0].slug, 'bad');
  assert.strictEqual(err.parts[0].hsCategory, UNMATCHED);
});

check('every failing line is collected, not just the first', () => {
  allStagesOn({ requireTariff: true });
  const err = throws(() => priceOrder([
    { part: part({ slug: 'bad-1', hsCategory: UNMATCHED }), qty: 1 },
    { part: part({ slug: 'good', hsCategory: MATCHED }), qty: 1 },
    { part: part({ slug: 'bad-2', hsCategory: '99999999' }), qty: 1 },
  ]));
  assert.deepStrictEqual(err.parts.map((p) => p.slug), ['bad-1', 'bad-2']);
});

console.log('\nTariff reporting\n');

check('matched HS -> allMatched true, unmatched empty', () => {
  allStagesOn({ requireTariff: true });
  const r = priceOrder(one({ hsCategory: MATCHED }));
  assert.strictEqual(r.tariff.allMatched, true);
  assert.deepStrictEqual(r.tariff.unmatched, []);
});

check('guess is visible even with requireTariff off', () => {
  allStagesOn({ requireTariff: false });
  const r = priceOrder(one({ hsCategory: UNMATCHED }));
  assert.strictEqual(r.tariff.allMatched, false);
  assert.strictEqual(r.tariff.unmatched.length, 1);
  assert.strictEqual(r.tariff.unmatched[0].hsCategory, UNMATCHED);
  assert.strictEqual(r.tariff.unmatched[0].name, 'Test Part');
});

check('tariff block is present with every stage off (MVP defaults)', () => {
  const r = priceOrder(one({ hsCategory: MATCHED }));
  assert.strictEqual(r.tariff.allMatched, true);
  assert.strictEqual(r.total, 1600);
});

console.log('\nExisting behaviour\n');

check('unpriced part still throws, now with reason no_price', () => {
  const err = throws(() => priceOrder(one({ priceInr: null })));
  assert.strictEqual(err.parts[0].reason, 'no_price');
});

check('price guard runs before the tariff guard', () => {
  allStagesOn({ requireTariff: true });
  // Both wrong. The customer should hear about the price first.
  const err = throws(() => priceOrder(one({ priceInr: 0, hsCategory: UNMATCHED })));
  assert.strictEqual(err.parts[0].reason, 'no_price');
});

check('matched HS prices exactly as before: NPR 2,170 at INR 1,000', () => {
  allStagesOn({ requireTariff: true });
  const r = priceOrder(one({ hsCategory: MATCHED }));
  assert.strictEqual(r.dutyNpr, 320);
  assert.strictEqual(r.vatNpr, 249.6);
  assert.strictEqual(r.total, 2170);
});

check('MVP default is untouched: price x FX, nothing else', () => {
  const r = priceOrder(one());
  assert.strictEqual(r.total, 1600);
  assert.strictEqual(r.dutyNpr, 0);
});

check('every catalogue part still prices with the guard on', () => {
  allStagesOn({ requireTariff: true });
  const { PARTS } = require('./src/data/catalog');
  const blocked = PARTS.filter((p) => {
    if (!p.priceInr) return false;
    try { priceOrder([{ part: p, qty: 1 }]); return false; } catch { return true; }
  });
  assert.deepStrictEqual(blocked.map((p) => p.slug), []);
});

console.log();
if (failures.length) {
  console.log(`${passed} passed, ${failures.length} FAILED`);
  process.exit(1);
}
console.log(`${passed} passed.`);
