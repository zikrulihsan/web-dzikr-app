import { getPrayerTimes, type Coordinates, type PrayerName } from './prayerTimes';

/**
 * The colour of the sky at a given moment, anchored to the prayer times for
 * the reader's location: deep night until Subuh, dawn around sunrise, a pale
 * day, golden hour before Maghrib, then dusk fading into stars after Isya.
 * Between two anchors every value is blended, so the sky drifts rather than
 * jumping when a prayer time passes.
 */
export interface SkyState {
  top: string;
  mid: string;
  bottom: string;
  /** "r, g, b" of the sun/moon glow. */
  glow: string;
  /** Vertical position of the glow, 0 (top) to 100 (horizon). */
  glowY: number;
  /** 0 to 1: how visible the stars and the crescent are. */
  stars: number;
  /** Whether text on top of this sky should be light (night) or dark (day). */
  ink: 'light' | 'dark';
  /**
   * Opacity of a plain veil (night-blue under light ink, cream under dark
   * ink) laid over the sky where the colours alone would leave text below
   * WCAG AA (4.5:1), mostly around sunrise and sunset. 0 most of the day.
   */
  veil: number;
}

export type Rgb = [number, number, number];

interface Keyframe {
  top: Rgb;
  mid: Rgb;
  bottom: Rgb;
  glow: Rgb;
  glowY: number;
  stars: number;
}

const hex = (value: string): Rgb => [
  parseInt(value.slice(1, 3), 16),
  parseInt(value.slice(3, 5), 16),
  parseInt(value.slice(5, 7), 16),
];

const frame = (
  top: string,
  mid: string,
  bottom: string,
  glow: string,
  glowY: number,
  stars: number,
): Keyframe => ({ top: hex(top), mid: hex(mid), bottom: hex(bottom), glow: hex(glow), glowY, stars });

const SKY = {
  night: frame('#050a1c', '#0c1733', '#1a2950', '#5a6eb4', 85, 1),
  predawn: frame('#0a1430', '#1d2a56', '#4b3f70', '#9670aa', 95, 0.75),
  dawn: frame('#26386c', '#8c6b98', '#f2a47a', '#ffbe78', 100, 0.12),
  morning: frame('#a8c4dc', '#f3dcc2', '#fbe6b8', '#ffd68c', 72, 0),
  day: frame('#d3e2e8', '#f4efe4', '#f6eedd', '#ffe8b4', 12, 0),
  afternoon: frame('#d9e1dd', '#f4ebda', '#f5e0c2', '#fad296', 45, 0),
  golden: frame('#b4c4d2', '#f1d1a6', '#f1ae7a', '#faaa64', 82, 0),
  sunset: frame('#2c3266', '#78466c', '#b9603f', '#dc7448', 100, 0.1),
  dusk: frame('#0d1636', '#2b2d5e', '#6b4567', '#a0648c', 100, 0.7),
} satisfies Record<string, Keyframe>;

const MINUTE = 60_000;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const mixRgb = (a: Rgb, b: Rgb, t: number): Rgb => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const toHex = (rgb: Rgb) => `#${rgb.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`;
const toTriplet = (rgb: Rgb) => rgb.map((c) => Math.round(c)).join(', ');

/** WCAG relative luminance, 0 (black) to 1 (white). */
const luminance = ([r, g, b]: Rgb) => {
  const channel = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
};

export function getSky(now: Date, location: Coordinates): SkyState {
  const times = getPrayerTimes(now, location);
  const at = (name: PrayerName) => times.find((prayer) => prayer.name === name)!.time.getTime();
  const subuh = at('subuh');
  const dzuhur = at('dzuhur');
  const ashar = at('ashar');
  const maghrib = at('maghrib');
  const isya = at('isya');
  // Sunrise mirrors sunset around solar noon.
  const syuruq = 2 * dzuhur - maghrib;

  const anchors: [number, Keyframe][] = [
    [subuh - 45 * MINUTE, SKY.night],
    [subuh, SKY.predawn],
    [syuruq - 10 * MINUTE, SKY.dawn],
    [syuruq + 35 * MINUTE, SKY.morning],
    [syuruq + 130 * MINUTE, SKY.day],
    [ashar, SKY.afternoon],
    [maghrib - 40 * MINUTE, SKY.golden],
    [maghrib, SKY.sunset],
    [isya, SKY.dusk],
    [isya + 60 * MINUTE, SKY.night],
  ];

  const time = now.getTime();
  let from = SKY.night;
  let to = SKY.night;
  let t = 0;
  for (let index = 0; index < anchors.length - 1; index += 1) {
    const [start, startFrame] = anchors[index];
    const [end, endFrame] = anchors[index + 1];
    if (time >= start && time < end) {
      from = startFrame;
      to = endFrame;
      t = (time - start) / (end - start);
      break;
    }
  }
  // Ease so each phase lingers near its anchor and moves faster in between.
  const eased = t * t * (3 - 2 * t);

  const blended: Keyframe = {
    top: mixRgb(from.top, to.top, eased),
    mid: mixRgb(from.mid, to.mid, eased),
    bottom: mixRgb(from.bottom, to.bottom, eased),
    glow: mixRgb(from.glow, to.glow, eased),
    glowY: lerp(from.glowY, to.glowY, eased),
    stars: lerp(from.stars, to.stars, eased),
  };
  const ink = chooseInk(blended);
  return {
    top: toHex(blended.top),
    mid: toHex(blended.mid),
    bottom: toHex(blended.bottom),
    glow: toTriplet(blended.glow),
    glowY: blended.glowY,
    stars: blended.stars,
    ink,
    veil: veilFor(blended, ink),
  };
}

/** The ink colours the start and closing screens use (see globals.css). */
export const INK_COLORS = {
  dark: { primary: hex('#173d32'), secondary: hex('#3b4e47'), tertiary: hex('#42524c') },
  light: { primary: hex('#f7f1e3'), secondary: hex('#f7f1e3'), tertiary: hex('#f7f1e3') },
};
/** Light ink is the same cream at falling opacity. */
export const LIGHT_INK_ALPHA = { primary: 1, secondary: 0.92, tertiary: 0.84 };

export const VEIL_COLORS: Record<SkyState['ink'], Rgb> = { light: hex('#0a0f24'), dark: hex('#f7f3ea') };

/** The faintest ink on screen (captions) as it renders over `background`. */
const faintestInk = (ink: SkyState['ink'], background: Rgb): Rgb =>
  ink === 'dark'
    ? INK_COLORS.dark.tertiary
    : mixRgb(background, INK_COLORS.light.tertiary, LIGHT_INK_ALPHA.tertiary);

/** The lightest veil that keeps even the captions at 4.5:1 from top to bottom. */
function veilFor(sky: Keyframe, ink: SkyState['ink']): number {
  for (let veil = 0; veil < 0.6; veil += 0.04) {
    let legible = true;
    for (let y = 2; y <= 96 && legible; y += 4) {
      const background = mixRgb(colorAt(sky, y), VEIL_COLORS[ink], veil);
      legible = contrast(faintestInk(ink, background), background) >= 4.5;
    }
    if (legible) return Number(veil.toFixed(2));
  }
  return 0.6;
}

/** Sky colour in the centre column at height y (0 top, 100 bottom), glow included. */
function colorAt(sky: Keyframe, y: number): Rgb {
  const base = y <= 58 ? mixRgb(sky.top, sky.mid, y / 58) : mixRgb(sky.mid, sky.bottom, (y - 58) / 42);
  // Mirrors .sky-glow: an ellipse 60% of the height tall, alpha .55 → .18 → 0.
  const distance = Math.abs(y - sky.glowY) / 60;
  const alpha =
    distance < 0.38
      ? lerp(0.55, 0.18, distance / 0.38)
      : distance < 0.7
        ? lerp(0.18, 0, (distance - 0.38) / 0.32)
        : 0;
  return mixRgb(base, sky.glow, alpha);
}

export function skyColorAt(sky: SkyState, y: number): Rgb {
  return colorAt(
    { top: hex(sky.top), mid: hex(sky.mid), bottom: hex(sky.bottom), glow: sky.glow.split(',').map(Number) as Rgb, glowY: sky.glowY, stars: sky.stars },
    y,
  );
}

export const contrast = (a: Rgb, b: Rgb) => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
};

/**
 * Picks whichever ink reads better over the whole screen: the worst contrast
 * of the body text against the sky from top to bottom decides, so a sky that
 * is dark at the top and bright at the horizon still gets one legible ink.
 */
function chooseInk(sky: Keyframe): SkyState['ink'] {
  let darkWorst = Infinity;
  let lightWorst = Infinity;
  for (let y = 10; y <= 80; y += 10) {
    const background = colorAt(sky, y);
    darkWorst = Math.min(darkWorst, contrast(INK_COLORS.dark.secondary, background));
    lightWorst = Math.min(
      lightWorst,
      contrast(mixRgb(background, INK_COLORS.light.secondary, LIGHT_INK_ALPHA.secondary), background),
    );
  }
  return lightWorst > darkWorst ? 'light' : 'dark';
}

/**
 * `?langit=05:20` previews the sky at that clock time today, so every phase
 * can be checked without waiting for it. Only the sky follows it.
 */
export function readSkyPreview(): Date | null {
  if (typeof window === 'undefined') return null;
  const match = /^(\d{1,2})[:.](\d{2})$/.exec(new URLSearchParams(window.location.search).get('langit') ?? '');
  if (!match) return null;
  const preview = new Date();
  preview.setHours(Number(match[1]), Number(match[2]), 0, 0);
  return preview;
}
