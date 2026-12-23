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
}

type Rgb = [number, number, number];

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
  sunset: frame('#3a3f74', '#b06a7e', '#f08b5e', '#f5825a', 100, 0.1),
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

  const mid = mixRgb(from.mid, to.mid, eased);
  return {
    top: toHex(mixRgb(from.top, to.top, eased)),
    mid: toHex(mid),
    bottom: toHex(mixRgb(from.bottom, to.bottom, eased)),
    glow: toTriplet(mixRgb(from.glow, to.glow, eased)),
    glowY: lerp(from.glowY, to.glowY, eased),
    stars: lerp(from.stars, to.stars, eased),
    ink: luminance(mid) < 0.3 ? 'light' : 'dark',
  };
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
