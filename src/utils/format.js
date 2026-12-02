export const fmtPct = (v) => (v === null || v === undefined ? 'N/A' : `${v}%`);
export const fmtNum = (v, suffix = '') => (v === null || v === undefined ? 'N/A' : `${v}${suffix}`);

export function pctClass(value, threshold) {
  if (value === null || value === undefined) return 'text-body-secondary';
  return value < threshold ? 'pct-risk' : 'pct-ok';
}

export function fmtDateTime(iso) {
  try {
    return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  } catch {
    return iso;
  }
}

export function initials(name = '') {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}
