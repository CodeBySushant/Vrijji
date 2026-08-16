// Landed cost engine — the single source of truth for every price on the site.
// Runs server-side only. Never duplicate this logic on the client.
//
// STATUS: freight, duty, VAT and margin are switched OFF for the MVP.
// Price shown = boodmo price x 1.60 (the NPR/INR peg).
// Each stage below is already wired; turning it on is a settings change,
// not a code change. See brief section 6 for the full specification.

const { lookupTariff, hsDigits } = require('./data/nepalTariff');
const { estimateWeightKg } = require('./data/partWeights');

const DEFAULTS = {
  fxInrToNpr: 1.6,

  /* ---- Indian GST ----
   * Boodmo's mrp includes Indian GST — uniformly 18% on auto components since
   * 22 Sep 2025, 5% on tractor parts. Carrying it into the Nepali customs base
   * means paying Nepali duty, excise and VAT on top of an Indian tax we do not
   * ultimately bear, and the compounding is not small.
   *
   * `allowed` is the set of real GST slabs; anything else is a data error, not a
   * rate. `fallbackPct: null` means a part with no usable rate cannot be priced
   * rather than being treated as GST-free.
   */
  indianGst: { enabled: false, allowed: [5, 12, 18, 28], fallbackPct: null },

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

  /* `base` is 'landed' or 'goods'. Landed is margin on all direct cost — the
   * part, its freight, its duty, its excise, its green tax. Goods-only was the
   * old behaviour and earns almost nothing on a freight-heavy order: on an air
   * shipment it returns NPR 16 on a NPR 1,870 sale, which is 0.9%. */
  margin: { enabled: false, base: 'landed', defaultRate: 0, byCategory: {} },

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

    /* A part we cannot classify cannot be cleared for a restricted mode. With
     * no usable HS code we cannot assert the part is NOT dangerous goods, and
     * the consequence of guessing wrong on a passenger aircraft is not a
     * pricing error. boodmo declares `hsn` nullable, so this is an expected
     * case rather than an edge one.
     *
     * This matters because the keyword list is the only check a part without an
     * HS code ever gets — narrowing those keywords is safe for classified parts
     * and strictly weakening for unclassified ones. Blocking them here is what
     * makes the narrowing below defensible.
     *
     * Applies to any mode carrying HS restrictions. ROAD has none, so road
     * remains the fallback that always works. */
    requireHsForRestrictedModes: true,

    modes: {
      AIR: {
        maxKgPerPiece: 32,
        /* 8507 accumulators, 3603 igniters, 8104/2805 reactive metals.
         *
         * Chapters 27 (mineral oils and fuels), 34 (lubricating preparations,
         * greases) and 38 (brake fluid, antifreeze, coolant, additives) are the
         * flammable and chemical liquids. They come from the predecessor
         * project's hsn_freight_map, where all three are HAZ with
         * requires_special_carrier = true. Before this, four litres of engine
         * oil went by passenger air while a dry paper fuel filter did not. */
        forbidHsPrefixes: ['8507', '3603', '2805', '27', '34', '38'],
        /* Keywords are the backstop for a part whose HS is present but wrong,
         * not the primary check — HS is. Specific phrases only: bare 'fuel' and
         * 'diesel' caught fuel filters, fuel pumps and diesel injectors, all of
         * them dry, and bare 'paint' catches paint protection film. The liquids
         * those words were reaching for are caught by chapters 27 and 38 above. */
        forbidKeywords: [
          'battery', 'batteries', 'lithium',
          'airbag', 'air bag', 'inflator', 'seat belt pretensioner', 'pretensioner',
          'fire extinguisher', 'aerosol',
          'spray paint', 'paint thinner', 'touch-up paint', 'touch up paint',
          'lacquer thinner', 'solvent cleaner', 'brake cleaner',
          'diesel fuel', 'petrol canister', 'fuel additive',
          'lpg', 'cng', 'gas cylinder',
          'refrigerant', 'r134', 'shock absorber gas', 'nitrogen',
        ],
      },
      COURIER: {
        maxKgPerPiece: 30,
        forbidHsPrefixes: ['8507', '27', '34', '38'],
        forbidKeywords: [
          'battery', 'batteries', 'lithium', 'aerosol', 'airbag',
          'spray paint', 'paint thinner', 'brake cleaner', 'diesel fuel',
        ],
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

/** A settings block, as opposed to a rate table, an array or a scalar. */
function isBlock(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

/**
 * Merge a patch into the live settings, one level deep.
 *
 * A plain spread replaced whole blocks, so `updateSettings({duty:{enabled:true}})`
 * left `duty.byHs` undefined and govRatesFor threw `Cannot read properties of
 * undefined` on the next quote — every price on the site a 500, from a patch
 * that looks entirely reasonable. It also meant settingsStore.load() applying a
 * saved `duty` row from before `requireTariff` existed would drop that key back
 * to undefined, silently disabling the guard in production.
 *
 * Deliberately ONE level. Arrays and nested rate tables still replace wholesale:
 * deep-merging `freight.modes` would make removing a mode impossible, and
 * merging `duty.byHs` would make removing an override impossible.
 */
function updateSettings(patch) {
  const next = { ...settings };
  for (const [key, value] of Object.entries(patch || {})) {
    next[key] = isBlock(settings[key]) && isBlock(value)
      ? { ...settings[key], ...value }
      : value;
  }
  settings = next;
  return settings;
}

/**
 * Replace the settings outright, ignoring what is there.
 * `reset()` needs this: with a merging update, a stale key inside a block would
 * survive the reset that is supposed to remove it.
 */
function replaceSettings(next) {
  settings = structuredClone(next);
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

/**
 * The Indian GST rate baked into this part's boodmo price, as a percentage.
 *
 * Returns 0 when the stage is off, a number when the rate is known, and `null`
 * when it is not — `null` means "cannot be priced", and the caller must refuse
 * rather than guess.
 */
function gstRateFor(part) {
  const g = settings.indianGst;
  if (!g?.enabled) return 0;

  const declared = Number(part?.gst);
  if (Number.isFinite(declared) && g.allowed.includes(declared)) return declared;

  /* The null check MUST come before the cast. Number(null) is 0 — finite,
   * non-negative, and completely wrong: it would make an unknown rate price as
   * though the part were GST-free, which is the exact failure this function
   * exists to prevent, and nothing in the output would look off. */
  if (g.fallbackPct === null || g.fallbackPct === undefined) return null;

  const fallback = Number(g.fallbackPct);
  return Number.isFinite(fallback) && fallback >= 0 ? fallback : null;
}

/** Unit price with the Indian GST removed, in INR. */
function netUnitInr(part) {
  const price = Number(part?.priceInr);
  const rate = gstRateFor(part);
  // 0 = stage off. null cannot reach here: priceOrder refuses those up front.
  if (!rate) return price;
  return price / (1 + rate / 100);
}

/**
 * Weight of one unit in kg, estimated when the supplier gives none.
 *
 * boodmo's API returns no weight at all, and `(part.weightKg || 0)` used to make
 * that mean zero kilograms — free shipping on a part nobody weighed, rather than
 * an error. The estimate is coarse but it is never zero.
 */
function unitWeightKg(part) {
  const declared = Number(part?.weightKg);
  if (Number.isFinite(declared) && declared > 0) return declared;
  return estimateWeightKg({
    className: part?.className,
    groupName: part?.groupName,
    name: part?.name,
  });
}

/**
 * The only modes that exist. Single source of truth — routes, the admin panel
 * and the engine all read this, so the list cannot drift between them.
 *
 * Both routes used to take `mode` straight from req.body, and the only
 * allowlist lived in the admin panel, which protects nothing public. An
 * unrecognised string sailed through carriageBlock (`modes[mode]` undefined ->
 * `return null` -> allowed) and a battery could be ordered by "SEA".
 */
const CARRIAGE_MODES = Object.freeze(['AIR', 'COURIER', 'ROAD']);

/**
 * The caller named a mode that does not exist. A 400: their request is wrong,
 * not our server.
 */
class InvalidModeError extends Error {
  constructor(mode) {
    super(`Unknown delivery mode ${JSON.stringify(mode)}`);
    this.name = 'InvalidModeError';
    this.mode = mode;
    this.allowed = [...CARRIAGE_MODES];
    this.statusCode = 400;
  }
}

/**
 * Fail closed on an unrecognised mode.
 *
 * Enforced in the engine rather than only in the two routes we know about: the
 * next caller would otherwise be unprotected, which is the same reasoning that
 * put the tariff guard here instead of in the checkout handler. An unknown mode
 * is the case where we know least about what the shipment is doing, so it can
 * never resolve to "allowed".
 */
function assertMode(mode) {
  if (!CARRIAGE_MODES.includes(mode)) throw new InvalidModeError(mode);
  return mode;
}

const MARGIN_BASES = ['landed', 'goods'];

/**
 * A deployment is misconfigured in a way that would silently change money.
 * Not a 409 like the guards below — nobody's cart is wrong, the settings are.
 */
class PricingConfigError extends Error {
  constructor(message) {
    super(message);
    this.name = 'PricingConfigError';
    this.statusCode = 500;
  }
}

/**
 * Which cost the margin is taken on, validated rather than assumed.
 *
 * `base === 'goods' ? goods : landed` would make every unrecognised value —
 * including `undefined` — silently mean 'landed'. `undefined` is exactly what a
 * settings row saved before `base` existed produces, so a live deployment could
 * change its margin base with nobody choosing it. Two accepted values; anything
 * else is a configuration error, not a quiet third behaviour.
 */
function marginBaseName() {
  const b = settings.margin?.base;
  if (MARGIN_BASES.includes(b)) return b;
  throw new PricingConfigError(
    `margin.base must be one of ${MARGIN_BASES.map((x) => `'${x}'`).join(' or ')}, got `
    + `${JSON.stringify(b)}. A settings row saved before 'base' existed will produce`
    + ' undefined here; set it explicitly rather than letting it default.'
  );
}

class UnpricedPartError extends Error {
  constructor(parts) {
    super('Some items have no price and cannot be ordered');
    this.name = 'UnpricedPartError';
    this.parts = parts;
    this.statusCode = 409;
  }
}

/* Six digits is the level both the FY 2083/84 schedule and boodmo work at, and
 * lookupTariff's own minimum. The longest forbidden prefix is four digits, so
 * six leaves margin: a two-digit code would name the chapter but could not tell
 * 8507 batteries from the rest of chapter 85. */
const HS_MIN_DIGITS = 6;

/** Enough of an HS code to evaluate the carriage rules against it. */
function isUsableHs(hs) {
  return hsDigits(hs).length >= HS_MIN_DIGITS;
}

/**
 * Why a mode cannot carry a cart, or null when it can.
 * Returns the first blocking reason — one clear sentence beats a list.
 */
function carriageBlock(lines, mode) {
  // Before anything else, including the enabled check: an unknown mode must
  // never reach the "allowed" return below.
  assertMode(mode);

  const c = settings.carriage;
  if (!c?.enabled) return null;

  const rules = c.modes?.[mode];
  // A real mode with no rules table is a broken settings shape, not a free pass.
  if (!rules) {
    throw new PricingConfigError(`carriage.modes.${mode} is missing; refusing to assume it is unrestricted`);
  }

  const restricted = (rules.forbidHsPrefixes || []).length > 0;

  for (const l of lines) {
    const part = l.part || {};
    const hay = `${part.name || ''} ${part.className || ''} ${part.categoryName || ''}`.toLowerCase();
    const hs = hsDigits(part.hsCategory);

    // Cannot classify it, cannot clear it. See carriage.requireHsForRestrictedModes.
    if (c.requireHsForRestrictedModes && restricted && !isUsableHs(hs)) {
      return { code: 'HS_UNKNOWN', part: part.name || 'An item', reason: 'unclassified' };
    }

    const hsHit = (rules.forbidHsPrefixes || []).find((prefix) => hs.startsWith(prefix));
    if (hsHit) {
      return { code: 'RESTRICTED', part: part.name || 'An item', reason: 'restricted', match: hsHit };
    }

    const wordHit = (rules.forbidKeywords || []).find((w) => hay.includes(w));
    if (wordHit) {
      return { code: 'RESTRICTED', part: part.name || 'An item', reason: 'restricted', match: wordHit };
    }

    /* Piece weight, not order weight — a courier caps each parcel.
     *
     * unitWeightKg may return an ESTIMATE: boodmo publishes no weights, and the
     * part carries `weightIsEstimated` when it was guessed. That estimate is
     * weaker evidence here than it is in pricing. Getting it wrong on a price
     * costs margin; getting it wrong here means a parcel refused at the airport
     * with the goods already across a border. An estimate sitting just under a
     * 30 or 32 kg cap deserves to be surfaced for a hub weigh-in rather than
     * silently passed — see the follow-up noted in the commit message. */
    const perPiece = unitWeightKg(part);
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
  return CARRIAGE_MODES.map((mode) => {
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
 * The business's explicit customs override for an HS code, or undefined.
 *
 * Both sides are normalised to digits. The old lookup indexed `byHs` with the
 * raw hsCategory string while lookupTariff stripped punctuation first, so an
 * override keyed "87083000" never fired for a part stored as "8708.30" — an
 * escape hatch that is easy to configure and have silently do nothing.
 *
 * The key must be a prefix of the part's code, longest key winning — the same
 * rule lookupTariff and the old hsn_freight_map use. Not the reverse: a part
 * recorded to six digits cannot be shown to be any particular eight-digit line
 * under that family, since 870830 contains 87083010, 87083020 and others, and
 * if two eight-digit overrides shared a family the match would be arbitrary. An
 * override that needs to reach a six-digit part should be keyed at six digits,
 * as a deliberate configuration choice rather than an inferred one.
 */
function byHsOverride(hs) {
  const d = hsDigits(hs);
  if (!d) return undefined;

  const table = settings.duty.byHs || {};
  if (table[d] !== undefined) return table[d];   // already normalised

  let best;
  let bestLen = -1;
  for (const [key, value] of Object.entries(table)) {
    const k = hsDigits(key);
    if (!k) continue;
    if (d.startsWith(k) && k.length > bestLen) {
      best = value;
      bestLen = k.length;
    }
  }
  return best;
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

  const override = byHsOverride(hs);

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
  const actual = unitWeightKg(part) * qty;
  let volumetric = 0;
  if (part.dims) {
    // `??` not `||`: a mode deliberately configured with divisor 0 must not be
    // silently rewritten to 5000.
    const d = f.modes[mode]?.volumetricDivisor ?? 5000;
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

  // Before any money is computed. A quote for a mode that does not exist is a
  // bad request, and pricing one would legitimise it.
  assertMode(mode);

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

  /* An unknown GST rate is not a zero GST rate. Same shape as the tariff guard
   * below: every failing line collected before throwing, so the customer sees
   * all the problem parts at once rather than one per attempt. */
  if (s.indianGst.enabled) {
    const unknownGst = lines.filter((l) => gstRateFor(l.part) === null);
    if (unknownGst.length) {
      throw new UnpricedPartError(
        unknownGst.map((l) => ({
          slug: l.part?.slug || null,
          name: l.part?.name || 'Unknown part',
          gst: l.part?.gst ?? null,
          reason: 'gst_unknown',
        }))
      );
    }
  }

  /* ---- Tariff resolution ----
   * Computed once, up front: the guard below and the `tariff` block in the
   * response both read it. `overridden` goes through byHsOverride, the same
   * normalised lookup govRatesFor uses, so a code the override will actually
   * price is a code the guard will actually let through.
   */
  const tariffStatus = lines.map((l) => {
    const part = l.part || {};
    const hs = part.hsCategory || null;
    return {
      slug: part.slug || null,
      name: part.name || 'Unknown part',
      hsCategory: part.hsCategory ?? null,
      matched: s.duty.useTariff ? lookupTariff(hs) : null,
      overridden: byHsOverride(hs) !== undefined,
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

  // netUnitInr call site 1 of 3 — the shipment total.
  const goodsInr = lines.reduce((sum, l) => sum + netUnitInr(l.part) * l.qty, 0);
  const goodsNpr = goodsInr * s.fxInrToNpr;

  let freightNpr = 0;
  if (s.freight.enabled) {
    const m = s.freight.modes[mode];
    // The mode is valid, so a missing rate table is a broken settings shape.
    // Reading .ratePerKg off undefined would 500 with a TypeError instead.
    if (!m) {
      throw new PricingConfigError(`freight.modes.${mode} is missing; cannot price this shipment`);
    }
    const kg = lines.reduce((sum, l) => sum + chargeableWeight(l.part, l.qty, mode), 0);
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
  /* Validated once, before the loop, and only when it can move money: an
   * invalid base on a disabled margin stage is inert and must not take the
   * site down. */
  const marginBase = s.margin.enabled ? marginBaseName() : null;

  const totalGoods = goodsNpr || 1;
  let dutyNpr = 0;
  let exciseNpr = 0;
  let greenNpr = 0;
  let vatNpr = 0;
  let marginNpr = 0;

  for (const l of lines) {
    // netUnitInr call site 2 of 3 — this line's slice of the government charges.
    const lineGoods = netUnitInr(l.part) * l.qty * s.fxInrToNpr;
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

    /* ---- Margin ----
     * Computed here, in the same pass, because the landed base only exists in
     * this loop: it is this line's share of freight and insurance plus its own
     * duty, excise and green tax, and those differ per HS code. A separate
     * reduce over `lines` could only ever see goods value.
     */
    const lineLanded = lineCif + customs + excise + green;
    const marginRate = s.margin.byCategory[l.part.category] ?? s.margin.defaultRate;
    const margin = s.margin.enabled
      ? (marginBase === 'goods' ? lineGoods : lineLanded) * marginRate
      : 0;

    dutyNpr += customs;
    exciseNpr += excise;
    vatNpr += vat;
    greenNpr += green;
    marginNpr += margin;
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
    /* netUnitInr call site 3 of 3. This is the one that gets missed, and missing
     * it skews a mixed cart: a 5% tractor part beside an 18% one would be
     * apportioned on gross shares while the total was computed on net ones. */
    const lineGoods = netUnitInr(l.part) * l.qty * s.fxInrToNpr;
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
 *
 * `null` already meant "no price" here. It now covers the other ways a single
 * part can be unpriceable — an unresolvable HS code, an unknown GST rate — so
 * that one bad part degrades to "price on request" instead of taking out the
 * whole category page with a 500 the moment duty.enabled goes true.
 *
 * Only UnpricedPartError. Not a bare catch: a typo, a null deref or a bad
 * settings shape must still propagate, because a crash we can see beats a
 * catalogue that silently prices nothing on every card. PricingConfigError in
 * particular is a misconfiguration, not a verdict about this part.
 */
function priceUnit(part) {
  if (!hasPrice(part)) return null;
  try {
    return priceOrder([{ part, qty: 1 }]).total;
  } catch (err) {
    if (err instanceof UnpricedPartError) return null;
    throw err;
  }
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
  PricingConfigError,
  InvalidModeError,
  CARRIAGE_MODES,
  getSettings,
  updateSettings,
  replaceSettings,
  DEFAULTS,
};
