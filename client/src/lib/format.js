export const npr = (n) => 'Rs ' + Math.round(Number(n) || 0).toLocaleString('en-IN');

// Mode ids only. Labels come from the i18n layer (useI18n().modes) so they
// switch language with everything else.
export const MODE_IDS = ['AIR', 'COURIER', 'ROAD'];
