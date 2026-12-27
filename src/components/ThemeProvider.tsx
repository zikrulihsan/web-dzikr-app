'use client';

import React, { useEffect } from 'react';
import { useResolvedTheme } from '@/lib/useResolvedTheme';
import { useDzikrStore } from '@/store/dzikrStore';

interface ThemeProviderProps {
  children: React.ReactNode;
}

// Mirrors --background-color for each palette, used for the browser chrome.
const THEME_COLOR = {
  light: '#f3f0e8',
  dark: '#212121',
} as const;

const ThemeProvider: React.FC<ThemeProviderProps> = ({ children }) => {
  const resolved = useResolvedTheme();
  const preference = useDzikrStore((state) => state.settings.theme ?? 'auto');

  // Apply theme to document. On 'auto' the system preference is read here
  // directly: useResolvedTheme starts at 'light' until its own effect runs,
  // and applying that would flash the light palette over the dark one that
  // the inline script in layout.tsx already painted.
  useEffect(() => {
    // The embeddable widget picks its theme from the host app's URL options.
    if (document.documentElement.hasAttribute('data-theme-locked')) return;
    const theme =
      preference !== 'auto'
        ? preference
        : typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches
          ? 'dark'
          : 'light';
    document.documentElement.setAttribute('data-theme', theme);

    // Keep the browser/status bar in step with the chosen theme rather than
    // with the system preference, which may well differ from it.
    let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'theme-color';
      document.head.appendChild(meta);
    }
    meta.removeAttribute('media');
    meta.content = THEME_COLOR[theme];
  }, [preference, resolved]);

  return (
    <div style={{ 
      display: 'flex', 
      flexDirection: 'column', 
      height: '100vh',
      width: '100vw',
      overflow: 'hidden',
      backgroundColor: 'var(--background-color)',
      color: 'var(--text-primary)',
      transition: 'background-color 0.3s ease, color 0.3s ease'
    }}>
      {children}
    </div>
  );
};

export default ThemeProvider;
