/**
 * boodmo HTTP client.
 *
 * Two things here are easy to get wrong and cost hours, so they are handled
 * once, centrally:
 *
 *  1. Parameters use bracket syntax — `filter[categoryId]`, `page[number]`,
 *     `page[limit]`, `page[sort]`. A flat `configurationId=` is silently
 *     ignored, which then trips the "requires at least one filter" rule and
 *     returns 400 with no explanation of why.
 *
 *  2. The catalogue is enormous (7,958 vehicle configurations alone) and
 *     almost entirely static. Every response is cached in memory with a TTL so
 *     browsing does not hammer the supplier — §17.7 of the brief flags rate
 *     limits as an open question, so the conservative default is to ask once.
 */

const DEFAULT_TTL_MS = 30 * 60 * 1000; // 30 min — catalogue data barely moves

class BoodmoClient {
  #auth;
  #baseUrl;
  #cache = new Map(); // url -> { at, value }
  #inflight = new Map(); // url -> Promise, so N parallel hits make 1 request
  #ttl;

  constructor({ baseUrl, login, password, ttlMs = DEFAULT_TTL_MS }) {
    if (!baseUrl) throw new Error('BOODMO_API_URL is not set');
    this.#baseUrl = baseUrl.replace(/\/$/, '');
    this.#auth = 'Basic ' + Buffer.from(`${login}:${password}`).toString('base64');
    this.#ttl = ttlMs;
  }

  /**
   * Flatten a nested params object into boodmo's bracket form.
   *   { filter: { categoryId: 4341 }, page: { limit: 24 } }
   *     -> filter[categoryId]=4341&page[limit]=24
   * Null and undefined are dropped so callers can pass optional filters freely.
   */
  static toQuery(params = {}) {
    const search = new URLSearchParams();
    const walk = (value, prefix) => {
      if (value === null || value === undefined || value === '') return;
      if (typeof value === 'object' && !Array.isArray(value)) {
        for (const [k, v] of Object.entries(value)) {
          walk(v, prefix ? `${prefix}[${k}]` : k);
        }
        return;
      }
      search.set(prefix, Array.isArray(value) ? value.join(',') : String(value));
    };
    walk(params, '');
    return search;
  }

  async get(path, params, { ttlMs } = {}) {
    const qs = BoodmoClient.toQuery(params).toString();
    const url = this.#baseUrl + path + (qs ? '?' + qs : '');

    const ttl = ttlMs ?? this.#ttl;
    const hit = this.#cache.get(url);
    if (hit && Date.now() - hit.at < ttl) return hit.value;

    // Collapse concurrent identical requests into one.
    if (this.#inflight.has(url)) return this.#inflight.get(url);

    const task = (async () => {
      const res = await fetch(url, {
        headers: { Accept: 'application/json', Authorization: this.#auth },
      });

      if (res.status === 404) return null; // caller decides whether that is fatal

      const text = await res.text();
      let body = null;
      try { body = JSON.parse(text); } catch { /* non-JSON error page */ }

      if (!res.ok) {
        // boodmo puts the useful bit in error.context.
        const detail = body?.error?.context
          ? JSON.stringify(body.error.context)
          : body?.error?.message || body?.message || text.slice(0, 200);
        const err = new Error(`boodmo ${res.status} on ${path} — ${detail}`);
        err.status = res.status;
        err.url = url;
        throw err;
      }

      this.#cache.set(url, { at: Date.now(), value: body });
      return body;
    })().finally(() => this.#inflight.delete(url));

    this.#inflight.set(url, task);
    return task;
  }

  clearCache() { this.#cache.clear(); }
  get cacheSize() { return this.#cache.size; }
}

module.exports = { BoodmoClient, DEFAULT_TTL_MS };
