// Seeded stand-in for the boodmo catalogue.
// Shapes match the CatalogProvider contract exactly, so swapping in the real
// supplier changes one import and nothing else.

const slug = (s) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

const VEHICLES = [
  {
    brand: 'Maruti Suzuki',
    models: [
      { name: 'Swift', years: [2014, 2018, 2022], variants: ['1.2 VXi Petrol', '1.3 VDi Diesel'] },
      { name: 'Alto 800', years: [2015, 2019], variants: ['0.8 LXi Petrol'] },
      { name: 'WagonR', years: [2016, 2020], variants: ['1.0 LXi Petrol', '1.2 VXi Petrol'] },
    ],
  },
  {
    brand: 'Hyundai',
    models: [
      { name: 'i20', years: [2015, 2020], variants: ['1.2 Magna Petrol', '1.4 Sportz Diesel'] },
      { name: 'Creta', years: [2018, 2021], variants: ['1.5 E Petrol', '1.5 S Diesel'] },
    ],
  },
  {
    brand: 'Tata',
    models: [
      { name: 'Nexon', years: [2019, 2023], variants: ['1.2 Revotron Petrol', '1.5 Revotorq Diesel'] },
      { name: 'Indica', years: [2012], variants: ['1.4 eV2 Diesel'] },
    ],
  },
  {
    brand: 'Mahindra',
    models: [
      { name: 'Scorpio', years: [2016, 2020], variants: ['2.2 mHawk S5 Diesel'] },
      { name: 'Bolero', years: [2017], variants: ['1.5 mHawk75 Diesel'] },
    ],
  },
  {
    brand: 'Toyota',
    models: [
      { name: 'Hilux', years: [2021], variants: ['2.8 GR-S Diesel'] },
      { name: 'Corolla', years: [2014], variants: ['1.8 Altis Petrol'] },
    ],
  },
  {
    brand: 'Honda',
    models: [
      { name: 'City', years: [2017, 2021], variants: ['1.5 V Petrol', '1.5 VX Diesel'] },
      { name: 'Amaze', years: [2019], variants: ['1.2 S Petrol'] },
    ],
  },
];

const CATEGORIES = [
  { id: 'brakes', name: 'Brakes', blurb: 'Pads, discs, drums, calipers, fluid' },
  { id: 'filters', name: 'Filters', blurb: 'Oil, air, fuel, cabin' },
  { id: 'suspension', name: 'Suspension & Steering', blurb: 'Shockers, bushes, links, arms' },
  { id: 'engine', name: 'Engine', blurb: 'Belts, gaskets, mounts, pumps' },
  { id: 'electrical', name: 'Electrical', blurb: 'Alternators, sensors, coils, bulbs' },
  { id: 'cooling', name: 'Cooling & AC', blurb: 'Radiators, fans, compressors' },
  { id: 'transmission', name: 'Clutch & Transmission', blurb: 'Clutch kits, bearings, cables' },
  { id: 'body', name: 'Body & Lighting', blurb: 'Mirrors, headlamps, bumpers, wipers' },
];

// name, category, brands available, base INR (rupees), weight kg, hs
const PART_TEMPLATES = [
  ['Front Brake Pad Set', 'brakes', ['Bosch', 'Brembo', 'TVS'], 1180, 1.2, '8708.30'],
  ['Rear Brake Shoe Set', 'brakes', ['Bosch', 'Rane'], 940, 1.6, '8708.30'],
  ['Front Brake Disc Rotor', 'brakes', ['Brembo', 'Bosch'], 2450, 4.8, '8708.30'],
  ['Brake Master Cylinder', 'brakes', ['Rane', 'Bosch'], 3120, 1.4, '8708.30'],
  ['Engine Oil Filter', 'filters', ['Bosch', 'Mann', 'Purolator'], 320, 0.35, '8421.23'],
  ['Air Filter Element', 'filters', ['Mann', 'Bosch'], 610, 0.5, '8421.31'],
  ['Fuel Filter Assembly', 'filters', ['Bosch', 'Mann'], 1340, 0.6, '8421.23'],
  ['Cabin AC Filter', 'filters', ['Mann', 'Valeo'], 480, 0.3, '8421.39'],
  ['Front Shock Absorber', 'suspension', ['Gabriel', 'Monroe'], 2680, 3.2, '8708.80'],
  ['Rear Shock Absorber', 'suspension', ['Gabriel', 'Monroe'], 2240, 2.9, '8708.80'],
  ['Lower Control Arm', 'suspension', ['Rane', 'TRW'], 3450, 4.1, '8708.80'],
  ['Stabiliser Link Rod', 'suspension', ['Rane', 'TRW'], 780, 0.7, '8708.80'],
  ['Tie Rod End', 'suspension', ['Rane', 'TRW'], 690, 0.5, '8708.94'],
  ['Timing Belt Kit', 'engine', ['Gates', 'Contitech'], 4180, 1.8, '4010.31'],
  ['Cylinder Head Gasket', 'engine', ['Victor Reinz', 'Elring'], 2260, 0.9, '8409.99'],
  ['Engine Mounting', 'engine', ['Anand', 'Rane'], 1490, 1.5, '8708.99'],
  ['Water Pump Assembly', 'engine', ['Gates', 'Bosch'], 2870, 2.2, '8413.30'],
  ['Alternator Assembly', 'electrical', ['Bosch', 'Denso'], 8940, 6.0, '8511.50'],
  ['Starter Motor', 'electrical', ['Bosch', 'Denso'], 7620, 5.4, '8511.40'],
  ['Ignition Coil', 'electrical', ['Bosch', 'Denso'], 1840, 0.6, '8511.30'],
  ['Oxygen Sensor', 'electrical', ['Bosch', 'Denso'], 3260, 0.3, '9027.10'],
  ['Headlamp Bulb Pair H4', 'electrical', ['Philips', 'Osram'], 540, 0.2, '8539.21'],
  ['Radiator Assembly', 'cooling', ['Behr', 'Denso'], 6480, 5.6, '8708.91'],
  ['Radiator Cooling Fan', 'cooling', ['Denso', 'Valeo'], 3940, 2.8, '8414.59'],
  ['AC Compressor', 'cooling', ['Denso', 'Valeo'], 12800, 7.2, '8414.30'],
  ['Thermostat Valve', 'cooling', ['Behr', 'Gates'], 720, 0.25, '8481.80'],
  ['Clutch Kit 3-Piece', 'transmission', ['Luk', 'Valeo'], 7240, 7.5, '8708.93'],
  ['Clutch Release Bearing', 'transmission', ['Luk', 'SKF'], 1380, 0.6, '8482.10'],
  ['Wheel Bearing Kit', 'transmission', ['SKF', 'NBC'], 1620, 1.1, '8482.10'],
  ['Side Rear View Mirror', 'body', ['Minda', 'Lumax'], 2180, 1.3, '8708.29'],
  ['Headlamp Assembly', 'body', ['Lumax', 'Minda'], 5860, 3.4, '8512.20'],
  ['Front Bumper Cover', 'body', ['Lumax', 'OEM'], 4720, 6.5, '8708.10'],
  ['Wiper Blade Pair', 'body', ['Bosch', 'Valeo'], 690, 0.4, '8512.90'],
  ['Tail Lamp Assembly', 'body', ['Lumax', 'Minda'], 3280, 1.9, '8512.20'],
];

function buildParts() {
  const parts = [];
  let n = 1000;
  for (const [name, category, brands, baseInr, weight, hs] of PART_TEMPLATES) {
    for (const brand of brands) {
      // Deterministic price variance per brand so listings look real, not uniform.
      const jitter = 1 + ((brand.length * 7) % 22) / 100 - 0.08;
      const priceInr = Math.round((baseInr * jitter) / 10) * 10;
      const id = `BM-${++n}`;
      parts.push({
        id,
        supplierId: id,
        slug: slug(`${brand}-${name}-${id}`),
        name,
        brand,
        category,
        // Hidden until boodmo confirms display rights — see brief §17.3
        partNumber: null,
        priceInr,
        stock: (n * 3) % 9,
        etaDays: 2 + (n % 4),
        weightKg: weight,
        hsCategory: hs,
        // Fits every vehicle in the mock set; real fitment comes from the supplier.
        fitsAll: true,
      });
    }
  }
  return parts;
}

const PARTS = buildParts();

module.exports = { VEHICLES, CATEGORIES, PARTS, slug };
