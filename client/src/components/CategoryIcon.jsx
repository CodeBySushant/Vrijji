/* Category icons.
 *
 * Drawn rather than sourced. Two reasons: boodmo's own category art is their
 * intellectual property and §19 of the brief is explicit that Vrijji must not
 * carry their visual identity into a partnership meeting; and hotlinking stock
 * art means a demo that breaks when the network does.
 *
 * Line-art at a 1.5px stroke, inheriting currentColor so a card can tint the
 * whole icon on hover without a second asset.
 */

const PATHS = {
  brakes: (
    <>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 4v2.4M12 17.6V20M4 12h2.4M17.6 12H20" />
      <path d="M18.4 6.6 16.7 8.3M7.3 15.7l-1.7 1.7M5.6 6.6l1.7 1.7M16.7 15.7l1.7 1.7" />
    </>
  ),
  filters: (
    <>
      <path d="M5 5h14l-5.2 6.2V19l-3.6-2v-5.8Z" />
      <path d="M8.2 8.2h7.6" />
    </>
  ),
  suspension: (
    <>
      <path d="M12 3v3" />
      <path d="M12 18v3" />
      <path d="M8.4 6.6h7.2" />
      <path d="M8.4 17.4h7.2" />
      <path d="M9 8.4h6M9 10.6h6M9 12.8h6M9 15h6" />
    </>
  ),
  engine: (
    <>
      <path d="M4 10h2.4V7.6h4.2V10h3.2l2.6 2.6H20v4.8h-2.6L14.8 20H6.4l-2.4-2.4Z" />
      <path d="M8.6 4.6h4.8" />
    </>
  ),
  electrical: (
    <>
      <path d="M13.2 3 6 13.4h5L9.8 21 18 10.2h-5.2Z" />
    </>
  ),
  cooling: (
    <>
      <rect x="4" y="5.5" width="16" height="13" rx="1.6" />
      <path d="M8.2 5.5v13M12 5.5v13M15.8 5.5v13" />
      <path d="M4 9.5h16M4 14.5h16" />
    </>
  ),
  transmission: (
    <>
      <circle cx="12" cy="12" r="7.4" />
      <circle cx="12" cy="12" r="2.6" />
      <path d="M12 4.6v3M12 16.4v3M4.6 12h3M16.4 12h3" />
    </>
  ),
  body: (
    <>
      <path d="M3.4 14.4h17.2v3.2H3.4Z" />
      <path d="M5.4 14.4 7.6 8.6h8.8l2.2 5.8" />
      <circle cx="7.6" cy="17.6" r="1.9" />
      <circle cx="16.4" cy="17.6" r="1.9" />
    </>
  ),
};

// Anything the supplier sends that we have not drawn yet falls back to a
// neutral box rather than rendering an empty card.
const FALLBACK = (
  <>
    <rect x="4" y="4" width="16" height="16" rx="2" />
    <path d="M9 12h6" />
  </>
);

// Supplier categories have numeric ids, so when the id is not one of our own
// slugs the icon is chosen from the category name instead of falling through to
// the neutral box for every tile.
const NAME_HINTS = [
  ['brakes', ['brake']],
  ['filters', ['filter']],
  ['suspension', ['suspension', 'steering', 'shock', 'spring', 'axle', 'wheel']],
  ['electrical', ['electric', 'light', 'lamp', 'ignition', 'battery', 'sensor', 'starter', 'wiring']],
  ['cooling', ['cooling', 'radiator', 'coolant', 'air condition', 'heating', 'thermostat']],
  ['transmission', ['transmission', 'clutch', 'gearbox', 'drive', 'differential']],
  ['body', ['body', 'bumper', 'door', 'mirror', 'glass', 'windscreen', 'wiper', 'interior', 'exterior', 'accessor']],
  ['engine', ['engine', 'belt', 'gasket', 'oil', 'fuel', 'exhaust', 'maintenance', 'service', 'cable']],
];

function resolveKey(id, name) {
  if (PATHS[id]) return id;
  const hay = String(name || '').toLowerCase();
  for (const [key, needles] of NAME_HINTS) {
    if (needles.some((n) => hay.includes(n))) return key;
  }
  return null;
}

export default function CategoryIcon({ id, name, size = 40 }) {
  const key = resolveKey(id, name);
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[key] || FALLBACK}
    </svg>
  );
}
