import { createContext, useContext, useState, useEffect, type ReactNode } from 'react';

type ThemeContextType = {
  theme: string;
  setTheme: (t: string) => void;
  ghostMode: boolean;
  setGhostMode: (v: boolean) => void;
};

const ThemeContext = createContext<ThemeContextType>({
  theme: 'dark-gold',
  setTheme: () => {},
  ghostMode: false,
  setGhostMode: () => {},
});

const THEME_CLASS_MAP: Record<string, string> = {
  'dark-gold': '',
  'neon': 'theme-neon',
  'embossed-gold': 'theme-embossed-gold',
  'royal-gold': 'theme-royal-gold',
};

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<string>('dark-gold');
  const [ghostMode, setGhostModeState] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem('bloodline-theme');
    if (saved) setThemeState(saved);
    const savedGhost = localStorage.getItem('bloodline-ghost-mode');
    if (savedGhost === 'true') setGhostModeState(true);
  }, []);

  const setTheme = (t: string) => {
    setThemeState(t);
    localStorage.setItem('bloodline-theme', t);
  };

  const setGhostMode = (v: boolean) => {
    setGhostModeState(v);
    localStorage.setItem('bloodline-ghost-mode', String(v));
  };

  useEffect(() => {
    const root = document.documentElement;
    Object.values(THEME_CLASS_MAP).forEach((cls) => cls && root.classList.remove(cls));
    const cls = THEME_CLASS_MAP[theme];
    if (cls) root.classList.add(cls);
  }, [theme]);

  return (
    <ThemeContext.Provider value={{ theme, setTheme, ghostMode, setGhostMode }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
