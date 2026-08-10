/**
 * boodmo API discovery.
 *
 * Run this once from D:\PROJECTS\Original\Vrijji\server. It probes the demo API,
 * works out which auth style it wants, pulls the OpenAPI spec if one is exposed,
 * calls every read endpoint, and writes everything to boodmo-discovery.json.
 *
 * Nothing is written to your database and no order is ever placed — every call
 * here is a GET.
 *
 *   node discover-boodmo.mjs
 */

import fs from 'fs';

const BASE  = process.env.BOODMO_BASE  || 'https://demoapi.boodmo.in';
const LOGIN = process.env.BOODMO_LOGIN || 'demoapi';
const PASS  = process.env.BOODMO_PASS  || '3434536656';

const basic = 'Basic ' + Buffer.from(`${LOGIN}:${PASS}`).toString('base64');

// The Swagger padlocks tell us the endpoints are secured but not which scheme,
// so try the common ones and keep whichever comes back 200.
const AUTH_STYLES = [
  { name: 'basic',         headers: { Authorization: basic } },
  { name: 'bearer-pass',   headers: { Authorization: 'Bearer ' + PASS } },
  { name: 'x-api-key',     headers: { 'X-API-KEY': PASS } },
  { name: 'apikey-header', headers: { 'api-key': PASS } },
  { name: 'query-param',   headers: {}, query: `login=${LOGIN}&password=${PASS}` },
  { name: 'none',          headers: {} },
];

const out = {
  meta: { base: BASE, runAt: new Date().toISOString(), login: LOGIN },
  auth: null,
  openapi: null,
  endpoints: {},
};

async function call(path, headers = {}, extraQuery = '') {
  const sep = path.includes('?') ? '&' : '?';
  const url = BASE + path + (extraQuery ? sep + extraQuery : '');
  const started = Date.now();
  try {
    const res = await fetch(url, {
      headers: { Accept: 'application/json', ...headers },
      redirect: 'follow',
    });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* not JSON */ }
    return {
      url, status: res.status, ms: Date.now() - started,
      contentType: res.headers.get('content-type') || '',
      json,
      bodyPreview: json ? null : text.slice(0, 400),
    };
  } catch (e) {
    return { url, status: 0, error: e.message, ms: Date.now() - started };
  }
}

/* ---- 1. work out the auth scheme ---- */
console.log('Probing auth styles against /api/v1/brand-list …');
let auth = null;
for (const style of AUTH_STYLES) {
  const r = await call('/api/v1/brand-list', style.headers, style.query || '');
  const ok = r.status === 200 && r.json;
  console.log(`  ${style.name.padEnd(14)} -> ${r.status}${ok ? '  ✔ works' : ''}`);
  if (ok && !auth) auth = style;
}
if (!auth) {
  console.log('\nNone of the auth styles returned 200. Saving the probe results anyway.');
  out.auth = { resolved: null, probes: [] };
  for (const style of AUTH_STYLES) {
    out.auth.probes.push({
      style: style.name,
      result: await call('/api/v1/brand-list', style.headers, style.query || ''),
    });
  }
} else {
  out.auth = { resolved: auth.name, headerKeys: Object.keys(auth.headers) };
  console.log(`\nUsing auth style: ${auth.name}\n`);
}

const H = auth?.headers || {};
const Q = auth?.query || '';

/* ---- 2. the OpenAPI spec, if it is exposed ---- */
// One spec file describes every schema, which beats inferring them from samples.
console.log('Looking for the OpenAPI spec …');
for (const p of [
  '/api-docs.json', '/api-docs/swagger.json', '/api-docs-json', '/v3/api-docs',
  '/swagger.json', '/openapi.json', '/api/v1/api-docs.json', '/api-docs/v1/swagger.json',
]) {
  const r = await call(p, H, Q);
  const isSpec = r.json && (r.json.openapi || r.json.swagger);
  console.log(`  ${p.padEnd(30)} -> ${r.status}${isSpec ? '  ✔ spec found' : ''}`);
  if (isSpec) { out.openapi = { path: p, spec: r.json }; break; }
}

/* ---- 3. every read endpoint ---- */
// Ordered so the ones that need an id can reuse an id discovered earlier.
const SIMPLE = [
  ['brandList',        '/api/v1/brand-list'],
  ['categoryTree',     '/api/v1/category-tree'],
  ['vehicleMaker',     '/api/v1/vehicle-tree/maker'],
  ['vehicleLine',      '/api/v1/vehicle-tree/line'],
  ['vehicleModel',     '/api/v1/vehicle-tree/model'],
  ['vehicleConfig',    '/api/v1/vehicle-tree/configuration'],
  ['partCollection',   '/api/v1/part-collection'],
  ['smartsearch',      '/api/v1/smartsearch/?query=brake%20pad%20swift'],
];

console.log('\nCalling read endpoints …');
for (const [key, path] of SIMPLE) {
  const r = await call(path, H, Q);
  out.endpoints[key] = r;
  const n = Array.isArray(r.json) ? r.json.length
    : r.json?.items?.length ?? r.json?.data?.length ?? null;
  console.log(`  ${key.padEnd(16)} ${String(r.status).padEnd(4)} ${n !== null ? n + ' items' : ''}`);
}

/* ---- 4. part-scoped endpoints, using a real id ---- */
// Dig a plausible part id out of whatever the collection returned.
function findPartId(node, depth = 0) {
  if (!node || depth > 6) return null;
  if (Array.isArray(node)) {
    for (const item of node) { const hit = findPartId(item, depth + 1); if (hit) return hit; }
    return null;
  }
  if (typeof node === 'object') {
    for (const k of ['partId', 'part_id', 'id', 'partID']) {
      if (node[k] != null && (typeof node[k] === 'string' || typeof node[k] === 'number')) {
        return String(node[k]);
      }
    }
    for (const v of Object.values(node)) { const hit = findPartId(v, depth + 1); if (hit) return hit; }
  }
  return null;
}

const partId = findPartId(out.endpoints.partCollection?.json)
            || findPartId(out.endpoints.smartsearch?.json);

console.log(`\nPart id discovered: ${partId || 'none — part endpoints skipped'}`);
out.meta.samplePartId = partId;

if (partId) {
  for (const [key, path] of [
    ['partInfo',           `/api/v1/part-info/${partId}`],
    ['partCompatibilities', `/api/v1/part-compatibilities/${partId}`],
    ['partReplacements',   `/api/v1/part-replacements/${partId}`],
    ['offers',             `/api/v1/offers/${partId}`],
  ]) {
    const r = await call(path, H, Q);
    out.endpoints[key] = r;
    console.log(`  ${key.padEnd(20)} ${r.status}`);
  }
}

/* ---- 5. save ---- */
// Redact the credentials so the file is safe to share.
const serialised = JSON.stringify(out, null, 2)
  .replaceAll(PASS, '«PASSWORD-REDACTED»')
  .replaceAll(Buffer.from(`${LOGIN}:${PASS}`).toString('base64'), '«BASIC-REDACTED»');

fs.writeFileSync('boodmo-discovery.json', serialised);

const kb = (serialised.length / 1024).toFixed(0);
console.log(`\nWrote boodmo-discovery.json (${kb} KB)`);
console.log('Credentials are redacted in the file. Send it over and I will write the adapter.');
