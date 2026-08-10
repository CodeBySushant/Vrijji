const { CatalogProvider } = require('./provider');
const { BoodmoClient } = require('./boodmoClient');
const { estimateWeightKg } = require('../data/partWeights');

/**
 * boodmo -> Vrijji mapping.
 *
 * Their vehicle model is maker -> line -> model -> configuration. Ours is
 * brand -> model -> year -> variant. They are not the same four levels:
 * boodmo's "model" sits between line and configuration and mostly repeats the
 * line name, while year is a filter rather than a level. The mapping below
 * follows boodmo's own storefront flow (Choose car maker -> Choose Model Line
 * -> Choose Year -> Choose Modification):
 *
 *   Vrijji brand   -> boodmo maker
 *   Vrijji model   -> boodmo line
 *   Vrijji year    -> year filter
 *   Vrijji variant -> boodmo configuration   (what parts actually hang off)
 *
 * The rest of the app addresses parts by slug, so slugs embed the boodmo part
 * id (front-brake-pad-set-6064030) and are parsed back out on lookup. Every
 * existing URL, cart entry and order snapshot keeps working unchanged.
 */

const slugify = (s) =>
  String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);

const makeSlug = (part) => `${slugify(part.name)}-${part.id}`;
const idFromSlug = (slug) => {
  const m = String(slug || '').match(/-(\d+)$/);
  return m ? Number(m[1]) : null;
};

/**
 * boodmo gives 8-digit HSN ("84212300"); the duty table is keyed on the
 * 6-digit dotted form ("8421.23") that the Nepali tariff uses.
 */
function normaliseHs(hsn) {
  const digits = String(hsn || '').replace(/\D/g, '');
  if (digits.length < 6) return null;
  return digits.slice(0, 4) + '.' + digits.slice(4, 6);
}

/**
 * Media paths come back relative and the docs never say what to prefix them
 * with, which is why images were silently failing: a wrong host 404s, the card
 * falls back to its glyph, and it looks identical to having no image at all.
 *
 * The spec is inconsistent about it too — PartImageInfo shows
 * `/cache/catalog_part/...` while the smartsearch example shows
 * `/media/cache/catalog_image/...`. So a `/media` prefix is added when the path
 * looks like a cache path and the configured base does not already carry one.
 * Run find-media-base.mjs to settle it for certain.
 */
/**
 * boodmo serves two kinds of picture and the difference matters to a customer
 * checking they are buying the right thing:
 *
 *   /images/parts/...   a photo of this part
 *   /images/family/...  generic artwork for the part class, reused across every
 *                       member of it — which is why four accessory kits all
 *                       show the same grid of icons
 *
 * PartInfo also carries `ownPhoto`, but the listing endpoint does not, so the
 * path is the reliable signal in both places.
 */
function isGenericImage(path) {
  return /\/images\/family\//.test(String(path || ''));
}

function absoluteImage(path, mediaBase) {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  if (!mediaBase) return null;

  const base = mediaBase.replace(/\/$/, '');
  let p = path.startsWith('/') ? path : '/' + path;

  if (!/\/media$/.test(base) && /^\/(cache|images)\//.test(p) && process.env.BOODMO_MEDIA_PREFIX !== 'false') {
    p = '/media' + p;
  }
  return base + p;
}

class BoodmoProvider extends CatalogProvider {
  #client;
  #mediaBase;
  #makerIndex = null;

  constructor({ baseUrl, login, password, mediaBase, ttlMs }) {
    super();
    this.#client = new BoodmoClient({ baseUrl, login, password, ttlMs });
    this.#mediaBase = mediaBase || null;
  }

  /* ------------------------------------------------------------- vehicles */

  async #makers() {
    if (this.#makerIndex) return this.#makerIndex;
    this.#makerIndex = (await this.#client.get('/api/v1/vehicle-tree/maker')) || [];
    return this.#makerIndex;
  }

  async getBrands() {
    const rows = await this.#makers();
    // `featured` is boodmo's own popularity flag, so it drives the same grouped
    // dropdown the storefront already renders.
    return rows.map((m) => ({
      id: m.id,
      name: m.name,
      popular: Boolean(m.featured),
      yearStart: m.yearStart ?? null,
      yearEnd: m.yearEnd ?? null,
    }));
  }

  async #makerIdFor(brand) {
    if (!brand) return null;
    const rows = await this.#makers();
    const hit = rows.find((m) => m.name.toLowerCase() === String(brand).toLowerCase());
    return hit ? hit.id : null;
  }

  async getModels(brand) {
    const makerId = await this.#makerIdFor(brand);
    if (!makerId) return [];
    const rows = (await this.#client.get('/api/v1/vehicle-tree/line', { makerId })) || [];
    return rows.map((l) => ({
      id: l.id,
      name: l.name,
      yearStart: l.yearStart ?? null,
      yearEnd: l.yearEnd ?? null,
      image: absoluteImage(l.image, this.#mediaBase),
      years: yearRange(l.yearStart, l.yearEnd),
    }));
  }

  async #lineIdFor(brand, model) {
    const models = await this.getModels(brand);
    const hit = models.find((m) => m.name.toLowerCase() === String(model).toLowerCase());
    return hit ? hit.id : null;
  }

  async getVariants(brand, model, year) {
    const lineId = await this.#lineIdFor(brand, model);
    if (!lineId) return { years: [], variants: [], configurations: [] };

    const rows =
      (await this.#client.get('/api/v1/vehicle-tree/configuration', {
        lineId,
        year: year || null,
      })) || [];

    const years = [...new Set(rows.flatMap((c) => yearRange(c.yearStart, c.yearEnd)))]
      .sort((a, b) => b - a);

    const configurations = rows.map((c) => ({
      id: c.id,
      name: describeConfiguration(c),
      rawName: c.name,
      yearStart: c.yearStart ?? null,
      yearEnd: c.yearEnd ?? null,
      fuelType: c.fuelType ?? null,
      litres: c.litres ?? null,
      bodyType: c.bodyType ?? null,
    }));

    return {
      years,
      variants: configurations.map((c) => c.name),
      configurations,
    };
  }

  /* ----------------------------------------------------------- categories */

  async getCategories() {
    const rows = (await this.#client.get('/api/v1/category-tree')) || [];
    return rows.map((c) => ({
      id: String(c.id),
      boodmoId: c.id,
      name: c.name,
      image: absoluteImage(c.image, this.#mediaBase),
      children: (c.childs || []).map((k) => ({
        id: String(k.id),
        name: k.name,
        image: absoluteImage(k.image, this.#mediaBase),
      })),
      // A true count needs one call per category; the listing shows the real
      // total once a category is opened.
      count: null,
    }));
  }

  /* ---------------------------------------------------------------- parts */

  #mapListItem(p) {
    const className = p.class?.name || null;
    const groupName = p.class?.groupName || null;

    return {
      id: p.id,
      supplierId: String(p.id),
      slug: makeSlug(p),
      name: p.name,
      brand: p.brand?.name || 'Unbranded',
      brandId: p.brand?.id ?? null,
      origin: p.brand?.origin || null,
      category: String(p.categories?.[0]?.id ?? ''),
      categoryName: p.categories?.[0]?.name || className || 'Parts',
      className,

      // Section 17.3 is unresolved, so only the field boodmo itself marks
      // public is ever surfaced. The internal `number` is deliberately dropped.
      partNumber: p.numberPublic || null,

      // mrp is whole rupees and nullable. A part with no price cannot be sold.
      priceInr: p.mrp ?? null,

      hsCategory: normaliseHs(p.hsn),
      gst: p.gst ?? null,

      // The API returns no weight at all. Estimated, and flagged as estimated
      // so the UI and the hub weigh-in screen can tell the difference.
      weightKg: estimateWeightKg({ className, groupName, name: p.name }),
      weightIsEstimated: true,

      image: absoluteImage(p.imageWhiteLabel || p.image, this.#mediaBase),
      // Lets the card show class artwork as what it is rather than passing it
      // off as a product photo.
      imageIsGeneric: isGenericImage(p.imageWhiteLabel || p.image),
      description: p.descriptionPublic || null,

      // Stock and ETA live on offers, not on the part. Filled in on the detail
      // page; the listing shows nothing rather than inventing a number.
      stock: null,
      etaDays: null,

      fitsAll: false,
    };
  }

  async getParts({ category, brand, configurationId, year, sort, limit = 24, offset = 0 } = {}) {
    // "Requires the use of at least one filter" - without one the API 400s.
    const filter = {
      categoryId: category ? Number(category) : null,
      configurationId: configurationId ? Number(configurationId) : null,
      year: year ? Number(year) : null,
      brandIds: brand ? await this.#brandIdFor(brand) : null,
      addUniversalApplicability: configurationId ? true : null,
    };

    const hasFilter = Object.values(filter).some((v) => v !== null && v !== false);
    if (!hasFilter) return { total: 0, rows: [], needsFilter: true };

    const page = {
      number: Math.floor(offset / limit) + 1,
      limit,
      sort: { price_asc: 'mrp', price_desc: '-mrp', name: 'name' }[sort] || 'mrp',
    };

    const body = await this.#client.get('/api/v1/part-collection', { filter, page });

    const rows = (body?.items || [])
      .map((p) => this.#mapListItem(p))
      .filter((p) => p.priceInr > 0);

    return { total: body?.total ?? rows.length, rows, facets: body?.facets || null };
  }

  async #brandIdFor(brandName) {
    const brands = (await this.#client.get('/api/v1/brand-list')) || [];
    const hit = brands.find((b) => b.name.toLowerCase() === String(brandName).toLowerCase());
    return hit ? hit.id : null;
  }

  async getPartBySlug(slug) {
    const partId = idFromSlug(slug);
    if (!partId) return null;

    const info = await this.#client.get(`/api/v1/part-info/${partId}`);
    if (!info) return null;

    // Offers carry the real sellable price, stock and delivery estimate.
    const offers =
      (await this.#client.get(`/api/v1/offers/${partId}`, null, {
        ttlMs: 5 * 60 * 1000, // price and stock move faster than catalogue data
      })) || [];

    const best = pickBestOffer(offers);
    const className = info.class?.name || null;
    const groupName = info.class?.groupName || null;

    const part = {
      id: info.id,
      supplierId: String(info.id),
      slug,
      name: info.name,
      brand: info.brand?.name || 'Unbranded',
      brandId: info.brand?.id ?? null,
      origin: info.brand?.origin || null,
      manufacturer: info.brand?.manufacturer || null,
      category: String(info.categories?.[0]?.id ?? ''),
      categoryName: info.categories?.[0]?.name || className || 'Parts',
      className,

      partNumber: info.numberPublic || null,

      // Prefer a live offer price; fall back to MRP when nothing is on offer.
      priceInr: best?.price ?? info.mrp ?? null,
      mrpInr: info.mrp ?? null,
      priceSource: best ? 'offer' : 'mrp',

      hsCategory: normaliseHs(info.hsn),
      gst: info.gst ?? null,
      packQty: info.packQty ?? 1,

      weightKg: estimateWeightKg({ className, groupName, name: info.name }),
      weightIsEstimated: true,

      // A real count only when someone actually holds stock; otherwise unknown,
      // which the UI renders as "Availability on request" and keeps orderable.
      stock: best?.hasStock ? best.qty : null,
      etaDays: best
        ? (best.deliveryDispatchDays ?? 0) + (best.deliveryLogisticDays ?? 0)
        : null,
      sellerName: best?.sellerName || null,
      offerCount: offers.length,

      images: (info.imagesWhiteLabel?.length ? info.imagesWhiteLabel : info.images || [])
        .map((im) => absoluteImage(im.medium || im.big || im.small, this.#mediaBase))
        .filter(Boolean),
      description: info.descriptionPublic || info.shortDescription || null,
      attributes: info.attributes || null,

      fitsAll: false,
    };
    part.image = part.images[0] || null;
    // `ownPhoto` is authoritative here; fall back to the path when it is absent.
    part.imageIsGeneric = info.ownPhoto === true
      ? false
      : isGenericImage(
          (info.imagesWhiteLabel?.[0] || info.images?.[0] || {}).medium
        );

    // Fitment at last: a real list of vehicles rather than a blanket claim.
    const compat = await this.#client.get(`/api/v1/part-compatibilities/${partId}`, {
      page: { limit: 100 },
    });
    part.fitment = (compat?.items || []).map((a) => ({
      maker: a.maker,
      line: a.line,
      model: a.model,
      configuration: a.configuration,
      from: a.dateStart || null,
      to: a.dateEnd || null,
      fuelType: a.fuelType || null,
      litres: a.litres || null,
    }));
    part.fitmentTotal = compat?.total ?? part.fitment.length;

    // Replacements are the brief's "analogues" - high value in a price
    // sensitive market (section 2.1).
    const repl = await this.#client.get(`/api/v1/part-replacements/${partId}`, {
      page: { limit: 8 },
    });
    part.alternatives = (repl?.items || [])
      .filter((r) => r.mrp > 0)
      .map((r) => ({
        id: r.id,
        supplierId: String(r.id),
        slug: makeSlug(r),
        name: r.name,
        brand: r.brand?.name || 'Unbranded',
        origin: r.brand?.origin || null,
        category: String(r.categories?.[0]?.id ?? ''),
        partNumber: null, // ReplacementListItem exposes only the internal number
        priceInr: r.mrp,
        hsCategory: normaliseHs(r.hsn),
        weightKg: estimateWeightKg({ className: r.class?.name, name: r.name }),
        weightIsEstimated: true,
        image: absoluteImage(r.imageWhiteLabel || r.image, this.#mediaBase),
        imageIsGeneric: isGenericImage(r.imageWhiteLabel || r.image),
        stock: null,
        etaDays: null,
        fitsAll: false,
      }));

    // The listing endpoint needs a filter, so "related" reuses this part's
    // category rather than making an unfiltered call that would 400.
    part.related = [];
    if (part.category) {
      const { rows } = await this.getParts({ category: part.category, limit: 5 });
      part.related = rows.filter((r) => r.slug !== slug).slice(0, 4);
    }

    return part;
  }

  /* --------------------------------------------------------------- search */

  async search(q) {
    const term = String(q || '').trim();
    // The API rejects terms under 4 characters.
    if (term.length < 4) return { total: 0, rows: [] };

    // A part number is the most precise thing a mechanic can type, so try that
    // before falling back to natural language.
    if (/\d/.test(term)) {
      const byNumber = await this.#client
        .get('/api/v1/part-collection', {
          filter: { number: term },
          page: { limit: 24 },
        })
        .catch(() => null);

      const rows = (byNumber?.items || [])
        .map((p) => this.#mapListItem(p))
        .filter((p) => p.priceInr > 0);
      if (rows.length) return { total: byNumber.total ?? rows.length, rows };
    }

    // smartsearch resolves free text to a category and a vehicle, then we list.
    const smart = await this.#client
      .get('/api/v1/smartsearch/', { term, languageCode: 'en' })
      .catch(() => null);

    const categoryId = smart?.result?.answerCategoryId ?? smart?.query?.category ?? null;
    const vehicleId = smart?.result?.answerVehicleId ?? smart?.query?.vehicle ?? null;

    if (!categoryId && !vehicleId) {
      // smartsearch acts like a quiz: when it cannot pin down both a category
      // and a vehicle it returns clarifying options instead of an answer. An
      // empty results page is a dead end for the customer, so fall back to a
      // plain part-name lookup, which at least puts something on screen.
      const byName = await this.#nameFallback(term);
      return {
        ...byName,
        suggestions: smart?.result?.filters || [],
        needsClarification: Boolean(smart?.result?.filters?.length),
      };
    }

    const out = await this.getParts({
      category: categoryId || undefined,
      configurationId: vehicleId || undefined,
      limit: 24,
    });
    return { ...out, resolved: { categoryId, vehicleId } };
  }

  /**
   * Last-resort search. There is no free-text name filter on part-collection,
   * so match the term against category names and list the best one. Crude, but
   * it beats showing nothing.
   */
  async #nameFallback(term) {
    const words = term.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
    if (!words.length) return { total: 0, rows: [] };

    const cats = await this.getCategories();
    const flat = cats.flatMap((c) => [c, ...c.children]);

    let best = null;
    let bestScore = 0;
    for (const c of flat) {
      const name = c.name.toLowerCase();
      const score = words.filter((w) => name.includes(w)).length;
      if (score > bestScore) { bestScore = score; best = c; }
    }
    if (!best) return { total: 0, rows: [] };

    const out = await this.getParts({ category: best.id, limit: 24 });
    return { ...out, matchedCategory: best.name };
  }

  /* ---------------------------------------------------------------- order */

  async placeSupplierOrder() {
    // Section 17.8 is unanswered and this API exposes no ordering endpoint, so
    // procurement stays a manual admin workflow. Failing loudly is safer than
    // returning a fake confirmation that ops would then act on.
    throw new Error(
      'boodmo ordering is not available on this API - place the purchase order manually from the admin procurement screen.'
    );
  }

  clearCache() {
    this.#client.clearCache();
    this.#makerIndex = null;
  }
}

/* --------------------------------------------------------------- helpers */

function yearRange(start, end) {
  const from = Number(start);
  if (!from) return [];
  // A null end means still in production.
  const to = Number(end) || new Date().getFullYear();
  const out = [];
  for (let y = to; y >= from && out.length < 40; y--) out.push(y);
  return out;
}

/** "1.5L Diesel (2011-)" - enough for an owner to recognise their own car. */
function describeConfiguration(c) {
  const bits = [c.name];
  if (c.fuelType && !String(c.name).toLowerCase().includes(String(c.fuelType).toLowerCase())) {
    bits.push(c.fuelType);
  }
  const years = c.yearStart ? `${c.yearStart}-${c.yearEnd || ''}` : null;
  return years ? `${bits.join(' ')} (${years})` : bits.join(' ');
}

/**
 * Cheapest offer that can actually be sold, falling back to the cheapest priced
 * offer for its price and delivery estimate.
 *
 * `hasStock` is the important part. Falling back to a zero-quantity offer and
 * passing its `qty: 0` through as the part's stock made the page read "Out of
 * stock" and disabled Add to cart — but a seller holding none on hand is not
 * the same as the part being unavailable. Vrijji buys to order, boodmo still
 * lists it, and §8 already handles a genuine supplier stockout after the order
 * through PARTIALLY_PROCURED.
 *
 * So: quote the price, but report stock as unknown rather than as zero.
 */
function pickBestOffer(offers) {
  if (!Array.isArray(offers) || !offers.length) return null;
  const priced = offers.filter((o) => Number(o.price) > 0);
  if (!priced.length) return null;

  const inStock = priced.filter((o) => Number(o.qty) > 0);
  const pool = inStock.length ? inStock : priced;
  const best = pool.reduce((a, o) => (Number(o.price) < Number(a.price) ? o : a));

  // Marked so the caller can tell "5 in stock" from "nobody has it on hand".
  return { ...best, hasStock: inStock.length > 0 };
}

module.exports = { BoodmoProvider, makeSlug, idFromSlug, normaliseHs, pickBestOffer, yearRange, isGenericImage };
