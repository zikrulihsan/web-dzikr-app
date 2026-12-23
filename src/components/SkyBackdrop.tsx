'use client';

import React, { useEffect, useState } from 'react';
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

// Fixed, scattered positions (a small LCG keeps them the same on every visit).
const STARS = (() => {
  let seed = 7;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  return Array.from({ length: 64 }, (_, index) => ({
    left: random() * 100,
    // Thinner towards the horizon, where the glow sits.
    top: random() ** 1.6 * 72,
    size: random() < 0.15 ? 2.4 : random() < 0.5 ? 1.6 : 1.1,
    delay: random() * 6,
    twinkle: index % 3 === 0,
  }));
})();

export function skyStyle(sky: SkyState): React.CSSProperties {
  return {
    '--sky-top': sky.top,
    '--sky-mid': sky.mid,
    '--sky-bottom': sky.bottom,
    '--sky-glow': sky.glow,
    '--sky-glow-y': `${sky.glowY}%`,
    '--sky-stars': sky.stars,
  } as React.CSSProperties;
}

interface SkyBackdropProps {
  sky: SkyState | null;
  /** full: the start screen and the closing moment. ambient: behind the cards. */
  variant?: 'full' | 'ambient';
}

const SkyBackdrop: React.FC<SkyBackdropProps> = ({ sky, variant = 'full' }) => {
  const hasSky = sky !== null;
  const [isLive, setIsLive] = useState(false);
  useEffect(() => {
    if (!hasSky) return;
    const timer = window.setTimeout(() => setIsLive(true), 1000);
    return () => window.clearTimeout(timer);
  }, [hasSky]);

  return (
    <div
      className={`sky is-${variant}${sky ? ` is-ready is-ink-${sky.ink}` : ''}${isLive ? ' is-live' : ''}`}
      style={sky ? skyStyle(sky) : undefined}
      aria-hidden="true"
    >
      <div className="sky-gradient" />
      <div className="sky-glow" />
      {sky && sky.stars > 0.02 && (
        <div className="sky-stars">
          {STARS.map((star, index) => (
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
          <span className="sky-crescent" />
        </div>
      )}
    </div>
  );
};

export default SkyBackdrop;
