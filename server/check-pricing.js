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
  priceOrder, priceUnit, carriageBlock, carriageOptions,
  updateSettings, replaceSettings, getSettings,
  UnpricedPartError, PricingConfigError, InvalidModeError, CARRIAGE_MODES, DEFAULTS,
} = require('./src/pricing');

let passed = 0;
const failures = [];

function check(name, fn) {
  // Every case starts from a clean copy: settings are module-global, and
  // updateSettings merges, so a leaked flag would corrupt the next case.
  replaceSettings(DEFAULTS);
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
const round2 = (n) => Math.round(n * 100) / 100;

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

console.log('\nIndian GST — rate resolution\n');

/** Goods value the engine derived from an INR 100 part, i.e. GST backed out. */
function goodsFor(over) {
  return priceOrder(one({ priceInr: 100, ...over })).goodsNpr;
}

check('gst 18 -> 100 / 1.18', () => {
  updateSettings({ indianGst: { ...structuredClone(DEFAULTS.indianGst), enabled: true } });
  assert.strictEqual(goodsFor({ gst: 18 }), 135.59);   // 100/1.18 x 1.6
});

check('gst 5 (tractor parts) -> 100 / 1.05', () => {
  updateSettings({ indianGst: { ...structuredClone(DEFAULTS.indianGst), enabled: true } });
  assert.strictEqual(goodsFor({ gst: 5 }), 152.38);
});

check('gst 28 -> 100 / 1.28', () => {
  updateSettings({ indianGst: { ...structuredClone(DEFAULTS.indianGst), enabled: true } });
  assert.strictEqual(goodsFor({ gst: 28 }), 125);
});

check('gst 17 is not a real slab -> throws gst_unknown', () => {
  updateSettings({ indianGst: { ...structuredClone(DEFAULTS.indianGst), enabled: true } });
  const err = throws(() => priceOrder(one({ gst: 17 })));
  assert.strictEqual(err.parts[0].reason, 'gst_unknown');
  assert.strictEqual(err.parts[0].gst, 17);
});

check('gst null -> throws gst_unknown', () => {
  updateSettings({ indianGst: { ...structuredClone(DEFAULTS.indianGst), enabled: true } });
  assert.strictEqual(throws(() => priceOrder(one({ gst: null }))).parts[0].reason, 'gst_unknown');
});

check('gst field absent -> throws gst_unknown', () => {
  updateSettings({ indianGst: { ...structuredClone(DEFAULTS.indianGst), enabled: true } });
  const p = part();
  delete p.gst;
  assert.strictEqual(
    throws(() => priceOrder([{ part: p, qty: 1 }])).parts[0].reason, 'gst_unknown'
  );
});

check('stage off -> rate is 0, price untouched', () => {
  assert.strictEqual(goodsFor({ gst: 18 }), 160);
});

check('fallbackPct is consulted when the declared rate is unusable', () => {
  updateSettings({
    indianGst: { ...structuredClone(DEFAULTS.indianGst), enabled: true, fallbackPct: 18 },
  });
  assert.strictEqual(goodsFor({ gst: 17 }), 135.59);
});

/* The trap. `Number(null)` is 0 — finite, non-negative, and wrong. If the cast
 * runs before the null check, an unknown rate resolves to 0%, the part prices at
 * its gross price as though it were GST-free, and nothing in the output looks
 * off. This case fails loudly the moment that ordering is reversed: it would
 * price at 160 instead of throwing. */
check('TRAP: fallbackPct null must not become 0% via Number(null)', () => {
  updateSettings({
    indianGst: { ...structuredClone(DEFAULTS.indianGst), enabled: true, fallbackPct: null },
  });
  let priced = null;
  try {
    priced = priceOrder(one({ priceInr: 100, gst: 17 })).goodsNpr;
  } catch (err) {
    assert.strictEqual(err.reason ?? err.parts[0].reason, 'gst_unknown');
    return;
  }
  throw new assert.AssertionError({
    message: `expected gst_unknown, but the part priced at goodsNpr ${priced}`
      + ' — Number(null) resolved to a 0% rate',
  });
});

check('TRAP: fallbackPct undefined behaves the same as null', () => {
  const g = { ...structuredClone(DEFAULTS.indianGst), enabled: true };
  delete g.fallbackPct;
  updateSettings({ indianGst: g });
  assert.strictEqual(throws(() => priceOrder(one({ gst: 17 }))).parts[0].reason, 'gst_unknown');
});

console.log('\nGST, margin base and the verification table\n');

/** Every stage on, AIR priced, so the two table rows can be reproduced. */
function tableSetup(gstOn, base) {
  updateSettings({
    indianGst: { ...structuredClone(DEFAULTS.indianGst), enabled: gstOn },
    duty: { ...structuredClone(DEFAULTS.duty), enabled: true },
    excise: { ...structuredClone(DEFAULTS.excise), enabled: true },
    greenTax: { ...structuredClone(DEFAULTS.greenTax), enabled: true },
    vat: { ...structuredClone(DEFAULTS.vat), enabled: true },
    margin: { ...structuredClone(DEFAULTS.margin), enabled: true, base, defaultRate: 0.10 },
    freight: {
      ...structuredClone(DEFAULTS.freight),
      enabled: true,
      modes: {
        AIR: { ratePerKg: 420, minCharge: 1200, volumetricDivisor: 5000, transit: '3–5 days' },
        COURIER: { ratePerKg: 0, minCharge: 0, volumetricDivisor: 6000, transit: '5–7 days' },
        ROAD: { ratePerKg: 0, minCharge: 0, volumetricDivisor: 6000, transit: '10–15 days' },
      },
    },
  });
}
const tablePart = { priceInr: 100, hsCategory: '87083000', weightKg: 0.5, gst: 18, category: '' };

check('OLD behaviour holds: gst off + base goods -> ROAD 240, AIR 1870', () => {
  tableSetup(false, 'goods');
  assert.strictEqual(priceOrder(one(tablePart), 'ROAD').total, 240);
  tableSetup(false, 'goods');
  assert.strictEqual(priceOrder(one(tablePart), 'AIR').total, 1870);
});

check('NEW behaviour: gst on + base landed -> ROAD 210, AIR 1980', () => {
  tableSetup(true, 'landed');
  assert.strictEqual(priceOrder(one(tablePart), 'ROAD').total, 210);
  tableSetup(true, 'landed');
  assert.strictEqual(priceOrder(one(tablePart), 'AIR').total, 1980);
});

check('landed base beats goods base on a freight-heavy order', () => {
  tableSetup(false, 'goods');
  const goodsBase = priceOrder(one(tablePart), 'AIR').marginNpr;
  tableSetup(false, 'landed');
  const landedBase = priceOrder(one(tablePart), 'AIR').marginNpr;
  assert.strictEqual(goodsBase, 16);            // 0.9% of a 1,870 sale
  assert.ok(landedBase > goodsBase * 8, `landed ${landedBase} vs goods ${goodsBase}`);
});

check('margin still honours byCategory inside the per-line loop', () => {
  tableSetup(false, 'landed');
  updateSettings({
    margin: {
      ...structuredClone(DEFAULTS.margin),
      enabled: true, base: 'landed', defaultRate: 0.10,
      byCategory: { premium: 0.25 },
    },
  });
  const cheap = priceOrder(one({ ...tablePart, category: 'other' }), 'ROAD').marginNpr;
  const rich = priceOrder(one({ ...tablePart, category: 'premium' }), 'ROAD').marginNpr;
  assert.strictEqual(round2(rich / cheap), 2.5);   // 0.25 vs 0.10
});

check('byCategory rate of 0 is honoured, not replaced by defaultRate', () => {
  tableSetup(false, 'landed');
  updateSettings({
    margin: {
      ...structuredClone(DEFAULTS.margin),
      enabled: true, base: 'landed', defaultRate: 0.10, byCategory: { freebie: 0 },
    },
  });
  assert.strictEqual(priceOrder(one({ ...tablePart, category: 'freebie' }), 'ROAD').marginNpr, 0);
});

check('mixed-GST cart: lines sum exactly to the total', () => {
  tableSetup(true, 'landed');
  const r = priceOrder([
    { part: part({ slug: 'tractor', gst: 5, hsCategory: '87083000', weightKg: 1 }), qty: 1 },
    { part: part({ slug: 'car', gst: 18, hsCategory: '87083000', weightKg: 1 }), qty: 3 },
  ], 'AIR');
  const summed = r.lines.reduce((a, l) => a + l.lineNpr, 0);
  assert.strictEqual(summed, r.total, `lines ${summed} vs total ${r.total}`);
  // The 5% line must carry more net value per unit than the 18% one.
  assert.ok(r.lines[0].unitNpr > r.lines[1].unitNpr,
    'the 5% line should carry more net value per unit than the 18% one');
});

check('mixed-GST cart is apportioned on net, not gross, shares', () => {
  tableSetup(true, 'landed');
  const lines = [
    { part: part({ slug: 'a', gst: 5, hsCategory: '87083000', weightKg: 1 }), qty: 1 },
    { part: part({ slug: 'b', gst: 28, hsCategory: '87083000', weightKg: 1 }), qty: 1 },
  ];
  const r = priceOrder(lines, 'ROAD');
  // Same gross price, different GST: net 95.24 vs 78.13, a 1.219 ratio. If call
  // site 3 were left on gross prices the two lines would come out equal.
  assert.ok(r.lines[0].lineNpr > r.lines[1].lineNpr,
    `expected the 5% line to be dearer: ${r.lines[0].lineNpr} vs ${r.lines[1].lineNpr}`);
  assert.strictEqual(round2(r.lines[0].lineNpr / r.lines[1].lineNpr), 1.22);
});

console.log('\nmargin.base is a validated enum\n');

check('base landed and base goods both price', () => {
  tableSetup(false, 'landed');
  assert.ok(priceOrder(one(tablePart), 'ROAD').total > 0);
  tableSetup(false, 'goods');
  assert.ok(priceOrder(one(tablePart), 'ROAD').total > 0);
});

/* The hazard: `base === 'goods' ? goods : landed` makes every unrecognised
 * value mean landed. settingsStore.load() replaces the margin block wholesale,
 * so a row saved before `base` existed yields undefined — and the deployment
 * would change margin base with nobody choosing it. */
check('TRAP: base undefined must not quietly price as landed', () => {
  tableSetup(false, 'landed');
  const landed = priceOrder(one(tablePart), 'AIR').total;

  /* Built with replaceSettings, not updateSettings: since the one-level merge
   * landed, a patch missing `base` inherits the default instead of erasing it.
   * replaceSettings is the remaining route to this state, so the validator must
   * still catch it. */
  const s = structuredClone(getSettings());
  s.margin = { enabled: true, defaultRate: 0.10, byCategory: {} };
  assert.ok(!('base' in s.margin));
  replaceSettings(s);

  try {
    const got = priceOrder(one(tablePart), 'AIR').total;
    throw new assert.AssertionError({
      message: `expected PricingConfigError, but it priced at ${got}`
        + (got === landed ? ' — silently the landed base' : ''),
    });
  } catch (err) {
    assert.strictEqual(err.name, 'PricingConfigError', err.message);
    assert.strictEqual(err.statusCode, 500);
  }
});

check('after the one-level merge, updateSettings cannot erase base', () => {
  tableSetup(false, 'landed');
  const m = { ...structuredClone(DEFAULTS.margin), enabled: true, defaultRate: 0.10 };
  delete m.base;
  updateSettings({ margin: m });
  // The block merges over the live one, so the default survives.
  assert.strictEqual(getSettings().margin.base, 'landed');
  assert.ok(priceOrder(one(tablePart), 'AIR').total > 0);
});

check('TRAP: an unrecognised base string is refused, not treated as landed', () => {
  tableSetup(false, 'cost-plus');
  assert.throws(() => priceOrder(one(tablePart), 'ROAD'), (e) => e instanceof PricingConfigError);
});

check('base null is refused', () => {
  tableSetup(false, null);
  assert.throws(() => priceOrder(one(tablePart), 'ROAD'), (e) => e instanceof PricingConfigError);
});

check('an invalid base is inert while margin is disabled', () => {
  tableSetup(false, 'landed');
  updateSettings({ margin: { ...structuredClone(DEFAULTS.margin), enabled: false, base: 'nonsense' } });
  // Nothing is being earned, so nothing should break.
  assert.ok(priceOrder(one(tablePart), 'ROAD').total > 0);
});

console.log('\nWeight fallback\n');

check('a part with no weight is estimated, never charged as 0 kg', () => {
  tableSetup(false, 'landed');
  const p = part({ hsCategory: '87083000', name: 'Brake Disc', category: '' });
  delete p.weightKg;
  const r = priceOrder([{ part: p, qty: 1 }], 'AIR');
  // 5 kg estimated x 1.15 buffer x 420 = 2,415, well over the 1,200 minimum.
  assert.strictEqual(r.freightNpr, 2415);
});

check('weightKg 0 and null both fall back to the estimate', () => {
  tableSetup(false, 'landed');
  for (const w of [0, null, undefined, -2]) {
    const r = priceOrder(one({ weightKg: w, name: 'Brake Disc', hsCategory: '87083000' }), 'AIR');
    assert.strictEqual(r.freightNpr, 2415, `weightKg ${w} did not fall back`);
  }
});

check('a declared weight still wins over the estimate', () => {
  tableSetup(false, 'landed');
  const r = priceOrder(one({ weightKg: 0.5, name: 'Brake Disc', hsCategory: '87083000' }), 'AIR');
  assert.strictEqual(r.freightNpr, 1200);   // 0.575 kg x 420 = 241.5, so the minimum
});

check('an unrecognised name falls back to DEFAULT_KG, not zero', () => {
  tableSetup(false, 'landed');
  const p = part({ name: 'Zzzz Widget', hsCategory: '87083000' });
  delete p.weightKg;
  const r = priceOrder([{ part: p, qty: 1 }], 'AIR');
  assert.strictEqual(r.freightNpr, 1200);   // 1.5 x 1.15 x 420 = 724.5 -> minimum
  assert.ok(r.freightNpr > 0);
});

console.log('\nSettings merge\n');

check('CRASH: updateSettings({duty:{enabled:true}}) must still price', () => {
  updateSettings({ duty: { enabled: true } });
  const s = getSettings();
  assert.deepStrictEqual(s.duty.byHs, {}, 'byHs was wiped by the patch');
  assert.strictEqual(s.duty.defaultRate, 0.20, 'defaultRate was wiped by the patch');
  assert.strictEqual(s.duty.requireTariff, true, 'requireTariff was wiped by the patch');
  // The crash was here: govRatesFor read byHs[hs] off undefined.
  // Only duty is on, so goods 1,600 + 20% customs = 1,920.
  assert.strictEqual(priceOrder(one({ hsCategory: MATCHED })).total, 1920);
});

check('a one-key patch leaves every sibling block alone', () => {
  updateSettings({ duty: { enabled: true } });
  const s = getSettings();
  assert.strictEqual(s.vat.rate, 0.13);
  assert.strictEqual(s.margin.base, 'landed');
  assert.strictEqual(s.fxInrToNpr, 1.6);
});

check('ONE level only: a nested rate table still replaces wholesale', () => {
  // Deep-merging freight.modes would make removing a mode impossible.
  updateSettings({
    freight: { modes: { AIR: { ratePerKg: 999, minCharge: 0, volumetricDivisor: 5000 } } },
  });
  const s = getSettings();
  assert.deepStrictEqual(Object.keys(s.freight.modes), ['AIR'], 'modes should have been replaced');
  assert.strictEqual(s.freight.weightBuffer, 1.15, 'freight siblings should survive');
});

check('ONE level only: arrays replace, they do not concatenate', () => {
  updateSettings({ indianGst: { allowed: [5, 18] } });
  assert.deepStrictEqual(getSettings().indianGst.allowed, [5, 18]);
});

check('byHs replaces wholesale, so an override can be removed', () => {
  updateSettings({ duty: { byHs: { '87083000': 0.05 } } });
  assert.deepStrictEqual(getSettings().duty.byHs, { '87083000': 0.05 });
  updateSettings({ duty: { byHs: {} } });
  assert.deepStrictEqual(getSettings().duty.byHs, {});
});

check('a scalar block replaces rather than merging', () => {
  updateSettings({ fxInrToNpr: 1.75 });
  assert.strictEqual(getSettings().fxInrToNpr, 1.75);
});

check('settingsStore.load(): a saved block missing a new key keeps the default', () => {
  // Exactly what a `duty` row written before requireTariff existed looks like.
  const savedRow = { enabled: true, useTariff: true, defaultRate: 0.20, byHs: {} };
  assert.ok(!('requireTariff' in savedRow));
  updateSettings({ duty: savedRow });
  assert.strictEqual(getSettings().duty.requireTariff, true,
    'requireTariff came back undefined — the guard would be silently off in production');
  // And the guard genuinely still fires.
  assert.strictEqual(
    throws(() => priceOrder(one({ hsCategory: UNMATCHED }))).parts[0].reason, 'tariff_unknown'
  );
});

check('settingsStore.reset(): replaceSettings drops stale keys inside a block', () => {
  updateSettings({ duty: { junkKeyFromAnOldRelease: true } });
  assert.strictEqual(getSettings().duty.junkKeyFromAnOldRelease, true);
  replaceSettings(DEFAULTS);
  assert.strictEqual(getSettings().duty.junkKeyFromAnOldRelease, undefined);
  assert.strictEqual(getSettings().duty.requireTariff, true);
});

check('replaceSettings deep-copies, so DEFAULTS cannot be mutated through it', () => {
  replaceSettings(DEFAULTS);
  getSettings().duty.byHs['87083000'] = 0.99;
  assert.deepStrictEqual(DEFAULTS.duty.byHs, {}, 'DEFAULTS was mutated');
});

console.log('\nbyHs normalisation\n');

/** Duty rate the engine actually applied, as a fraction of the 1,600 goods value. */
function dutyRate(hsCategory, byHs) {
  allStagesOn({ requireTariff: true, byHs });
  return round2(priceOrder(one({ hsCategory })).dutyNpr / 1600);
}

check('override keyed 8708.30 fires for a part stored as 87083000', () => {
  assert.strictEqual(dutyRate('87083000', { '8708.30': 0.05 }), 0.05);
});

/* The reverse is deliberately NOT matched. A part recorded to six digits cannot
 * be shown to be any particular eight-digit line under that family — 870830
 * contains 87083010, 87083020 and more — so applying a specific line's rate
 * would be a guess, and arbitrary if two such overrides shared a family. */
check('an 8-digit override does NOT fire for a 6-digit part', () => {
  // Falls through to the tariff's own 20% for 8708, not the 5% override.
  assert.strictEqual(dutyRate('8708.30', { '87083000': 0.05 }), 0.20);
});

check('to reach a 6-digit part, key the override at 6 digits', () => {
  assert.strictEqual(dutyRate('8708.30', { '870830': 0.05 }), 0.05);
});

check('punctuated key and punctuated part both normalise', () => {
  assert.strictEqual(dutyRate('8708.30.00', { '8708.30': 0.07 }), 0.07);
});

check('an unrelated HS is not caught by the override', () => {
  // 8507 batteries must keep their own 15% tariff rate, not the 8708 override.
  assert.strictEqual(dutyRate('85071000', { '8708.30': 0.05 }), 0.15);
});

check('longest key wins when two overrides could match', () => {
  assert.strictEqual(dutyRate('87083000', { '8708': 0.03, '870830': 0.09 }), 0.09);
});

check('a normalised override still satisfies the tariff guard', () => {
  // The override is the escape hatch; it must work for an unmatched code too.
  allStagesOn({ requireTariff: true, byHs: { '9999.99': 0.04 } });
  assert.strictEqual(priceOrder(one({ hsCategory: '99999900' })).dutyNpr, 64);
});

check('an override of 0 is honoured, not read as absent', () => {
  assert.strictEqual(dutyRate('87083000', { '8708.30': 0 }), 0);
});

console.log('\npriceUnit degrades, but only for the right reasons\n');

check('unchanged: a part with no price returns null', () => {
  assert.strictEqual(priceUnit(part({ priceInr: null })), null);
  assert.strictEqual(priceUnit(part({ priceInr: 0 })), null);
  assert.strictEqual(priceUnit(part({ priceInr: 'abc' })), null);
});

check('unchanged: a normal part still returns a number', () => {
  assert.strictEqual(priceUnit(part({ hsCategory: MATCHED })), 1600);
});

check('an unresolvable HS returns null instead of 500ing the category page', () => {
  allStagesOn({ requireTariff: true });
  // priceOrder refuses this part...
  throws(() => priceOrder(one({ hsCategory: UNMATCHED })));
  // ...but a listing page must degrade, not crash.
  assert.strictEqual(priceUnit(part({ hsCategory: UNMATCHED })), null);
});

check('an unknown GST rate returns null too', () => {
  updateSettings({ indianGst: { enabled: true } });
  assert.strictEqual(priceUnit(part({ gst: 17 })), null);
});

check('one bad part does not take out the parts around it', () => {
  allStagesOn({ requireTariff: true });
  const shelf = [
    part({ slug: 'a', hsCategory: MATCHED }),
    part({ slug: 'b', hsCategory: UNMATCHED }),
    part({ slug: 'c', hsCategory: MATCHED }),
  ];
  assert.deepStrictEqual(shelf.map(priceUnit), [2170, null, 2170]);
});

/* The split that matters. A bare try/catch would turn every genuine bug into
 * "price on request" forever, silently, on every card. */
check('NOT a blanket catch: a misconfiguration still propagates', () => {
  const s = structuredClone(getSettings());
  s.margin = { enabled: true, defaultRate: 0.10, byCategory: {} };  // no `base`
  replaceSettings(s);
  assert.throws(() => priceUnit(part({ hsCategory: MATCHED })),
    (e) => e instanceof PricingConfigError,
    'a config error must not be swallowed as "price on request"');
});

check('NOT a blanket catch: an unexpected error still propagates', () => {
  const booby = part({ hsCategory: MATCHED });
  // Stands in for a typo or a null deref anywhere in the cascade.
  Object.defineProperty(booby, 'category', {
    get() { throw new TypeError('simulated bug in the cascade'); },
  });
  assert.throws(() => priceUnit(booby), TypeError);
});

console.log('\nCarriage — dangerous goods\n');

const air = (name, hsCategory, over = {}) =>
  carriageBlock([{ part: { name, hsCategory, weightKg: 1, ...over }, qty: 1 }], 'AIR');
const courier = (name, hsCategory, over = {}) =>
  carriageBlock([{ part: { name, hsCategory, weightKg: 1, ...over }, qty: 1 }], 'COURIER');

/* Every row of the table, both directions. The three dry fuel-system parts used
 * to be blocked by the bare keywords 'fuel' and 'diesel'; the four flammable
 * liquids used to be waved onto a passenger aircraft. */
const TABLE = [
  { name: 'Fuel Filter', hs: '84212300', blocked: false },
  { name: 'Fuel Pump Assembly', hs: '84133000', blocked: false },
  { name: 'Diesel Injector', hs: '84133000', blocked: false },
  { name: 'Engine Oil 5W-30 4L', hs: '27101990', blocked: true, via: '27' },
  { name: 'Brake Fluid DOT 4', hs: '38190010', blocked: true, via: '38' },
  { name: 'Coolant Concentrate 1L', hs: '38200000', blocked: true, via: '38' },
  { name: 'Multipurpose Grease', hs: '34031900', blocked: true, via: '34' },
  { name: 'Battery 12V 65Ah', hs: '85071000', blocked: true, via: '8507' },
];

for (const row of TABLE) {
  check(`AIR: ${row.name} (${row.hs}) -> ${row.blocked ? 'blocked' : 'allowed'}`, () => {
    const b = air(row.name, row.hs);
    if (!row.blocked) {
      assert.strictEqual(b, null, `expected allowed, blocked by ${b && (b.match || b.reason)}`);
      return;
    }
    assert.ok(b, 'expected blocked, was allowed');
    assert.strictEqual(b.code, 'RESTRICTED');
    assert.strictEqual(b.match, row.via, `blocked, but via ${b.match} not ${row.via}`);
  });
}

check('the dry fuel-system parts travel by courier too', () => {
  assert.strictEqual(courier('Fuel Filter', '84212300'), null);
  assert.strictEqual(courier('Diesel Injector', '84133000'), null);
});

check('courier also refuses the DG chapters', () => {
  for (const [n, hs] of [['Engine Oil', '27101990'], ['Brake Fluid', '38190010'],
    ['Grease', '34031900'], ['Battery', '85071000']]) {
    assert.ok(courier(n, hs), `${n} should be refused by courier`);
  }
});

check('ROAD still carries everything, including the DG chapters', () => {
  for (const row of TABLE) {
    assert.strictEqual(
      carriageBlock([{ part: { name: row.name, hsCategory: row.hs, weightKg: 1 }, qty: 1 }], 'ROAD'),
      null, `${row.name} should still go by road`);
  }
});

check('keywords still catch a battery whose HS is wrong', () => {
  // The backstop: HS says brake pads, the name says battery. find() returns the
  // first matching keyword, so either 'battery' or 'lithium' is a correct block.
  const b = air('Lithium Battery Pack', '87083000');
  assert.ok(b, 'a mislabelled battery must not reach an aircraft');
  assert.ok(['battery', 'lithium'].includes(b.match), `blocked via ${b.match}`);
  // And on its own, without the word "battery" anywhere.
  assert.strictEqual(air('Lithium Cell Module', '87083000').match, 'lithium');
});

check('narrowed keywords: bare fuel/diesel/paint no longer catch dry parts', () => {
  for (const n of ['Fuel Rail', 'Fuel Tank Cap', 'Diesel Glow Plug',
    'Fuel Level Sensor', 'Paint Protection Film']) {
    assert.strictEqual(air(n, '87083000'), null, `${n} should not be blocked`);
  }
});

check('narrowed keywords still catch the actual liquids by phrase', () => {
  for (const n of ['Spray Paint Aerosol', 'Paint Thinner 1L', 'Brake Cleaner', 'Diesel Fuel Additive']) {
    assert.ok(air(n, '87083000'), `${n} should be blocked`);
  }
});

console.log('\nCarriage — unclassified parts\n');

check('no HS at all is refused by AIR and COURIER', () => {
  for (const hs of ['', null, undefined]) {
    const b = air('Mystery Widget', hs);
    assert.ok(b, `hsCategory ${JSON.stringify(hs)} should be refused`);
    assert.strictEqual(b.code, 'HS_UNKNOWN');
    assert.strictEqual(b.reason, 'unclassified');
    assert.ok(courier('Mystery Widget', hs));
  }
});

check('a too-short HS is not a usable HS', () => {
  assert.ok(air('Mystery Widget', '87'), '2 digits cannot tell 8507 from the rest of ch.85');
  assert.ok(air('Mystery Widget', '8708'), '4 digits is still under the 6-digit minimum');
  assert.strictEqual(air('Brake Pad', '870830'), null, '6 digits is usable');
});

check('an unclassified part still travels by ROAD', () => {
  assert.strictEqual(
    carriageBlock([{ part: { name: 'Mystery Widget', hsCategory: '', weightKg: 1 }, qty: 1 }], 'ROAD'),
    null, 'road carries what air will not — it is the fallback');
});

check('the setting is a visible decision, and can be turned off', () => {
  updateSettings({ carriage: { requireHsForRestrictedModes: false } });
  assert.strictEqual(air('Mystery Widget', ''), null);
  // And the modes table survived the one-level merge.
  assert.strictEqual(getSettings().carriage.modes.AIR.maxKgPerPiece, 32);
});

check('carriageOptions reports road as the survivor for an unclassified part', () => {
  const lines = [{ part: { name: 'Mystery Widget', hsCategory: '', weightKg: 1 }, qty: 1 }];
  const allowed = carriageOptions(lines).filter((o) => o.allowed).map((o) => o.mode);
  assert.deepStrictEqual(allowed, ['ROAD']);
});

console.log('\nCarriage — piece weight\n');

check('an unweighed heavy part is no longer waved through the cap', () => {
  // Gearbox estimates at 32 kg, over both the 30 and 32 kg limits.
  const p = { name: 'Gearbox Assembly', hsCategory: '87084000' };
  const b = carriageBlock([{ part: p, qty: 1 }], 'COURIER');
  assert.ok(b, 'an unweighed gearbox should not pass a 30 kg cap');
  assert.strictEqual(b.code, 'TOO_HEAVY');
  assert.ok(b.weightKg > 30, `weight came through as ${b.weightKg}`);
});

check('a declared weight still governs the cap', () => {
  const b = carriageBlock(
    [{ part: { name: 'Gearbox Assembly', hsCategory: '87084000', weightKg: 2 }, qty: 1 }], 'COURIER');
  assert.strictEqual(b, null);
});

check('every mock catalogue part still has an air/courier verdict', () => {
  const { PARTS } = require('./src/data/catalog');
  const noHs = PARTS.filter((p) => String(p.hsCategory || '').replace(/\D/g, '').length < 6);
  assert.strictEqual(noHs.length, 0,
    `${noHs.length} catalogue parts would be blocked from air and courier`);
});

console.log('\nMode validation — fail closed\n');

const DG = { slug: 'batt', name: 'Battery 12V 65Ah', priceInr: 8900, hsCategory: '85071000', weightKg: 14 };
const dgLines = [{ part: DG, qty: 1 }];

/* Every shape a mode can arrive in from req.body. Both public routes read it
 * straight off the JSON body, so all of these were reachable unauthenticated. */
const BAD_MODES = ['SEA', 'sea', 'AIRCARGO', 'Air', 'air', '', ' ROAD', 'ROAD ',
  null, 0, 1, 'ROAD,AIR', [], {}, ['ROAD'], { mode: 'ROAD' }, true, NaN];

check('carriageBlock refuses every unknown mode instead of allowing it', () => {
  for (const m of BAD_MODES) {
    assert.throws(() => carriageBlock(dgLines, m), (e) => e instanceof InvalidModeError,
      `mode ${JSON.stringify(m)} did not fail closed`);
  }
});

check('priceOrder refuses every unknown mode', () => {
  for (const m of BAD_MODES) {
    assert.throws(() => priceOrder(dgLines, m), (e) => e instanceof InvalidModeError,
      `mode ${JSON.stringify(m)} was priced`);
  }
});

check('EXPLOIT: a battery cannot be smuggled onto an undefined mode', () => {
  // The whole point. Blocked on the modes that exist...
  assert.ok(carriageBlock(dgLines, 'AIR'), 'battery must not fly');
  assert.ok(carriageBlock(dgLines, 'COURIER'), 'battery must not go by courier');
  // ...and not quietly allowed on one that does not.
  for (const m of ['SEA', 'sea', 'AIRCARGO', '']) {
    assert.throws(() => carriageBlock(dgLines, m), InvalidModeError,
      `battery reached carriage via mode ${JSON.stringify(m)}`);
    assert.throws(() => priceOrder(dgLines, m), InvalidModeError,
      `battery was priced via mode ${JSON.stringify(m)}`);
  }
});

check('the three real modes still work', () => {
  for (const m of CARRIAGE_MODES) {
    assert.doesNotThrow(() => carriageBlock([{ part: part(), qty: 1 }], m));
    assert.strictEqual(priceOrder([{ part: part(), qty: 1 }], m).total, 1600);
  }
  assert.deepStrictEqual([...CARRIAGE_MODES], ['AIR', 'COURIER', 'ROAD']);
});

check('the default mode is still ROAD', () => {
  assert.strictEqual(priceOrder([{ part: part(), qty: 1 }]).mode, 'ROAD');
});

check('InvalidModeError is a 400 and names the allowed set', () => {
  try {
    priceOrder(dgLines, 'SEA');
    assert.fail('expected a throw');
  } catch (err) {
    assert.strictEqual(err.statusCode, 400, 'must be a client error, not a 500');
    assert.deepStrictEqual(err.allowed, ['AIR', 'COURIER', 'ROAD']);
    assert.match(err.message, /SEA/);
  }
});

check('mode is validated before carriage.enabled is consulted', () => {
  updateSettings({ carriage: { enabled: false } });
  // Carriage checks off must not become a way to pass an unknown mode.
  assert.throws(() => carriageBlock(dgLines, 'SEA'), InvalidModeError);
  assert.strictEqual(carriageBlock(dgLines, 'AIR'), null);
});

check('a real mode with no rules table fails closed, not open', () => {
  const s = structuredClone(getSettings());
  delete s.carriage.modes.AIR;
  replaceSettings(s);
  assert.throws(() => carriageBlock(dgLines, 'AIR'), (e) => e instanceof PricingConfigError,
    'a missing rules table must not read as unrestricted');
});

check('a real mode with no freight rates raises config, not TypeError', () => {
  const s = structuredClone(getSettings());
  s.freight.enabled = true;
  delete s.freight.modes.ROAD;
  replaceSettings(s);
  assert.throws(() => priceOrder([{ part: part(), qty: 1 }], 'ROAD'),
    (e) => e instanceof PricingConfigError && !(e instanceof TypeError));
});

check('volumetricDivisor 0 is honoured, not silently 5000', () => {
  const s = structuredClone(getSettings());
  s.freight.enabled = true;
  s.freight.modes.AIR = { ratePerKg: 1, minCharge: 0, volumetricDivisor: 0 };
  replaceSettings(s);
  const dims = { part: { ...part(), weightKg: 1, dims: { l: 10, w: 10, h: 10 } }, qty: 1 };
  // A divisor of 0 makes volumetric weight Infinity; with `||` it would have
  // quietly become 5000 and produced a small finite number instead.
  assert.strictEqual(priceOrder([dims], 'AIR').freightNpr, Infinity);
});

check('admin and the engine read the same allowlist', () => {
  const admin = require('fs').readFileSync('./src/routes/admin.js', 'utf8');
  assert.ok(admin.includes('CARRIAGE_MODES.includes(mode)'),
    'admin.js should use the exported allowlist, not its own literal');
  assert.ok(!/\['AIR', 'COURIER', 'ROAD'\]/.test(admin),
    'admin.js still has a hardcoded mode list that can drift');
});

console.log();
if (failures.length) {
  console.log(`${passed} passed, ${failures.length} FAILED`);
  process.exit(1);
}
console.log(`${passed} passed.`);
