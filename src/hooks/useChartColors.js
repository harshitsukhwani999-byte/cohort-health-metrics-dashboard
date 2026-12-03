import { useMemo } from 'react';
import { useTheme } from '../context/ThemeContext.jsx';

function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

// Chart colours come from the CSS tokens in index.css, so charts follow the
// light/dark theme. The theme attribute is set before re-render, so reading
// the variables during render is safe.
export function useChartColors() {
  const { theme } = useTheme();
  return useMemo(
    () => ({
      theme,
      ok: cssVar('--chd-ok'),
      risk: cssVar('--chd-risk'),
      warn: cssVar('--chd-warn'),
      evaluation: cssVar('--chd-eval'),
      viva: cssVar('--chd-viva'),
      neutral: cssVar('--chd-neutral'),
      text: cssVar('--bs-body-color'),
      muted: cssVar('--bs-secondary-color'),
      grid: cssVar('--bs-border-color-translucent'),
      surface: cssVar('--bs-body-bg'),
    }),
    [theme],
  );
}

// "#4f46e5" + 0.3 -> "rgba(79, 70, 229, 0.3)"
export function withAlpha(hex, alpha) {
  const h = hex.replace('#', '');
  if (h.length !== 6) return hex;
  const n = parseInt(h, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}
