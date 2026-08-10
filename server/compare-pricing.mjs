/**
 * Compares Vrijji's local engine against Riddi's compute_landed_cost, part by
 * part, so the two can be reconciled before either is trusted.
 *
 *   node compare-pricing.mjs
 *
 * Read-only. Needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in server/.env.
 * Without them it still runs and shows the local engine alone, which is useful
 * on its own for checking the tariff wiring.
 */

import { createRequire } from 'module';
const require = createRequire(import.meta.url);
require('dotenv').config();

const { priceOrder, updateSettings, getSettings } = require('./src/pricing');
const { supabasePricing } = require('./src/pricing/supabaseSource');
const { lookupTariff } = require('./src/data/nepalTariff');

// Turn every stage on, with Riddi's cascade bases, so the comparison is fair.
updateSettings({
  duty: { enabled: true, useTariff: true, defaultRate: 0.2, byHs: {} },
  excise: { enabled: true, useTariff: true, defaultRate: 0, onCif: false },
  greenTax: { enabled: true, useTariff: true, defaultRate: 0 },
  vat: { enabled: true, useTariff: true, rate: 0.13, onCif: false },
  insurance: { enabled: false, rate: 0.01 },
  margin: { enabled: true, defaultRate: 0.15, byCategory: {} },
  // Freight off: their MRP already contains it, so leaving ours on would
  // compare a with-freight figure against a with-freight-twice figure.
  freight: { ...getSettings().freight, enabled: false },
});

const SAMPLES = [
  { name: 'Brake pad set',   brand: 'Bosch',  priceInr: 1240,  hs: '870830', weightKg: 1.3 },
  { name: 'Oil filter',      brand: 'MANN',   priceInr: 640,   hs: '842123', weightKg: 0.35 },
  { name: 'Air filter',      brand: 'Bosch',  priceInr: 890,   hs: '842131', weightKg: 0.6 },
  { name: 'Battery 65Ah',    brand: 'Exide',  priceInr: 8900,  hs: '850710', weightKg: 14 },
  { name: 'Headlamp',        brand: 'Lumax',  priceInr: 11400, hs: '851220', weightKg: 3 },
  { name: 'Spark plug set',  brand: 'NGK',    priceInr: 2980,  hs: '851110', weightKg: 0.25 },
  { name: 'Radiator',        brand: 'Denso',  priceInr: 9750,  hs: '870891', weightKg: 6.5 },
  { name: 'Clutch kit',      brand: 'Valeo',  priceInr: 7250,  hs: '870893', weightKg: 7.5 },
];

const health = await supabasePricing.health();
console.log('Supabase:', health.configured
  ? (health.ok ? 'connected' : 'configured but not responding — ' + (health.error || 'no rows'))
  : 'not configured (set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to compare)');
console.log();

const head = ['part', 'HS', 'INR', 'Σrates', 'local NPR', 'Riddi NPR', 'diff'];
console.log(head[0].padEnd(16) + head[1].padEnd(9) + head[2].padStart(7)
  + head[3].padStart(8) + head[4].padStart(12) + head[5].padStart(12) + head[6].padStart(10));
console.log('-'.repeat(74));

let compared = 0;
let worst = 0;

for (const s of SAMPLES) {
  const part = {
    priceInr: s.priceInr, weightKg: s.weightKg, hsCategory: s.hs,
    category: '', name: s.name, slug: s.name,
  };
  const local = priceOrder([{ part, qty: 1 }], 'ROAD').total;

  const t = lookupTariff(s.hs);
  // Sum of the four rates. The effective rate is higher, because the cascade
  // compounds them (excise on customs, VAT on both).
  const dutyPct = t ? (t.customs + t.excise + t.vat + t.green).toFixed(2) : '—';

  const remote = await supabasePricing.priceOne({
    priceInr: s.priceInr, brand: s.brand, hsCategory: s.hs,
  });

  let diff = '—';
  if (remote?.npr) {
    const pct = ((local - remote.npr) / remote.npr) * 100;
    diff = (pct >= 0 ? '+' : '') + pct.toFixed(1) + '%';
    worst = Math.max(worst, Math.abs(pct));
    compared++;
  }

  console.log(
    s.name.padEnd(16) + s.hs.padEnd(9) + String(s.priceInr).padStart(7)
    + String(dutyPct).padStart(8) + String(local).padStart(12)
    + String(remote?.npr ?? '—').padStart(12) + diff.padStart(10)
  );
}

console.log();
if (!compared) {
  console.log('Local engine only. The duty%% column comes from the FY 2083/84 tariff,');
  console.log('so those figures are already real even without Supabase.');
} else {
  console.log(`Compared ${compared} parts. Largest gap: ${worst.toFixed(1)}%.`);
  console.log('Under about 2% is rounding. Anything larger is a real difference in');
  console.log('the cascade — most likely the excise/VAT base or the margin rule.');
}
