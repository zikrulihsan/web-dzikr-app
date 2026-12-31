'use client';

import React, { useEffect, useState } from 'react';
import { useActivePeriod } from '@/lib/useDzikrPeriod';
import { periodLabel } from '@/lib/dzikrPeriod';
import { prayerLabel } from '@/lib/prayerTimes';
import { formatClock, formatCountdown, usePrayerTimes } from '@/lib/usePrayerTimes';
import SkyBackdrop from './SkyBackdrop';
import Icon from './Icon';
import type { SkyState } from '@/lib/sky';

interface StartScreenProps {
  sky: SkyState | null;
  isLeaving?: boolean;
  onStart: () => void;
  onCustomize: () => void;
}

/**
 * The first thing a visit shows: which dzikir is due now and the next prayer.
 * Any tap (or Enter/Space) starts, and doubles as the user gesture that the
 * browser needs before it allows fullscreen.
 */
const StartScreen: React.FC<StartScreenProps> = ({
  sky,
  isLeaving = false,
  onStart,
  onCustomize,
}) => {
  const period = useActivePeriod();
  const { next, previous, now, location } = usePrayerTimes();
  // The static HTML can only guess the period (it always says pagi), so the
  // title stays hidden until the clock has been read on the device.
  const [isReady, setIsReady] = useState(false);
  useEffect(() => setIsReady(true), []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Enter' || event.key === ' ') {
        const target = event.target as HTMLElement | null;
        if (target?.closest('button')) return;
        event.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onStart]);

  return (
    <div
      className={`start-screen is-${period}${isLeaving ? ' is-leaving' : ''}`}
      data-ink={sky?.ink ?? 'dark'}
      role="button"
      tabIndex={0}
      aria-label={`Ketuk di mana saja untuk mulai ${periodLabel[period].toLowerCase()}`}
      onClick={onStart}
    >
      <SkyBackdrop sky={sky} />

      <div className="start-top">
        <span className="app-brand-mark">d.</span>
        <span>Tap Tap Dzikr</span>
      </div>

      <div className="start-center">
        <span className="start-greeting">Assalamu&apos;alaykum Warahmatullahi Wabarakatuh</span>
        <h1 className={`start-title${isReady ? '' : ' is-pending'}`}>{periodLabel[period]}</h1>

        <div className="start-tap" aria-hidden="true">
          <span className="start-ripple" />
          <span className="start-ripple is-late" />
          <span className="start-dot" />
        </div>

        <p className="start-hint">Ketuk di mana saja untuk mulai</p>

        <figure className="start-quote">
          <span className="arabic" dir="rtl" lang="ar">أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ</span>
          <blockquote>Ingatlah, hanya dengan mengingat Allah hati menjadi tenteram.</blockquote>
          <figcaption>QS. Ar-Ra&apos;d: 28</figcaption>
        </figure>

        <button
          type="button"
          className="start-customize"
          onClick={(event) => {
            event.stopPropagation();
            onCustomize();
          }}
        >
          <Icon icon="fa-solid fa-sliders" size={12} />
          <span>Sesuaikan tampilan</span>
        </button>
      </div>

      <div className="start-prayer" aria-live="polite">
        {next && now ? (
          <>
            <span className="start-prayer-label">
              Shalat berikutnya{location.isDevice || !location.place ? '' : ` · ${location.place}`}
            </span>
            <span className="start-prayer-main">
              <strong>{prayerLabel[next.name]}</strong>
              <span className="start-prayer-clock">{formatClock(next.time)}</span>
            </span>
            <span className="start-prayer-countdown">{formatCountdown(now, next.time)}</span>
            {previous && (
              <span className="start-prayer-previous">
                Sebelumnya · {prayerLabel[previous.name]} {formatClock(previous.time)}
              </span>
            )}
          </>
        ) : (
          <span className="start-prayer-label">Menghitung waktu shalat…</span>
        )}
      </div>
    </div>
  );
};

export default StartScreen;
