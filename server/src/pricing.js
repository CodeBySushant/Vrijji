// Landed cost engine — the single source of truth for every price on the site.
// Runs server-side only. Never duplicate this logic on the client.
//
// STATUS: freight, duty, VAT and margin are switched OFF for the MVP.
// Price shown = boodmo price x 1.60 (the NPR/INR peg).
// Each stage below is already wired; turning it on is a settings change,
// not a code change. See brief section 6 for the full specification.

const DEFAULTS = {
  fxInrToNpr: 1.6,

  // --- Stages disabled for MVP. Flip `enabled` when real rates arrive. ---
  freight: {
    enabled: false,
    weightBuffer: 1.15,
    modes: {
      AIR: { ratePerKg: 0, minCharge: 0, volumetricDivisor: 5000, transit: '3–5 days' },
      COURIER: { ratePerKg: 0, minCharge: 0, volumetricDivisor: 6000, transit: '5–7 days' },
      ROAD: { ratePerKg: 0, minCharge: 0, volumetricDivisor: 6000, transit: '10–15 days' },
    },
  },
  insurance: { enabled: false, rate: 0.01 },
  duty: { enabled: false, defaultRate: 0, byHs: {} },
  vat: { enabled: false, rate: 0.13 },
  margin: { enabled: false, defaultRate: 0, byCategory: {} },

  rounding: 10,
};

let settings = structuredClone(DEFAULTS);

function getSettings() {
  return settings;
}
function updateSettings(patch) {
  settings = { ...settings, ...patch };
  return settings;
}

function chargeableWeight(part, qty, mode) {
  const f = settings.freight;
  const actual = (part.weightKg || 0) * qty;
  let volumetric = 0;
  if (part.dims) {
    const d = f.modes[mode]?.volumetricDivisor || 5000;
    volumetric = ((part.dims.l * part.dims.w * part.dims.h) / d) * qty;
  }
  return Math.max(actual, volumetric) * f.weightBuffer;
}

/**
 * Price a set of line items as one consolidated shipment.
 * @param {Array<{part:object, qty:number}>} lines
 * @param {'AIR'|'COURIER'|'ROAD'} mode
 * @returns full itemised breakdown, all figures in NPR
 */
function priceOrder(lines, mode = 'ROAD') {
  const s = settings;
  const goodsInr = lines.reduce((sum, l) => sum + l.part.priceInr * l.qty, 0);
  const goodsNpr = goodsInr * s.fxInrToNpr;

  let freightNpr = 0;
  if (s.freight.enabled) {
    const kg = lines.reduce((sum, l) => sum + chargeableWeight(l.part, l.qty, mode), 0);
    const m = s.freight.modes[mode];
    freightNpr = Math.max(kg * m.ratePerKg, m.minCharge);
  }

  const insuranceNpr = s.insurance.enabled ? goodsNpr * s.insurance.rate : 0;
  const cifNpr = goodsNpr + freightNpr + insuranceNpr;

  let dutyNpr = 0;
  if (s.duty.enabled) {
    // Duty is assessed per line so mixed-HS carts are correct.
    const totalGoods = goodsNpr || 1;
    dutyNpr = lines.reduce((sum, l) => {
      const lineGoods = l.part.priceInr * l.qty * s.fxInrToNpr;
      const share = lineGoods / totalGoods;
      const lineCif = lineGoods + (freightNpr + insuranceNpr) * share;
      const rate = s.duty.byHs[l.part.hsCategory] ?? s.duty.defaultRate;
      return sum + lineCif * rate;
    }, 0);
  }

  const vatNpr = s.vat.enabled ? (cifNpr + dutyNpr) * s.vat.rate : 0;

  let marginNpr = 0;
  if (s.margin.enabled) {
    marginNpr = lines.reduce((sum, l) => {
      const lineGoods = l.part.priceInr * l.qty * s.fxInrToNpr;
      const rate = s.margin.byCategory[l.part.category] ?? s.margin.defaultRate;
      return sum + lineGoods * rate;
    }, 0);
  }

  const raw = cifNpr + dutyNpr + vatNpr + marginNpr;
  const total = Math.ceil(raw / s.rounding) * s.rounding;

  return {
    fxRate: s.fxInrToNpr,
    mode,
    goodsInr,
    breakdown: [
      { key: 'goods', label: 'Parts', npr: round(goodsNpr), always: true },
      { key: 'freight', label: 'Shipping to Nepal', npr: round(freightNpr), enabled: s.freight.enabled },
      { key: 'insurance', label: 'Insurance', npr: round(insuranceNpr), enabled: s.insurance.enabled },
      { key: 'duty', label: 'Customs duty', npr: round(dutyNpr), enabled: s.duty.enabled },
      { key: 'vat', label: 'VAT', npr: round(vatNpr), enabled: s.vat.enabled },
      { key: 'margin', label: 'Service fee', npr: round(marginNpr), enabled: s.margin.enabled },
    ],
    goodsNpr: round(goodsNpr),
    freightNpr: round(freightNpr),
    dutyNpr: round(dutyNpr),
    vatNpr: round(vatNpr),
    marginNpr: round(marginNpr),
    total,
  };
}

/** Convenience for listing pages — price one unit. */
function priceUnit(part) {
  return priceOrder([{ part, qty: 1 }]).total;
}

const round = (n) => Math.round(n * 100) / 100;

module.exports = { priceOrder, priceUnit, getSettings, updateSettings, DEFAULTS };
