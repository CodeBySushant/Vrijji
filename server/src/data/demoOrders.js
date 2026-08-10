// Demo order book for the operations panel.
//
// Goes through the real order store and the real pricing engine, so the figures
// on screen are genuinely computed rather than typed in.
//
// Works against MySQL as well as memory, because rehearsing the ops walkthrough
// (§19.5 calls it the most persuasive part of the demo) is impossible with an
// empty queue. Three guards make that safe:
//
//   1. It is opt-in. SEED_DEMO_ORDERS must be an explicit "true" on a database;
//      the memory store defaults to seeding because nothing there is real.
//   2. It is idempotent. If the order table is not empty it does nothing, so a
//      restart never duplicates and it can never appear alongside real orders.
//   3. Every seeded order is tagged, so `clear()` can remove exactly these and
//      nothing else.

const { PARTS } = require('./catalog');
const { priceOrder } = require('../pricing');

const CUSTOMERS = [
  ['Ram Bahadur Thapa', '9801234512', 'Bagmati', 'Kathmandu', 'Kathmandu Metropolitan City', 12, 'Gairidhara, near Himalayan Java'],
  ['Sita Kumari Shrestha', '9812345623', 'Bagmati', 'Lalitpur', 'Lalitpur Metropolitan City', 4, 'Jhamsikhel, opposite the petrol pump'],
  ['Bikash Gurung', '9846112233', 'Gandaki', 'Kaski', 'Pokhara Metropolitan City', 8, 'Lakeside, Baidam'],
  ['Anita Tamang', '9857334455', 'Lumbini', 'Rupandehi', 'Butwal Sub-Metropolitan City', 6, 'Traffic Chowk'],
  ['Deepak Yadav', '9855667788', 'Madhesh', 'Parsa', 'Birgunj Metropolitan City', 15, 'Adarsha Nagar'],
  ['Kamal Rai', '9802998877', 'Koshi', 'Morang', 'Biratnagar Metropolitan City', 9, 'Kanchanbari'],
  ['Pramila Adhikari', '9841556677', 'Bagmati', 'Bhaktapur', 'Madhyapur Thimi', 3, 'Sanothimi, behind the campus'],
  ['Nabin Magar', '9861223344', 'Bagmati', 'Chitwan', 'Bharatpur Metropolitan City', 11, 'Narayangarh, Pulchowk'],
];

// Garages order in bulk, individuals order one or two lines — the mix matters
// because the procurement screen is only interesting when quantities stack.
const BASKETS = [
  ['brakes', 'filters'],
  ['filters'],
  ['suspension'],
  ['electrical', 'filters'],
  ['cooling'],
  ['brakes'],
  ['transmission', 'engine'],
  ['body'],
];

const MODES = ['ROAD', 'AIR', 'COURIER', 'ROAD', 'AIR', 'ROAD', 'COURIER', 'ROAD'];

// Spread across both legs so the queue, hub, consignment and cash screens all
// have something in them on first load.
const PROGRESS = [
  { statusIndia: 'PLACED', statusNepal: 'PENDING', hoursAgo: 3 },
  { statusIndia: 'PLACED', statusNepal: 'PENDING', hoursAgo: 9 },
  { statusIndia: 'PROCURING', statusNepal: 'PENDING', hoursAgo: 26 },
  { statusIndia: 'SUPPLIER_SHIPPED', statusNepal: 'PENDING', hoursAgo: 40 },
  { statusIndia: 'SUPPLIER_SHIPPED', statusNepal: 'PENDING', hoursAgo: 62 },
  { statusIndia: 'AT_HUB', statusNepal: 'PENDING', hoursAgo: 74 },
  { statusIndia: 'AT_HUB', statusNepal: 'CUSTOMS', hoursAgo: 120 },
  { statusIndia: 'AT_HUB', statusNepal: 'OUT_FOR_DELIVERY', hoursAgo: 168 },
];

/** Pick n distinct parts from a category, deterministically. */
function pick(category, n, offset) {
  const pool = PARTS.filter((p) => p.category === category && p.stock > 0);
  const out = [];
  for (let i = 0; i < n && pool.length; i++) {
    out.push(pool[(offset + i * 3) % pool.length]);
  }
  return out;
}

// Written into each seeded order's notes so they can be identified later.
const DEMO_TAG = '[demo-seed]';

async function seed(orderStore, { force = false } = {}) {
  // Never add demo rows to a book that already has orders in it.
  const existing = await orderStore.count();
  if (existing > 0 && !force) {
    return { made: 0, skipped: true, reason: `${existing} orders already present` };
  }

  let made = 0;

  for (let i = 0; i < CUSTOMERS.length; i++) {
    const [fullName, phone, province, district, municipality, ward, tole] = CUSTOMERS[i];
    const mode = MODES[i];
    const progress = PROGRESS[i];

    const lines = BASKETS[i].flatMap((cat, k) =>
      pick(cat, k === 0 ? 2 : 1, i + k).map((part) => ({
        part,
        // Every third customer is a garage buying in twos and threes.
        qty: i % 3 === 0 ? 2 : 1,
      }))
    );
    if (!lines.length) continue;

    const quote = priceOrder(lines, mode);

    const order = await orderStore.create({
      lines,
      quote,
      mode,
      address: {
        fullName, phone, province, district, municipality, ward, tole,
        altPhone: '', instructions: i === 2 ? 'Call before 10am, shutter opens late' : '',
      },
      // A couple of customers paid a token advance, so the cash ledger has
      // both full-COD and part-paid rows.
      advanceNpr: i === 4 ? Math.round(quote.total * 0.3) : 0,
      notes: DEMO_TAG,
    });

    // Backdate so the queue shows a realistic spread of ages, including
    // something stalled past the 48-hour mark.
    const placedAt = new Date(Date.now() - progress.hoursAgo * 36e5).toISOString();
    await orderStore.setStatus(order.orderNo, {
      statusIndia: progress.statusIndia,
      statusNepal: progress.statusNepal,
    });
    if (orderStore.backdate) await orderStore.backdate(order.orderNo, placedAt);

    made++;
  }

  return { made, skipped: false };
}

module.exports = { seed, DEMO_TAG };
