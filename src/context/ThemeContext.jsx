import React, { createContext, useContext, useEffect, useState } from 'react';

const STORAGE_KEY = 'fieldtech_theme_v1';

// لوحات لون التطبيق (الأزرار، الشارات، التوهجات) — تُطبَّق كمتغيرات CSS
export const ACCENT_PALETTES = {
  emerald: { id: 'emerald', nameAr: 'أخضر زمردي', nameEn: 'Emerald', c400: '#34d399', c500: '#10b981', c600: '#059669', c700: '#047857', glow: '16, 185, 129', swatch: '#10b981' },
  indigo: { id: 'indigo', nameAr: 'نيلي', nameEn: 'Indigo', c400: '#818cf8', c500: '#6366f1', c600: '#4f46e5', c700: '#4338ca', glow: '99, 102, 241', swatch: '#6366f1' },
  sky: { id: 'sky', nameAr: 'سماوي', nameEn: 'Sky Blue', c400: '#38bdf8', c500: '#0ea5e9', c600: '#0284c7', c700: '#0369a1', glow: '14, 165, 233', swatch: '#0ea5e9' },
  rose: { id: 'rose', nameAr: 'وردي', nameEn: 'Rose', c400: '#fb7185', c500: '#f43f5e', c600: '#e11d48', c700: '#be123c', glow: '244, 63, 94', swatch: '#f43f5e' },
  amber: { id: 'amber', nameAr: 'كهرماني', nameEn: 'Amber', c400: '#fbbf24', c500: '#f59e0b', c600: '#d97706', c700: '#b45309', glow: '245, 158, 11', swatch: '#f59e0b' },
  violet: { id: 'violet', nameAr: 'بنفسجي', nameEn: 'Violet', c400: '#a78bfa', c500: '#8b5cf6', c600: '#7c3aed', c700: '#6d28d9', glow: '139, 92, 246', swatch: '#8b5cf6' },
  teal: { id: 'teal', nameAr: 'فيروزي', nameEn: 'Teal', c400: '#2dd4bf', c500: '#14b8a6', c600: '#0d9488', c700: '#0f766e', glow: '20, 184, 166', swatch: '#14b8a6' },
  orange: { id: 'orange', nameAr: 'برتقالي', nameEn: 'Orange', c400: '#fb923c', c500: '#f97316', c600: '#ea580c', c700: '#c2410c', glow: '249, 115, 22', swatch: '#f97316' },
};

// ألوان الكرات/النقاط المتحركة في الخلفية — كل خيار مجموعة من 3 ألوان جذابة
export const ORB_THEMES = {
  auroraNight: { id: 'auroraNight', nameAr: 'ليالي الشفق', nameEn: 'Aurora Night', colors: ['#10b981', '#6366f1', '#14b8a6'] },
  sunset: { id: 'sunset', nameAr: 'غروب', nameEn: 'Sunset', colors: ['#f97316', '#f43f5e', '#fbbf24'] },
  ocean: { id: 'ocean', nameAr: 'المحيط', nameEn: 'Ocean', colors: ['#0ea5e9', '#14b8a6', '#6366f1'] },
  purpleHaze: { id: 'purpleHaze', nameAr: 'ضباب بنفسجي', nameEn: 'Purple Haze', colors: ['#8b5cf6', '#ec4899', '#6366f1'] },
  cyber: { id: 'cyber', nameAr: 'سايبر', nameEn: 'Cyberpunk', colors: ['#22d3ee', '#ec4899', '#a3e635'] },
  candy: { id: 'candy', nameAr: 'حلوى', nameEn: 'Candy', colors: ['#fb7185', '#38bdf8', '#facc15'] },
};

const DEFAULTS = { accentId: 'emerald', orbThemeId: 'auroraNight' };

const ThemeContext = createContext(null);

export const ThemeProvider = ({ children }) => {
  const [settings, setSettings] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return { ...DEFAULTS, ...JSON.parse(raw) };
    } catch (e) {
      /* تجاهل */
    }
    return DEFAULTS;
  });

  const accent = ACCENT_PALETTES[settings.accentId] || ACCENT_PALETTES.emerald;
  const orbTheme = ORB_THEMES[settings.orbThemeId] || ORB_THEMES.auroraNight;

  useEffect(() => {
    const root = document.documentElement.style;
    root.setProperty('--accent-400', accent.c400);
    root.setProperty('--accent-500', accent.c500);
    root.setProperty('--accent-600', accent.c600);
    root.setProperty('--accent-700', accent.c700);
    root.setProperty('--accent-glow', accent.glow);
    orbTheme.colors.forEach((color, i) => {
      root.setProperty(`--orb-${i + 1}`, color);
    });
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  }, [settings, accent, orbTheme]);

  const setAccent = (accentId) => setSettings((prev) => ({ ...prev, accentId }));
  const setOrbTheme = (orbThemeId) => setSettings((prev) => ({ ...prev, orbThemeId }));

  return (
    <ThemeContext.Provider
      value={{ accent, orbTheme, accentId: settings.accentId, orbThemeId: settings.orbThemeId, setAccent, setOrbTheme }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
};
