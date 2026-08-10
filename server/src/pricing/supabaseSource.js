/**
 * Calls Riddi's `compute_landed_cost` in the Supabase project
 * `spare_parts_db_production`.
 *
 * His handover's first rule is that pricing lives in one place and must not be
 * forked into app code. That is right — two implementations of a duty cascade
 * drift within weeks — so when credentials are present this becomes the source
 * of truth and the local engine steps back.
 *
 * Plain fetch rather than @supabase/supabase-js: one POST to a documented REST
 * endpoint does not justify a dependency, and the service-role key must never
 * reach a client bundle regardless.
 *
 * ---------------------------------------------------------------------------
 * ONE THING TO SETTLE BEFORE THIS GOES LIVE
 *
 * `compute_landed_cost` returns a finished MRP that already contains freight
 * (4/9/10/12% of cost by category) and margin. Vrijji's own model charges
 * freight per kilogram by shipping mode, because §7 makes the customer's choice
 * of air, courier or road a headline feature and a 6kg alternator does not cost
 * the same to fly as a 0.4kg filter of equal value.
 *
 * Applying both would charge freight twice. So `includesFreight` defaults to
 * true and the local freight stage is suppressed while this source is active.
 * If Riddi agrees per-kg freight is right for the Nepal legs, set
 * SUPABASE_MRP_INCLUDES_FREIGHT=false and the engine adds its own instead.
 * ---------------------------------------------------------------------------
 */

const URL_BASE = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const TIMEOUT_MS = Number(process.env.SUPABASE_TIMEOUT_MS) || 6000;

// Their MRP already contains freight unless told otherwise.
const INCLUDES_FREIGHT = process.env.SUPABASE_MRP_INCLUDES_FREIGHT !== 'false';

const configured = Boolean(URL_BASE && KEY);

/** Small in-process cache: the same part gets priced on every page render. */
const cache = new Map();
const TTL_MS = Number(process.env.SUPABASE_PRICE_TTL_MS) || 15 * 60 * 1000;

async function rpc(fn, body) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${URL_BASE}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: KEY,
        Authorization: `Bearer ${KEY}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const text = await res.text();
    let data = null;
    try { data = JSON.parse(text); } catch { /* non-JSON error page */ }
    if (!res.ok) {
      const err = new Error(`supabase ${fn} ${res.status}: ${data?.message || text.slice(0, 160)}`);
      err.status = res.status;
      throw err;
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

const supabasePricing = {
  configured,
  includesFreight: INCLUDES_FREIGHT,

  /**
   * Landed NPR for one part.
   * Returns null on any failure so the caller falls back to the local engine
   * rather than showing nothing — a pricing outage must not empty the shop.
   */
  async priceOne({ priceInr, brand, hsCategory, productCode = null, category = null }) {
    if (!configured) return null;
    if (!(Number(priceInr) > 0)) return null;

    const key = [priceInr, brand, hsCategory, productCode, category].join('|');
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < TTL_MS) return hit.value;

    try {
      const rows = await rpc('compute_landed_cost', {
        p_vendor_cost: Number(priceInr),
        p_brand: brand || null,
        p_hsn_code: hsDigits(hsCategory),
        p_product_code: productCode,
        p_category: category,
      });
      const r = Array.isArray(rows) ? rows[0] : rows;
      if (!r || r.proposed_mrp_npr == null) return null;

      const value = {
        npr: Math.round(Number(r.proposed_mrp_npr)),
        landedInr: Number(r.landed_cost_inr),
        dutyPct: Number(r.effective_duty_pct),
        marginPct: Number(r.margin_pct),
        costSource: r.cost_source,
        freightPct: Number(r.freight_pct),
        includesFreight: INCLUDES_FREIGHT,
      };
      cache.set(key, { at: Date.now(), value });
      return value;
    } catch (e) {
      // Logged once, not per part, so a broken key does not flood the console.
      warnOnce(e.message);
      return null;
    }
  },

  /** Batch form, once `compute_landed_cost_bulk` is deployed (handover item 2). */
  async priceMany(items) {
    if (!configured || !items?.length) return new Map();
    try {
      const rows = await rpc('compute_landed_cost_bulk', {
        p_items: items.map((i) => ({
          key: i.key,
          cost: Number(i.priceInr),
          brand: i.brand || null,
          hsn: hsDigits(i.hsCategory),
          product_code: i.productCode || null,
          category: i.category || null,
        })),
      });
      return new Map(
        (rows || []).map((r) => [
          r.item_key,
          r.proposed_mrp_npr != null
            ? { npr: Math.round(Number(r.proposed_mrp_npr)), error: r.error_msg || null }
            : { npr: null, error: r.error_msg || 'no price' },
        ])
      );
    } catch (e) {
      warnOnce(e.message);
      return new Map();
    }
  },

  async health() {
    if (!configured) return { configured: false };
    try {
      // A part we know the tariff for, so a sane answer is recognisable.
      const r = await this.priceOne({ priceInr: 1000, brand: 'Bosch', hsCategory: '870830' });
      return { configured: true, ok: Boolean(r), sample: r };
    } catch (e) {
      return { configured: true, ok: false, error: e.message };
    }
  },
};

const seen = new Set();
function warnOnce(msg) {
  if (seen.has(msg)) return;
  seen.add(msg);
  console.warn('supabase pricing unavailable, using local engine —', msg);
}

function hsDigits(hs) {
  return String(hs || '').replace(/\D/g, '') || null;
}

module.exports = { supabasePricing };
