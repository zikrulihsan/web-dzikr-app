'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { getSky, readSkyPreview, type SkyState } from '@/lib/sky';
import { readStoredLocation } from '@/lib/prayerTimes';
import { LOCATION_EVENT } from '@/lib/usePrayerTimes';

/**
 * The sky right now, refreshed every half minute and whenever the reader's
 * location becomes known. Null until the device clock has been read, so the
 * static HTML never paints a guessed sky.
 */
export function useSky(): SkyState | null {
  const [sky, setSky] = useState<SkyState | null>(null);

  useEffect(() => {
    const preview = readSkyPreview();
    const sync = () => setSky(getSky(preview ?? new Date(), readStoredLocation()));
    sync();
    const timer = window.setInterval(sync, 30_000);
    window.addEventListener(LOCATION_EVENT, sync);
    document.addEventListener('visibilitychange', sync);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener(LOCATION_EVENT, sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);

  return sky;
}

interface StarField {
  stars: { left: number; top: number; size: number; delay: number; twinkle: boolean }[];
  crescent: { left: number; top: number; tilt: number };
}

/**
 * A scattered field of stars and a crescent, the same for the same seed (a
 * small LCG), so each dzikr gets its own sky that stays put while it is read.
 */
function starField(seed: number, crescentBand: [number, number]): StarField {
  let state = (seed * 7919 + 7) % 2147483647 || 7;
  const random = () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
  const stars = Array.from({ length: 64 }, (_, index) => ({
    left: random() * 100,
    // Thinner towards the horizon, where the glow sits.
    top: random() ** 1.6 * 72,
    size: random() < 0.15 ? 2.4 : random() < 0.5 ? 1.6 : 1.1,
    delay: random() * 6,
    twinkle: index % 3 === 0,
  }));
  // In ambient reading mode, keep the crescent in the outer viewport margins so
  // it frames the centered 620px column on desktop without overlapping card UI.
  const side =
    crescentBand[0] >= 9
      ? random() < 0.5
        ? 4 + random() * 10
        : 84 + random() * 10
      : random() < 0.5
        ? 6 + random() * 20
        : 74 + random() * 18;
  const crescent = {
    left: side,
    top: crescentBand[0] + random() * (crescentBand[1] - crescentBand[0]),
    tilt: -40 + random() * 50,
  };
  return { stars, crescent };
}

export function skyStyle(sky: SkyState): React.CSSProperties {
  return {
    '--sky-top': sky.top,
    '--sky-mid': sky.mid,
    '--sky-bottom': sky.bottom,
    '--sky-glow': sky.glow,
    '--sky-glow-y': `${sky.glowY}%`,
    '--sky-stars': sky.stars,
    '--sky-veil': sky.veil,
  } as React.CSSProperties;
}

interface SkyBackdropProps {
  sky: SkyState | null;
  /** full: the start screen and the closing moment. ambient: behind the cards. */
  variant?: 'full' | 'ambient';
  /** A new seed rearranges the stars and moves the crescent. */
  seed?: number;
}

const SkyBackdrop: React.FC<SkyBackdropProps> = ({ sky, variant = 'full', seed = 0 }) => {
  const hasSky = sky !== null;
  const [isLive, setIsLive] = useState(false);
  useEffect(() => {
    if (!hasSky) return;
    const timer = window.setTimeout(() => setIsLive(true), 1000);
    return () => window.clearTimeout(timer);
  }, [hasSky]);

  const field = useMemo(
    () => starField(seed, variant === 'ambient' ? [9, 14] : [7, 16]),
    [seed, variant],
  );

  return (
    <div
      className={`sky is-${variant}${sky ? ` is-ready is-ink-${sky.ink}` : ''}${isLive ? ' is-live' : ''}`}
      style={sky ? skyStyle(sky) : undefined}
      aria-hidden="true"
    >
      <div className="sky-paint">
        <div className="sky-gradient" />
        <div className="sky-glow" />
        <div className="sky-veil" />
      </div>
      {sky && sky.stars > 0.02 && (
        // Keyed by the seed so a new arrangement fades in instead of jumping.
        <div className="sky-stars" key={seed}>
          {field.stars.map((star, index) => (
            <span
              key={index}
              className={star.twinkle ? 'is-twinkle' : undefined}
              style={{
                left: `${star.left}%`,
                top: `${star.top}%`,
                width: star.size,
                height: star.size,
                animationDelay: `${star.delay}s`,
              }}
            />
          ))}
          <span
            className="sky-crescent"
            style={{
              left: `${field.crescent.left}%`,
              top: `${field.crescent.top}%`,
              transform: `rotate(${field.crescent.tilt}deg)`,
            }}
          />
        </div>
      )}
    </div>
  );
};

export default SkyBackdrop;
