/* eslint-disable react-refresh/only-export-components -- context files export a provider and its hook */
import { createContext, useCallback, useContext, useEffect, useState } from 'react';

const ThemeContext = createContext(null);

function initialTheme() {
  try {
    const saved = localStorage.getItem('chd-theme');
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    /* storage blocked */
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-bs-theme', theme);
  return theme;
}

export function ThemeProvider({ children }) {
  // The attribute is set before React re-renders, so components that read
  // CSS colours during render (the charts) always see the new theme.
  const [theme, setTheme] = useState(() => applyTheme(initialTheme()));
  useEffect(() => {
    try {
      localStorage.setItem('chd-theme', theme); // interface preference only
    } catch {
      /* ignore */
    }
  }, [theme]);
  const toggle = useCallback(() => setTheme((t) => applyTheme(t === 'dark' ? 'light' : 'dark')), []);
  return <ThemeContext.Provider value={{ theme, toggle }}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
