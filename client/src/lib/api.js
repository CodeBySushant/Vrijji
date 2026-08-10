const BASE = '/api';

async function req(path, opts) {
  const res = await fetch(BASE + path, {
    headers: { 'Content-Type': 'application/json' },
    ...opts,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

export const api = {
  brands: () => req('/catalog/brands'),
  models: (brand) => req('/catalog/models?brand=' + encodeURIComponent(brand)),
  variants: (brand, model) =>
    req('/catalog/variants?brand=' + encodeURIComponent(brand) + '&model=' + encodeURIComponent(model)),
  categories: () => req('/catalog/categories'),
  parts: (q = {}) =>
    // Drop empty values so the server never sees `configurationId=undefined`.
    req('/catalog/parts?' + new URLSearchParams(
      Object.fromEntries(Object.entries(q).filter(([, v]) => v !== '' && v != null))
    )),
  part: (slug) => req('/catalog/parts/' + slug),
  search: (q) => req('/catalog/search?q=' + encodeURIComponent(q)),
  quote: (items, mode) =>
    req('/pricing/quote', { method: 'POST', body: JSON.stringify({ items, mode }) }),
  provinces: () => req('/geo/provinces'),
  districts: (province) => req('/geo/districts?province=' + encodeURIComponent(province)),
  municipalities: (province, district) =>
    req('/geo/municipalities?province=' + encodeURIComponent(province) + '&district=' + encodeURIComponent(district)),
  placeOrder: (payload) => req('/orders', { method: 'POST', body: JSON.stringify(payload) }),
  order: (no) => req('/orders/' + no),
};
