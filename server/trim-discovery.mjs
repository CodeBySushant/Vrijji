/**
 * Shrinks boodmo-discovery.json to something shareable.
 *
 * The OpenAPI spec is kept whole — it is the valuable part and describes every
 * schema. The huge endpoint arrays are cut to a few sample rows each, since the
 * shape is all that matters, not 7,958 copies of it.
 *
 * It also retries part-collection and smartsearch, which came back 400 and 500,
 * using parameter names read out of the spec.
 *
 *   node trim-discovery.mjs
 */

import fs from 'fs';

const BASE  = process.env.BOODMO_BASE  || 'https://demoapi.boodmo.in';
const LOGIN = process.env.BOODMO_LOGIN || 'demoapi';
const PASS  = process.env.BOODMO_PASS  || '3434536656';
const AUTH  = 'Basic ' + Buffer.from(`${LOGIN}:${PASS}`).toString('base64');

const src = JSON.parse(fs.readFileSync('boodmo-discovery.json', 'utf8'));
const spec = src.openapi?.spec;

async function call(path) {
  try {
    const res = await fetch(BASE + path, {
      headers: { Accept: 'application/json', Authorization: AUTH },
    });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch {}
    return { path, status: res.status, json, bodyPreview: json ? null : text.slice(0, 300) };
  } catch (e) {
    return { path, status: 0, error: e.message };
  }
}

/* ---- what parameters do the two failing endpoints actually want? ---- */
function paramsFor(specPath) {
  const op = spec?.paths?.[specPath]?.get;
  if (!op) return null;
  return {
    parameters: op.parameters ?? null,
    // A $ref here means the query object is described in components.
    refs: JSON.stringify(op).match(/#\/components\/schemas\/\w+/g) ?? [],
  };
}

const introspect = {
  '/api/v1/part-collection': paramsFor('/api/v1/part-collection'),
  '/api/v1/smartsearch/': paramsFor('/api/v1/smartsearch/') ?? paramsFor('/api/v1/smartsearch'),
};

/* ---- retry them with likely parameter combinations ---- */
// A configuration id is what boodmo's own site scopes a parts list by, so pull
// a real one out of the vehicle tree we already captured.
function firstId(node, depth = 0) {
  if (!node || depth > 5) return null;
  if (Array.isArray(node)) return node.length ? firstId(node[0], depth + 1) : null;
  if (typeof node === 'object') {
    if (node.id != null) return String(node.id);
    for (const v of Object.values(node)) { const r = firstId(v, depth + 1); if (r) return r; }
  }
  return null;
}

const configId = firstId(src.endpoints.vehicleConfig?.json);
const categoryId = firstId(src.endpoints.categoryTree?.json);
const brandId = firstId(src.endpoints.brandList?.json);

console.log(`Sample ids — config:${configId} category:${categoryId} brand:${brandId}\n`);
console.log('Retrying the two failing endpoints …');

const retries = [];
for (const p of [
  `/api/v1/part-collection?configurationId=${configId}`,
  `/api/v1/part-collection?configuration_id=${configId}`,
  `/api/v1/part-collection?vehicleId=${configId}`,
  `/api/v1/part-collection?categoryId=${categoryId}`,
  `/api/v1/part-collection?category_id=${categoryId}`,
  `/api/v1/part-collection?brandId=${brandId}`,
  `/api/v1/part-collection?page=1&limit=5`,
  `/api/v1/part-collection?configurationId=${configId}&categoryId=${categoryId}&page=1&limit=5`,
  `/api/v1/smartsearch/?query=brake pad swift`,
  `/api/v1/smartsearch/?q=brake pad swift`,
  `/api/v1/smartsearch/?text=brake pad swift`,
  `/api/v1/smartsearch/?search=brake pad swift`,
]) {
  const r = await call(encodeURI(p));
  const n = Array.isArray(r.json) ? r.json.length
    : r.json?.items?.length ?? r.json?.data?.length ?? null;
  console.log(`  ${String(r.status).padEnd(4)} ${n !== null ? String(n).padEnd(5) : '     '} ${p.slice(0, 78)}`);
  retries.push(r);
  if (r.status === 200 && n) break; // found the right shape, stop hammering
}

/* ---- follow a real part id if one turned up ---- */
function findPartId(node, depth = 0) {
  if (!node || depth > 6) return null;
  if (Array.isArray(node)) {
    for (const i of node) { const h = findPartId(i, depth + 1); if (h) return h; }
    return null;
  }
  if (typeof node === 'object') {
    for (const k of ['partId', 'part_id', 'partID']) if (node[k] != null) return String(node[k]);
    if (node.id != null && node.name && node.brand) return String(node.id);
    for (const v of Object.values(node)) { const h = findPartId(v, depth + 1); if (h) return h; }
  }
  return null;
}

const good = retries.find(r => r.status === 200);
const partId = good ? findPartId(good.json) : null;
console.log(`\nPart id: ${partId || 'still none'}`);

const partEndpoints = {};
if (partId) {
  for (const [k, p] of [
    ['partInfo', `/api/v1/part-info/${partId}`],
    ['partCompatibilities', `/api/v1/part-compatibilities/${partId}`],
    ['partReplacements', `/api/v1/part-replacements/${partId}`],
    ['offers', `/api/v1/offers/${partId}`],
  ]) {
    partEndpoints[k] = await call(p);
    console.log(`  ${k.padEnd(20)} ${partEndpoints[k].status}`);
  }
}

/* ---- trim: keep shapes, drop bulk ---- */
const SAMPLE = 3;
function sample(node, depth = 0) {
  if (Array.isArray(node)) return node.slice(0, SAMPLE).map(v => sample(v, depth + 1));
  if (node && typeof node === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(node)) out[k] = sample(v, depth + 1);
    return out;
  }
  return node;
}

const trimmed = {
  meta: { ...src.meta, note: 'arrays trimmed to 3 samples; spec kept whole' },
  auth: src.auth,
  counts: Object.fromEntries(Object.entries(src.endpoints).map(([k, v]) => {
    const n = Array.isArray(v.json) ? v.json.length
      : v.json?.items?.length ?? v.json?.data?.length ?? null;
    return [k, { status: v.status, count: n }];
  })),
  openapi: spec ? { path: src.openapi.path, spec } : null,
  introspect,
  endpoints: Object.fromEntries(Object.entries(src.endpoints).map(([k, v]) => [k, {
    url: v.url, status: v.status, contentType: v.contentType,
    json: sample(v.json), bodyPreview: v.bodyPreview,
  }])),
  retries: retries.map(r => ({ path: r.path, status: r.status, json: sample(r.json), bodyPreview: r.bodyPreview })),
  partEndpoints: Object.fromEntries(Object.entries(partEndpoints).map(([k, v]) => [k, {
    path: v.path, status: v.status, json: sample(v.json), bodyPreview: v.bodyPreview,
  }])),
};

let s = JSON.stringify(trimmed, null, 2)
  .replaceAll(PASS, '«REDACTED»')
  .replaceAll(Buffer.from(`${LOGIN}:${PASS}`).toString('base64'), '«REDACTED»');

fs.writeFileSync('boodmo-trimmed.json', s);
console.log(`\nWrote boodmo-trimmed.json (${(s.length / 1024).toFixed(0)} KB)`);

// The spec alone is often the biggest piece; save it separately as a fallback.
if (spec) {
  fs.writeFileSync('boodmo-openapi.json', JSON.stringify(spec, null, 2));
  console.log(`Wrote boodmo-openapi.json (${(JSON.stringify(spec).length / 1024).toFixed(0)} KB)`);
}
