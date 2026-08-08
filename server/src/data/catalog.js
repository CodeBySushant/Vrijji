// Seeded stand-in for the boodmo catalogue.
// Shapes match the CatalogProvider contract exactly, so swapping in the real
// supplier changes one import and nothing else.

const slug = (s) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

// Carmakers matching boodmo's India catalogue. `popular` drives the grouped
// dropdown — the fifteen makers that cover most of the Nepal market sit at the
// top, everything else falls into the alphabetical list below them.
const VEHICLES = [
  { brand: 'Maruti', popular: true, models: [
    { name: 'Swift', years: [2014, 2018, 2022], variants: ['1.2 VXi Petrol', '1.3 VDi Diesel'] },
    { name: 'Alto 800', years: [2015, 2019], variants: ['0.8 LXi Petrol'] },
    { name: 'Alto K10', years: [2016, 2022], variants: ['1.0 VXi Petrol'] },
    { name: 'WagonR', years: [2016, 2020], variants: ['1.0 LXi Petrol', '1.2 VXi Petrol'] },
    { name: 'Baleno', years: [2017, 2022], variants: ['1.2 Delta Petrol', '1.2 Zeta Petrol'] },
    { name: 'Dzire', years: [2015, 2021], variants: ['1.2 VXi Petrol', '1.3 VDi Diesel'] },
    { name: 'Ertiga', years: [2018, 2022], variants: ['1.5 VXi Petrol'] },
    { name: 'Vitara Brezza', years: [2018, 2022], variants: ['1.5 VDi Diesel', '1.5 VXi Petrol'] },
    { name: 'Celerio', years: [2017, 2021], variants: ['1.0 VXi Petrol'] },
    { name: 'Eeco', years: [2016, 2021], variants: ['1.2 5-Seater Petrol'] },
  ] },
  { brand: 'Hyundai', popular: true, models: [
    { name: 'i10', years: [2013, 2017], variants: ['1.1 Magna Petrol'] },
    { name: 'Grand i10', years: [2016, 2020], variants: ['1.2 Sportz Petrol'] },
    { name: 'i20', years: [2015, 2020], variants: ['1.2 Magna Petrol', '1.4 Sportz Diesel'] },
    { name: 'Creta', years: [2018, 2021], variants: ['1.5 E Petrol', '1.5 S Diesel'] },
    { name: 'Venue', years: [2019, 2022], variants: ['1.0 S Petrol', '1.5 S Diesel'] },
    { name: 'Verna', years: [2017, 2021], variants: ['1.6 SX Petrol', '1.6 SX Diesel'] },
    { name: 'Santro', years: [2019], variants: ['1.1 Magna Petrol'] },
    { name: 'Accent', years: [2012], variants: ['1.5 GLS Petrol'] },
  ] },
  { brand: 'Tata', popular: true, models: [
    { name: 'Nexon', years: [2019, 2023], variants: ['1.2 Revotron Petrol', '1.5 Revotorq Diesel'] },
    { name: 'Tiago', years: [2017, 2021], variants: ['1.2 XZ Petrol'] },
    { name: 'Tigor', years: [2018, 2022], variants: ['1.2 XZ Petrol'] },
    { name: 'Harrier', years: [2019, 2022], variants: ['2.0 XZ Diesel'] },
    { name: 'Safari', years: [2015, 2021], variants: ['2.2 Storme Diesel', '2.0 XZ Diesel'] },
    { name: 'Indica', years: [2012], variants: ['1.4 eV2 Diesel'] },
    { name: 'Sumo', years: [2014], variants: ['2.0 Gold Diesel'] },
  ] },
  { brand: 'Mahindra', popular: true, models: [
    { name: 'Scorpio', years: [2016, 2020], variants: ['2.2 mHawk S5 Diesel'] },
    { name: 'Bolero', years: [2017, 2021], variants: ['1.5 mHawk75 Diesel'] },
    { name: 'XUV500', years: [2016, 2020], variants: ['2.2 W8 Diesel'] },
    { name: 'XUV300', years: [2019, 2022], variants: ['1.2 W6 Petrol', '1.5 W6 Diesel'] },
    { name: 'Thar', years: [2018, 2021], variants: ['2.2 LX Diesel'] },
    { name: 'Marazzo', years: [2019], variants: ['1.5 M4 Diesel'] },
  ] },
  { brand: 'Toyota', popular: true, models: [
    { name: 'Hilux', years: [2021, 2023], variants: ['2.8 GR-S Diesel'] },
    { name: 'Corolla', years: [2014], variants: ['1.8 Altis Petrol'] },
    { name: 'Innova Crysta', years: [2017, 2021], variants: ['2.4 GX Diesel'] },
    { name: 'Fortuner', years: [2018, 2022], variants: ['2.8 4x2 Diesel'] },
    { name: 'Land Cruiser Prado', years: [2016], variants: ['2.8 VX Diesel'] },
    { name: 'Etios', years: [2015], variants: ['1.5 G Petrol'] },
  ] },
  { brand: 'Honda', popular: true, models: [
    { name: 'City', years: [2017, 2021], variants: ['1.5 V Petrol', '1.5 VX Diesel'] },
    { name: 'Amaze', years: [2019, 2022], variants: ['1.2 S Petrol'] },
    { name: 'Jazz', years: [2016, 2020], variants: ['1.2 V Petrol'] },
    { name: 'WR-V', years: [2018, 2021], variants: ['1.2 S Petrol', '1.5 S Diesel'] },
    { name: 'CR-V', years: [2015, 2019], variants: ['2.0 AT Petrol'] },
    { name: 'Civic', years: [2019], variants: ['1.8 V Petrol'] },
  ] },
  { brand: 'Kia', popular: true, models: [
    { name: 'Seltos', years: [2020, 2023], variants: ['1.5 HTK Petrol', '1.5 HTK Diesel'] },
    { name: 'Sonet', years: [2021, 2023], variants: ['1.2 HTE Petrol', '1.5 HTK Diesel'] },
    { name: 'Carens', years: [2022], variants: ['1.5 Premium Petrol'] },
  ] },
  { brand: 'Nissan', popular: true, models: [
    { name: 'Magnite', years: [2021, 2023], variants: ['1.0 XL Petrol'] },
    { name: 'Sunny', years: [2014], variants: ['1.5 XL Petrol'] },
    { name: 'Terrano', years: [2016], variants: ['1.5 XL Diesel'] },
    { name: 'Micra', years: [2015], variants: ['1.2 XL Petrol'] },
  ] },
  { brand: 'Ford', popular: true, models: [
    { name: 'EcoSport', years: [2016, 2020], variants: ['1.5 Titanium Petrol', '1.5 Titanium Diesel'] },
    { name: 'Figo', years: [2015, 2019], variants: ['1.2 Titanium Petrol'] },
    { name: 'Endeavour', years: [2018], variants: ['2.2 Titanium Diesel'] },
    { name: 'Fiesta', years: [2013], variants: ['1.5 Titanium Diesel'] },
  ] },
  { brand: 'VW', popular: true, models: [
    { name: 'Polo', years: [2016, 2020], variants: ['1.0 Comfortline Petrol', '1.5 Highline Diesel'] },
    { name: 'Vento', years: [2017, 2021], variants: ['1.0 Highline Petrol'] },
    { name: 'Ameo', years: [2018], variants: ['1.5 Highline Diesel'] },
    { name: 'Taigun', years: [2022], variants: ['1.0 Comfortline Petrol'] },
  ] },
  { brand: 'Skoda', popular: true, models: [
    { name: 'Rapid', years: [2016, 2020], variants: ['1.6 Ambition Petrol', '1.5 Style Diesel'] },
    { name: 'Octavia', years: [2017, 2021], variants: ['1.8 Style Petrol'] },
    { name: 'Kushaq', years: [2022], variants: ['1.0 Ambition Petrol'] },
    { name: 'Superb', years: [2018], variants: ['1.8 Style Petrol'] },
  ] },
  { brand: 'Renault', popular: true, models: [
    { name: 'Kwid', years: [2017, 2021], variants: ['0.8 RXT Petrol', '1.0 RXT Petrol'] },
    { name: 'Duster', years: [2016, 2020], variants: ['1.5 RXZ Diesel'] },
    { name: 'Triber', years: [2020, 2022], variants: ['1.0 RXT Petrol'] },
    { name: 'Kiger', years: [2022], variants: ['1.0 RXT Petrol'] },
  ] },
  { brand: 'Chevrolet', popular: true, models: [
    { name: 'Beat', years: [2014, 2017], variants: ['1.2 LT Petrol', '1.0 LT Diesel'] },
    { name: 'Cruze', years: [2015], variants: ['2.0 LTZ Diesel'] },
    { name: 'Spark', years: [2012], variants: ['1.0 LT Petrol'] },
    { name: 'Tavera', years: [2015], variants: ['2.5 Neo Diesel'] },
  ] },
  { brand: 'Fiat', popular: true, models: [
    { name: 'Punto', years: [2014, 2017], variants: ['1.3 Emotion Diesel'] },
    { name: 'Linea', years: [2013], variants: ['1.3 Emotion Diesel'] },
  ] },
  { brand: 'Mahindra Commercial', popular: true, models: [
    { name: 'Bolero Pik-Up', years: [2018, 2022], variants: ['2.5 m2DiCR Diesel'] },
    { name: 'Supro', years: [2019], variants: ['0.9 Maxitruck Diesel'] },
    { name: 'Jeeto', years: [2020], variants: ['0.6 Diesel'] },
  ] },

  { brand: 'Ashok Leyland', models: [
    { name: 'Dost', years: [2018, 2021], variants: ['1.5 LS Diesel'] },
    { name: 'Bada Dost', years: [2021], variants: ['1.5 i3 Diesel'] },
  ] },
  { brand: 'Audi', models: [
    { name: 'A4', years: [2017, 2021], variants: ['2.0 TFSI Petrol'] },
    { name: 'Q3', years: [2018, 2022], variants: ['2.0 TDI Diesel'] },
    { name: 'Q5', years: [2019], variants: ['2.0 TFSI Petrol'] },
  ] },
  { brand: 'BMW', models: [
    { name: '3 Series', years: [2017, 2021], variants: ['320d Diesel'] },
    { name: '5 Series', years: [2018], variants: ['530i Petrol'] },
    { name: 'X1', years: [2019, 2022], variants: ['sDrive20d Diesel'] },
  ] },
  { brand: 'BYD', models: [
    { name: 'Atto 3', years: [2023], variants: ['Electric'] },
    { name: 'e6', years: [2022], variants: ['Electric'] },
  ] },
  { brand: 'Citroen', models: [
    { name: 'C3', years: [2022], variants: ['1.2 Feel Petrol'] },
    { name: 'C5 Aircross', years: [2021], variants: ['2.0 Shine Diesel'] },
  ] },
  { brand: 'Daewoo', models: [
    { name: 'Matiz', years: [2004], variants: ['0.8 SD Petrol'] },
    { name: 'Cielo', years: [2000], variants: ['1.5 GLE Petrol'] },
  ] },
  { brand: 'Datsun', models: [
    { name: 'GO', years: [2016, 2020], variants: ['1.2 T Petrol'] },
    { name: 'redi-GO', years: [2018, 2021], variants: ['0.8 T Petrol'] },
  ] },
  { brand: 'Force', models: [
    { name: 'Traveller', years: [2018, 2022], variants: ['2.6 Diesel'] },
    { name: 'Gurkha', years: [2021], variants: ['2.6 Diesel'] },
  ] },
  { brand: 'Hindustan Motors', models: [
    { name: 'Ambassador', years: [2013], variants: ['1.5 Diesel'] },
  ] },
  { brand: 'ICML', models: [
    { name: 'Extreme', years: [2014], variants: ['2.0 Diesel'] },
  ] },
  { brand: 'Isuzu', models: [
    { name: 'D-Max V-Cross', years: [2019, 2022], variants: ['1.9 Z Diesel'] },
    { name: 'MU-X', years: [2020], variants: ['3.0 Diesel'] },
  ] },
  { brand: 'Jaguar', models: [
    { name: 'XF', years: [2018], variants: ['2.0 Portfolio Diesel'] },
    { name: 'F-Pace', years: [2019], variants: ['2.0 Prestige Diesel'] },
  ] },
  { brand: 'Jeep', models: [
    { name: 'Compass', years: [2019, 2022], variants: ['2.0 Longitude Diesel'] },
    { name: 'Wrangler', years: [2021], variants: ['2.0 Unlimited Petrol'] },
  ] },
  { brand: 'Land Rover', models: [
    { name: 'Discovery Sport', years: [2018], variants: ['2.0 SE Diesel'] },
    { name: 'Range Rover Evoque', years: [2020], variants: ['2.0 SE Diesel'] },
  ] },
  { brand: 'Lexus', models: [
    { name: 'ES', years: [2020], variants: ['300h Hybrid'] },
    { name: 'NX', years: [2021], variants: ['300h Hybrid'] },
  ] },
  { brand: 'Mercedes-Benz', models: [
    { name: 'C-Class', years: [2018, 2021], variants: ['C220d Diesel'] },
    { name: 'E-Class', years: [2019], variants: ['E220d Diesel'] },
    { name: 'GLC', years: [2020], variants: ['220d Diesel'] },
  ] },
  { brand: 'Mini', models: [
    { name: 'Cooper', years: [2019], variants: ['1.5 S Petrol'] },
    { name: 'Countryman', years: [2020], variants: ['2.0 Cooper S Petrol'] },
  ] },
  { brand: 'Mitsubishi', models: [
    { name: 'Pajero Sport', years: [2016], variants: ['2.5 Diesel'] },
    { name: 'Outlander', years: [2018], variants: ['2.4 Petrol'] },
  ] },
  { brand: 'Morris Garages', models: [
    { name: 'Hector', years: [2020, 2022], variants: ['1.5 Style Petrol', '2.0 Sharp Diesel'] },
    { name: 'Astor', years: [2022], variants: ['1.5 Style Petrol'] },
    { name: 'ZS EV', years: [2022], variants: ['Electric'] },
  ] },
  { brand: 'Opel', models: [
    { name: 'Corsa', years: [2005], variants: ['1.6 Petrol'] },
    { name: 'Astra', years: [2003], variants: ['1.6 Petrol'] },
  ] },
  { brand: 'Porsche', models: [
    { name: 'Cayenne', years: [2019], variants: ['3.0 Petrol'] },
    { name: 'Macan', years: [2020], variants: ['2.0 Petrol'] },
  ] },
  { brand: 'Premier', models: [
    { name: 'Rio', years: [2012], variants: ['1.5 Diesel'] },
    { name: 'Padmini', years: [2000], variants: ['1.1 Petrol'] },
  ] },
  { brand: 'Tata Commercial', models: [
    { name: 'Ace', years: [2018, 2022], variants: ['0.7 Gold Diesel'] },
    { name: 'Intra', years: [2021], variants: ['1.4 V10 Diesel'] },
    { name: 'Winger', years: [2019], variants: ['2.2 Diesel'] },
  ] },
  { brand: 'Volvo', models: [
    { name: 'XC60', years: [2020], variants: ['2.0 Inscription Diesel'] },
    { name: 'XC90', years: [2019], variants: ['2.0 Inscription Diesel'] },
    { name: 'S60', years: [2021], variants: ['2.0 Inscription Petrol'] },
  ] },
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
