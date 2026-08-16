// Landed cost engine — the single source of truth for every price on the site.
// Runs server-side only. Never duplicate this logic on the client.
//
// STATUS: freight, duty, VAT and margin are switched OFF for the MVP.
// Price shown = boodmo price x 1.60 (the NPR/INR peg).
// Each stage below is already wired; turning it on is a settings change,
// not a code change. See brief section 6 for the full specification.

const { lookupTariff } = require('./data/nepalTariff');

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

  /* ---- Customs (§16 Q7, answered) ----
   * Rates now come from the FY 2083/84 Nepal tariff rather than a placeholder.
   * `byHs` remains an override for anything the schedule does not cover or the
   * business chooses to treat differently; the tariff file is the default.
   *
   * `useTariff` off means the old flat defaultRate applies — kept so a demo can
   * be run with round numbers if that is ever wanted.
   *
   * `requireTariff` makes a miss fail closed. Without it a part the schedule
   * does not cover is charged `defaultRate` silently, and 0.20 happens to be
   * right for HS 8708 — the largest bucket in the catalogue — so spot checks
   * look correct while the tail is wrong. Real rates run 0% to 30% customs with
   * excise and green tax up to 15% each, and boodmo declares `hsn` nullable, so
   * a missing code is the expected case rather than an edge one. A `byHs`
   * override still prices: that is the deliberate escape hatch.
   */
  duty: { enabled: false, useTariff: true, requireTariff: true, defaultRate: 0.20, byHs: {} },

  // Levied on a good many parts (filters 5%, lighting 5%, batteries 15%) and
  // absent from the engine until now, which understated every one of them.
  // `onCif` true follows Nepal customs practice (base includes freight). Riddi's
  // production function uses cost instead; flip these to mirror it exactly.
  excise: { enabled: false, useTariff: true, defaultRate: 0, onCif: true },

  // New in FY 2083/84. Batteries 15%, lighting and plugs 5%. Easy to miss and
  // expensive to miss.
  greenTax: { enabled: false, useTariff: true, defaultRate: 0 },

  vat: { enabled: false, useTariff: true, rate: 0.13, onCif: true },
  margin: { enabled: false, defaultRate: 0, byCategory: {} },

  /* ---- Carriage rules (§7.1) ----
   * Freight modes are not interchangeable. Air rejects dangerous goods
   * outright — a lead-acid battery on a passenger flight is an offence, not a
   * preference — and courier networks cap piece weight. These are enforced
   * server-side so a hand-built request cannot bypass them.
   *
   * HS prefixes are matched against the part's hsCategory; keywords against the
   * part name and class, since supplier HS data is not always present.
   */
  carriage: {
    enabled: true,
    modes: {
      AIR: {
        maxKgPerPiece: 32,
        // 8507 accumulators, 3603 igniters, 8104/2805 reactive metals.
        forbidHsPrefixes: ['8507', '3603', '2805'],
        forbidKeywords: [
          'battery', 'batteries', 'accumulator', 'lithium',
          'airbag', 'air bag', 'inflator', 'seat belt pretensioner', 'pretensioner',
          'fire extinguisher', 'aerosol', 'paint', 'thinner', 'solvent',
          'petrol', 'diesel', 'fuel', 'lpg', 'cng', 'gas cylinder',
          'refrigerant', 'r134', 'shock absorber gas', 'nitrogen',
        ],
      },
      COURIER: {
        maxKgPerPiece: 30,
        forbidHsPrefixes: ['8507'],
        forbidKeywords: ['battery', 'batteries', 'accumulator', 'lithium', 'aerosol', 'airbag'],
      },
      // Road is the fallback: heavy, bulky and the dangerous goods air will not
      // take. Nothing is barred here.
      ROAD: { maxKgPerPiece: null, forbidHsPrefixes: [], forbidKeywords: [] },
    },
  },

  /* ---- Token advance (§5.3) ----
   * Cash on delivery is the largest financial exposure in the model: Vrijji has
   * paid for the part, the domestic freight, the international freight and the
   * duty before the customer has paid anything. A refused parcel is a total
   * loss on a part sitting on the wrong side of a border.
   *
   * A token advance is the standard mitigation. Off by default because it is a
   * commercial decision (§16 Q9), but wired so it is a settings change.
   */
  advance: {
    enabled: false,
    percent: 0.25,
    // Below this the advance is more friction than it is worth.
    minOrderNpr: 3000,
    // Above this, require the order in full — the exposure is too large for a
    // token to cover.
    fullPrepayAboveNpr: 25000,
    roundTo: 50,
  },

  /* Serviceability surcharge is added by the order route, which knows the
   * delivery district; the engine only needs to know it is a line. */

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

/**
 * A part is sellable only if it carries a positive rupee price.
 *
 * The supplier catalogue returns `mrp: null` for parts with no published price,
 * and an unpriced part used to fall through the engine as zero — an order of
 * them totalled NPR 0, which is a free order rather than a blocked one. Money
 * must fail closed.
 */
function hasPrice(part) {
  const v = Number(part?.priceInr);
  return Number.isFinite(v) && v > 0;
}

class UnpricedPartError extends Error {
  constructor(parts) {
    super('Some items have no price and cannot be ordered');
    this.name = 'UnpricedPartError';
    this.parts = parts;
    this.statusCode = 409;
  }
}

/**
 * Why a mode cannot carry a cart, or null when it can.
 * Returns the first blocking reason — one clear sentence beats a list.
 */
function carriageBlock(lines, mode) {
  const c = settings.carriage;
  if (!c?.enabled) return null;
  const rules = c.modes?.[mode];
  if (!rules) return null;

  for (const l of lines) {
    const part = l.part || {};
    const hay = `${part.name || ''} ${part.className || ''} ${part.categoryName || ''}`.toLowerCase();
    const hs = String(part.hsCategory || '').replace(/\D/g, '');

    const hsHit = (rules.forbidHsPrefixes || []).find((prefix) => hs.startsWith(prefix));
    if (hsHit) {
      return { code: 'RESTRICTED', part: part.name || 'An item', reason: 'restricted' };
    }

    const wordHit = (rules.forbidKeywords || []).find((w) => hay.includes(w));
    if (wordHit) {
      return { code: 'RESTRICTED', part: part.name || 'An item', reason: 'restricted', match: wordHit };
    }

    // Piece weight, not order weight — a courier caps each parcel.
    const perPiece = Number(part.weightKg) || 0;
    if (rules.maxKgPerPiece && perPiece > rules.maxKgPerPiece) {
      return {
        code: 'TOO_HEAVY',
        part: part.name || 'An item',
        reason: 'too heavy',
        limitKg: rules.maxKgPerPiece,
        weightKg: perPiece,
      };
    }
  }
  return null;
}

/** Every mode with whether it can carry this cart. */
function carriageOptions(lines) {
  return ['AIR', 'COURIER', 'ROAD'].map((mode) => {
    const block = carriageBlock(lines, mode);
    return { mode, allowed: !block, block };
  });
}

class ModeNotAllowedError extends Error {
  constructor(mode, block) {
    super(`This order cannot travel by ${mode.toLowerCase()}`);
    this.name = 'ModeNotAllowedError';
    this.mode = mode;
    this.block = block;
    this.statusCode = 409;
  }
}

/**
 * What the customer must pay up front, if anything.
 * `required` distinguishes "we ask for a deposit" from "pay it all now".
 */
function advanceFor(total) {
  const a = settings.advance;
  if (!a?.enabled || total < a.minOrderNpr) {
    return { required: false, amountNpr: 0, codNpr: total, reason: null, full: false };
  }

  // Above the ceiling a token does not cover the exposure, so take it all.
  if (a.fullPrepayAboveNpr && total > a.fullPrepayAboveNpr) {
    return { required: true, full: true, amountNpr: total, codNpr: 0, reason: 'high_value' };
  }

  const step = a.roundTo || 1;
  const amountNpr = Math.min(total, Math.ceil((total * a.percent) / step) * step);
  return { required: true, full: false, amountNpr, codNpr: total - amountNpr, reason: 'token' };
}

/**
 * The four government rates for one part, as fractions.
 *
 * Order of precedence: an explicit byHs override the business has set, then the
 * FY 2083/84 tariff, then the flat default. Anything without an HS code falls
 * through to the default rather than being charged nothing — a part we cannot
 * classify is not a part that clears customs free.
 */
function govRatesFor(part) {
  const s = settings;
  const hs = part?.hsCategory || null;
  const t = s.duty.useTariff ? lookupTariff(hs) : null;

  const override = hs != null ? s.duty.byHs[hs] : undefined;

  return {
    // byHs values are fractions (0.15); tariff values are percentages (15).
    duty: override !== undefined ? override
      : t ? t.customs / 100
      : s.duty.defaultRate,
    excise: s.excise.useTariff && t ? t.excise / 100 : s.excise.defaultRate,
    green: s.greenTax.useTariff && t ? t.green / 100 : s.greenTax.defaultRate,
    vat: s.vat.useTariff && t ? t.vat / 100 : s.vat.rate,
    matched: t ? t.matched : null,
    level: t ? t.level : null,
  };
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

  // Refuse loudly rather than quietly quoting zero.
  const unpriced = lines.filter((l) => !hasPrice(l.part));
  if (unpriced.length) {
    throw new UnpricedPartError(
      unpriced.map((l) => ({
        slug: l.part?.slug || null,
        name: l.part?.name || 'Unknown part',
        reason: 'no_price',
      }))
    );
  }

  /* ---- Tariff resolution ----
   * Computed once, up front: the guard below and the `tariff` block in the
   * response both read it. `overridden` mirrors govRatesFor's lookup exactly —
   * raw hsCategory key, not normalised digits — so the escape hatch behaves the
   * same in both places.
   */
  const tariffStatus = lines.map((l) => {
    const part = l.part || {};
    const hs = part.hsCategory || null;
    return {
      slug: part.slug || null,
      name: part.name || 'Unknown part',
      hsCategory: part.hsCategory ?? null,
      matched: s.duty.useTariff ? lookupTariff(hs) : null,
      overridden: hs != null && s.duty.byHs[hs] !== undefined,
    };
  });

  // A rate we cannot look up is not a rate we may invent. Every failing line is
  // collected first, so the customer sees all the problem parts at once.
  if (s.duty.enabled && s.duty.useTariff && s.duty.requireTariff) {
    const untariffed = tariffStatus.filter((t) => !t.matched && !t.overridden);
    if (untariffed.length) {
      throw new UnpricedPartError(
        untariffed.map((t) => ({
          slug: t.slug,
          name: t.name,
          hsCategory: t.hsCategory,
          reason: 'tariff_unknown',
        }))
      );
    }
  }

  const goodsInr = lines.reduce((sum, l) => sum + Number(l.part.priceInr) * l.qty, 0);
  const goodsNpr = goodsInr * s.fxInrToNpr;

  let freightNpr = 0;
  if (s.freight.enabled) {
    const kg = lines.reduce((sum, l) => sum + chargeableWeight(l.part, l.qty, mode), 0);
    const m = s.freight.modes[mode];
    freightNpr = Math.max(kg * m.ratePerKg, m.minCharge);
  }

  const insuranceNpr = s.insurance.enabled ? goodsNpr * s.insurance.rate : 0;
  const cifNpr = goodsNpr + freightNpr + insuranceNpr;

  /* ---- Government charges, per line ----
   *
   * The Nepali cascade has four stages, not two, and they compound in order:
   *
   *   customs  on CIF
   *   excise   on (goods + customs)
   *   VAT      on (goods + customs + excise)
   *   green    on CIF                      — new in FY 2083/84
   *
   * Assessed per line because a mixed cart carries mixed HS codes: brake pads
   * at 20% customs next to a battery at 15% customs plus 15% excise plus 15%
   * green tax is 35.6% against 64.4%, and averaging them is simply wrong.
   *
   * A note on the bases. Riddi's production function computes excise and VAT on
   * cost rather than CIF, and his handover flags this as a known deviation from
   * Nepal customs practice which slightly under-collects on high-freight items.
   * This implementation uses the CIF-inclusive bases the practice describes.
   * The two differ, so the settings carry `exciseOnCif` and `vatOnCif` to match
   * his behaviour exactly once he decides which is right — see §16.
   */
  const totalGoods = goodsNpr || 1;
  let dutyNpr = 0;
  let exciseNpr = 0;
  let greenNpr = 0;
  let vatNpr = 0;

  for (const l of lines) {
    const lineGoods = Number(l.part.priceInr) * l.qty * s.fxInrToNpr;
    const share = lineGoods / totalGoods;
    // This line's slice of the shipment-level charges.
    const lineCif = lineGoods + (freightNpr + insuranceNpr) * share;
    const r = govRatesFor(l.part);

    const customs = s.duty.enabled ? lineCif * r.duty : 0;

    const exciseBase = s.excise.onCif ? lineCif + customs : lineGoods + customs;
    const excise = s.excise.enabled ? exciseBase * r.excise : 0;

    const vatBase = s.vat.onCif
      ? lineCif + customs + excise
      : lineGoods + customs + excise;
    const vat = s.vat.enabled ? vatBase * r.vat : 0;

    // Green tax rides on CIF, like customs.
    const green = s.greenTax.enabled ? lineCif * r.green : 0;

    dutyNpr += customs;
    exciseNpr += excise;
    vatNpr += vat;
    greenNpr += green;
  }

  let marginNpr = 0;
  if (s.margin.enabled) {
    marginNpr = lines.reduce((sum, l) => {
      const lineGoods = l.part.priceInr * l.qty * s.fxInrToNpr;
      const rate = s.margin.byCategory[l.part.category] ?? s.margin.defaultRate;
      return sum + lineGoods * rate;
    }, 0);
  }

  const raw = cifNpr + dutyNpr + exciseNpr + greenNpr + vatNpr + marginNpr;

  /* Rounding up to the nearest 10 keeps prices tidy at the scale this business
   * actually works at — a 3,968 quote becomes 3,970 and nobody notices. On a
   * very cheap line it is absurd: a Rs 3.20 order became Rs 10, so 68% of what
   * the customer paid was rounding.
   *
   * The step therefore only applies once it is a minor share of the total.
   * Below that, round to the rupee. */
  const step = raw >= s.rounding * 10 ? s.rounding : 1;
  const total = Math.ceil(raw / step) * step;

  // Rounding is shown, not hidden. Without this row the itemised lines do not
  // add up to the figure the customer pays, and §6.3 makes transparency the
  // whole point of the breakdown panel.
  //
  // Derived from the *displayed* values, not from `raw`. Each row is rounded to
  // two decimals for display, and those roundings accumulate — computing this
  // from raw left the visible rows a paisa short of the total.
  const shownRows = [
    round(goodsNpr),
    s.freight.enabled ? round(freightNpr) : 0,
    s.insurance.enabled ? round(insuranceNpr) : 0,
    s.duty.enabled ? round(dutyNpr) : 0,
    s.excise.enabled ? round(exciseNpr) : 0,
    s.greenTax.enabled ? round(greenNpr) : 0,
    s.vat.enabled ? round(vatNpr) : 0,
    s.margin.enabled ? round(marginNpr) : 0,
  ];
  const roundingNpr = round(total - shownRows.reduce((a, b) => a + b, 0));

  /* ---- Per-line allocation ----
   * The cart used to show `unitPrice x qty`, which double-counted anything
   * charged once per shipment. With a NPR 400 freight minimum, a two-item cart
   * showed NPR 800 of freight in the lines and NPR 400 in the total — a 390
   * rupee gap on a single part. Order-level charges are apportioned by goods
   * value here so the lines always sum to exactly `total`.
   */
  const allocations = lines.map((l) => {
    const lineGoods = Number(l.part.priceInr) * l.qty * s.fxInrToNpr;
    return { line: l, lineGoods, share: goodsNpr > 0 ? lineGoods / goodsNpr : 1 / lines.length };
  });

  let allocated = 0;
  const pricedLines = allocations.map(({ line, share }, i) => {
    const isLast = i === allocations.length - 1;
    // The last line absorbs the rounding remainder, so the sum is exact.
    const lineNpr = isLast ? total - allocated : Math.round(total * share);
    allocated += lineNpr;
    return {
      slug: line.part.slug || null,
      name: line.part.name || null,
      qty: line.qty,
      unitPriceInr: Number(line.part.priceInr),
      lineNpr,
      unitNpr: Math.round(lineNpr / line.qty),
    };
  });

  return {
    fxRate: s.fxInrToNpr,
    mode,
    goodsInr,
    breakdown: [
      { key: 'goods', label: 'Parts', npr: round(goodsNpr), always: true },
      { key: 'freight', label: 'Shipping to Nepal', npr: round(freightNpr), enabled: s.freight.enabled },
      { key: 'insurance', label: 'Insurance', npr: round(insuranceNpr), enabled: s.insurance.enabled },
      { key: 'duty', label: 'Customs duty', npr: round(dutyNpr), enabled: s.duty.enabled },
      { key: 'excise', label: 'Excise duty', npr: round(exciseNpr), enabled: s.excise.enabled },
      { key: 'greenTax', label: 'Green tax', npr: round(greenNpr), enabled: s.greenTax.enabled },
      { key: 'vat', label: 'VAT', npr: round(vatNpr), enabled: s.vat.enabled },
      { key: 'margin', label: 'Service fee', npr: round(marginNpr), enabled: s.margin.enabled },
      // Only shown when it is not zero — a "Rounding NPR 0" row is noise.
      ...(roundingNpr !== 0
        ? [{ key: 'rounding', label: 'Rounding', npr: roundingNpr, always: true }]
        : []),
    ],
    lines: pricedLines,
    /* Whether the government rates above came from the FY 2083/84 schedule or
     * from `duty.defaultRate`. Reported even when `requireTariff` is off, so a
     * guessed rate is never invisible — an admin screen can answer "was this a
     * real rate?" from the response alone. Note that `useTariff: false` makes
     * every line unmatched, which is the honest answer: all four rates are
     * defaults in that configuration. */
    tariff: {
      allMatched: tariffStatus.every((t) => !!t.matched),
      unmatched: tariffStatus
        .filter((t) => !t.matched)
        .map((t) => ({ slug: t.slug, name: t.name, hsCategory: t.hsCategory })),
    },
    // So the checkout can disable a mode with a reason rather than letting the
    // customer pick one that will be refused at the border.
    carriage: carriageOptions(lines),
    advance: advanceFor(total),
    goodsNpr: round(goodsNpr),
    freightNpr: round(freightNpr),
    dutyNpr: round(dutyNpr),
    exciseNpr: round(exciseNpr),
    greenNpr: round(greenNpr),
    vatNpr: round(vatNpr),
    marginNpr: round(marginNpr),
    roundingNpr,
    total,
  };
}

/** Convenience for listing pages — price one unit. */
/**
 * Display price for one unit, or null when the part cannot be priced.
 * Callers render "price on request" rather than a number.
 */
function priceUnit(part) {
  if (!hasPrice(part)) return null;
  return priceOrder([{ part, qty: 1 }]).total;
}

const round = (n) => Math.round(n * 100) / 100;

module.exports = {
  priceOrder,
  priceUnit,
  hasPrice,
  carriageBlock,
  carriageOptions,
  advanceFor,
  ModeNotAllowedError,
  UnpricedPartError,
  getSettings,
  updateSettings,
  DEFAULTS,
};
