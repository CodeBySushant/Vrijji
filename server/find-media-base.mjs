/**
 * Works out which host actually serves boodmo's images.
 *
 *   node find-media-base.mjs
 *
 * BOODMO_MEDIA_URL was a guess when the provider was written — the API returns
 * relative paths and the docs never say what to prefix them with. This pulls a
 * real image path from the API, then tries the plausible bases and reports
 * which one returns an actual image.
 *
 * Read-only: HEAD and GET on images, nothing written.
 */

import { createRequire } from 'module';
const require = createRequire(import.meta.url);
require('dotenv').config();

const BASE = process.env.BOODMO_API_URL || 'https://demoapi.boodmo.in';
const AUTH = 'Basic ' + Buffer.from(
  `${process.env.BOODMO_LOGIN || 'demoapi'}:${process.env.BOODMO_PASSWORD || '3434536656'}`
).toString('base64');

const api = async (path) => {
  const r = await fetch(BASE + path, { headers: { Accept: 'application/json', Authorization: AUTH } });
  if (!r.ok) throw new Error(`${path} -> ${r.status}`);
  return r.json();
};

// A part id from a category listing, then its images.
console.log('Finding a part with images…');
const cats = await api('/api/v1/category-tree');
const catId = cats?.[0]?.childs?.[0]?.id ?? cats?.[0]?.id;

const list = await api(`/api/v1/part-collection?filter[categoryId]=${catId}&page[limit]=25`);
const withImage = (list.items || []).find((p) => p.image || p.imageWhiteLabel);

if (!withImage) {
  console.log('No part in that category carries an image path.');
  console.log('That is the answer in itself: the demo catalogue has no images,');
  console.log('and no media host will help. Ask boodmo whether production does.');
  process.exit(0);
}

const info = await api(`/api/v1/part-info/${withImage.id}`);
const sample =
  withImage.imageWhiteLabel || withImage.image ||
  info?.images?.[0]?.medium || info?.images?.[0]?.big;

console.log('part      :', withImage.name);
console.log('image path:', sample);
console.log();

const CANDIDATES = [
  'https://boodmo.com/media',
  'https://boodmo.com',
  'https://cdn.boodmo.com',
  'https://media.boodmo.com',
  'https://static.boodmo.com',
  'https://demoapi.boodmo.in/media',
  'https://demoapi.boodmo.in',
  'https://boodmo.in/media',
  'https://img.boodmo.com',
];

console.log('Trying candidate media hosts…');
let winner = null;

for (const base of CANDIDATES) {
  const url = base.replace(/\/$/, '') + sample;
  try {
    const res = await fetch(url, { method: 'GET', redirect: 'follow' });
    const type = res.headers.get('content-type') || '';
    const len = Number(res.headers.get('content-length') || 0);
    const isImage = res.ok && /^image\//.test(type);
    console.log(`  ${res.status}  ${type.padEnd(24)} ${len ? (len / 1024).toFixed(0) + 'KB' : ''}  ${base}`);
    if (isImage && !winner) winner = base;
  } catch (e) {
    console.log(`  ---  ${e.message.slice(0, 40).padEnd(24)}       ${base}`);
  }
}

console.log();
if (winner) {
  console.log(`Use this. Put it in server\\.env:\n\n    BOODMO_MEDIA_URL=${winner}\n`);
} else {
  console.log('None of them served an image.');
  console.log('Either the images are behind auth, or the demo tier has none.');
  console.log('Worth asking boodmo directly — it is §17.6 on your list anyway:');
  console.log('may Vrijji use their product images, and from which host?');
}
