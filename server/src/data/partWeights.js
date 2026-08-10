/**
 * Estimated shipping weights per part.
 *
 * The boodmo API returns no weight and no dimensions — confirmed against the
 * OpenAPI spec, where PartInfo carries mrp, hsn, gst and packQty but nothing
 * physical. Air and courier freight are billed per kilogram, so freight cannot
 * be quoted at all without an estimate. That makes this table part of the
 * pricing path rather than a nice-to-have (section 5.2 anticipated it).
 *
 * MATCHING ORDER MATTERS. boodmo gives every part a `class` ("Nut", "Gasket",
 * "Brake Pad") which is precise, and a free-text name which is not. A part
 * called "NUT,RR BUMPER SIDE" is a nut weighing grams, but its name contains
 * the word "bumper". Matching the name first estimated it at 8kg — off by
 * roughly two hundred times, straight into the freight calculation.
 *
 * So: class first, then group, and only then the name. Within each field the
 * longest matching term wins, so "brake pad" beats "brake" and "timing belt
 * kit" beats "belt".
 *
 * These are informed estimates, not measurements. The hub weigh-in screen
 * records actuals and flags variance past 20%; the honest path is to correct
 * these from real parcels over the first weeks.
 */

const DEFAULT_KG = 1.5;

// term -> kg. Order is irrelevant: the longest match wins.
const WEIGHTS = {
  // Fasteners and small hardware — the class name is what saves us here.
  nut: 0.05, bolt: 0.08, screw: 0.05, washer: 0.02, clip: 0.03, clamp: 0.12,
  'retainer': 0.05, 'grommet': 0.03, 'plug': 0.1, 'stud': 0.08, 'rivet': 0.02,
  pin: 0.06, 'circlip': 0.02, 'spacer': 0.08, bush: 0.15, 'bushing': 0.15,

  // Seals and gaskets
  gasket: 0.15, seal: 0.12, 'o-ring': 0.02, 'oil seal': 0.1,
  'gasket set': 0.6, 'gasket kit': 0.6,

  // Filters
  'oil filter': 0.35, 'air filter': 0.6, 'fuel filter': 0.4,
  'cabin filter': 0.3, 'ac filter': 0.3, 'transmission filter': 0.4,
  filter: 0.5,

  // Electrical, small
  'spark plug': 0.08, 'glow plug': 0.1, sensor: 0.25, switch: 0.2,
  relay: 0.12, fuse: 0.02, bulb: 0.12, 'wiper blade': 0.35,
  cable: 0.5, wire: 0.4, 'wiring harness': 2.5, ecu: 0.8, horn: 0.7,
  'ignition coil': 0.6,

  // Electrical, heavy
  alternator: 6.0, 'starter motor': 5.5, starter: 5.5, battery: 14.0,
  'ac compressor': 7.0, compressor: 7.0, 'window motor': 1.8,

  // Brakes
  'brake pad': 1.3, 'brake shoe': 1.6, 'brake disc': 5.0, 'brake rotor': 5.0,
  'brake drum': 6.0, 'brake caliper': 3.5, 'brake hose': 0.3,
  'brake fluid': 1.1, 'master cylinder': 1.5, 'wheel cylinder': 0.6,

  // Engine
  'timing belt': 0.5, 'timing belt kit': 2.2, 'timing chain': 1.2,
  'timing chain kit': 2.6, 'v-belt': 0.35, belt: 0.5,
  'water pump': 2.0, 'fuel pump': 1.6, 'oil pump': 2.2,
  'cylinder head': 10.0, piston: 0.9, 'piston ring': 0.2,
  'connecting rod': 1.2, valve: 0.15, camshaft: 5.0, crankshaft: 14.0,
  turbocharger: 6.0, 'engine mounting': 1.4, 'engine oil': 3.6,

  // Cooling
  radiator: 6.5, condenser: 5.0, intercooler: 4.5, thermostat: 0.25,
  'radiator hose': 0.4, 'radiator fan': 2.2, coolant: 3.6,
  'expansion tank': 0.6,

  // Transmission
  'clutch kit': 7.5, 'clutch plate': 2.6, 'clutch cover': 3.2,
  'release bearing': 0.5, flywheel: 8.0, gearbox: 32.0,
  differential: 18.0, 'drive shaft': 9.0, 'cv joint': 2.4, axle: 12.0,

  // Suspension and steering
  'shock absorber': 3.2, strut: 4.2, 'coil spring': 3.4, 'leaf spring': 11.0,
  'suspension arm': 3.0, 'control arm': 3.0, 'ball joint': 0.6,
  'tie rod': 0.8, 'steering rack': 7.0, 'wheel bearing': 1.2,
  'wheel hub': 3.0, 'stabilizer link': 0.4,

  // Body, glass and lighting
  bumper: 8.0, bonnet: 12.0, hood: 12.0, tailgate: 14.0, fender: 5.0,
  'door panel': 9.0, mirror: 1.2, 'wing mirror': 1.2, grille: 1.8,
  headlamp: 3.0, headlight: 3.0, 'tail lamp': 1.8, 'fog lamp': 0.9,
  windscreen: 12.0, windshield: 12.0, glass: 7.0, seat: 9.0,
  'wheel rim': 8.5, 'alloy wheel': 9.0, 'floor mat': 2.5, 'mud flap': 0.5,

  // Exhaust
  'exhaust pipe': 4.5, silencer: 5.5, muffler: 5.5, 'catalytic converter': 4.0,

  // Fluids sold by the litre
  'brake oil': 1.1, lubricant: 3.6, grease: 0.6, coolant: 3.6,
};

// Longest terms first so specific beats generic.
const TERMS = Object.keys(WEIGHTS).sort((a, b) => b.length - a.length);

function matchIn(text) {
  if (!text) return null;
  const h = String(text).toLowerCase();
  for (const term of TERMS) {
    if (h.includes(term)) return WEIGHTS[term];
  }
  return null;
}

/**
 * Best-guess weight in kg for ONE unit. `packQty` is applied by the caller.
 *
 * className is trusted first because it is boodmo's own classification; the
 * free-text name is consulted last precisely because it mentions neighbouring
 * components ("NUT, RR BUMPER SIDE").
 */
function estimateWeightKg({ className, groupName, name } = {}) {
  return (
    matchIn(className) ??
    matchIn(groupName) ??
    matchIn(name) ??
    DEFAULT_KG
  );
}

module.exports = { estimateWeightKg, DEFAULT_KG, WEIGHTS };
