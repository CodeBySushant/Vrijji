/* Mode icons — plane, van, truck.
 *
 * Drawn to the same 1.5px line weight as CategoryIcon so the hero strip reads
 * as one family rather than as icons borrowed from somewhere else. They inherit
 * currentColor, which lets the strip tint on hover without a second asset.
 */

const PATHS = {
  AIR: (
    <path d="M2.5 12.5 21 5.5l-3.4 7.2 1.6 5.8-3.1-1.1-2.6 2.6-1.4-4.2-9.6-2.3Z" />
  ),
  COURIER: (
    <>
      <path d="M2.5 6.5h10v9h-10z" />
      <path d="M12.5 9.5h4l3 3v3h-7z" />
      <circle cx="6.5" cy="17.5" r="1.8" />
      <circle cx="16.5" cy="17.5" r="1.8" />
    </>
  ),
  ROAD: (
    <>
      <path d="M1.8 5.5h12v10h-12z" />
      <path d="M13.8 8.5h3.6l3.8 3.6v3.4h-7.4z" />
      <circle cx="6" cy="17.6" r="1.9" />
      <circle cx="17" cy="17.6" r="1.9" />
      <path d="M4.4 8.8h6.6M4.4 11.6h6.6" />
    </>
  ),
};

export default function ModeIcon({ id, size = 20 }) {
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
      {PATHS[id] || PATHS.ROAD}
    </svg>
  );
}
