import type { DzikrPeriod } from '@/data/dzikrData';

export type WidgetTheme = 'light' | 'dark' | 'auto';

export interface WidgetConfig {
  theme: WidgetTheme;
  period: DzikrPeriod | 'auto';
  /** Six-digit hex without the '#', or null for the app's own green. */
  accent: string | null;
  showTranslation: boolean;
  showLatin: boolean;
}

export const defaultWidgetConfig: WidgetConfig = {
  theme: 'auto',
  period: 'auto',
  accent: null,
  showTranslation: true,
  showLatin: false,
};

const HEX = /^[0-9a-f]{6}$/i;

/** Reads the options a host app puts on the iframe URL (see public/widget.js). */
export function parseWidgetConfig(search: string): WidgetConfig {
  const params = new URLSearchParams(search);
  const theme = params.get('theme');
  const period = params.get('period');
  const accent = params.get('accent')?.replace(/^#/, '') ?? '';
  return {
    theme: theme === 'light' || theme === 'dark' ? theme : 'auto',
    period: period === 'pagi' || period === 'petang' ? period : 'auto',
    accent: HEX.test(accent) ? accent.toLowerCase() : null,
    showTranslation: params.get('terjemah') !== '0',
    showLatin: params.get('latin') === '1',
  };
}

/** The query string for a config, leaving out anything at its default. */
export function widgetQuery(config: WidgetConfig): string {
  const params = new URLSearchParams();
  if (config.theme !== 'auto') params.set('theme', config.theme);
  if (config.period !== 'auto') params.set('period', config.period);
  if (config.accent) params.set('accent', config.accent);
  if (!config.showTranslation) params.set('terjemah', '0');
  if (config.showLatin) params.set('latin', '1');
  const query = params.toString();
  return query ? `?${query}` : '';
}

/** "1f6f5c" → "31, 111, 92", the form the palette variables take. */
export function hexToRgbTriple(hex: string): string {
  const value = parseInt(hex, 16);
  return `${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}`;
}

/** Whether dark text reads better than white on this colour. */
export function isLightColor(hex: string): boolean {
  const value = parseInt(hex, 16);
  const [r, g, b] = [(value >> 16) & 255, (value >> 8) & 255, value & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b > 160;
}
