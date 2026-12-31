'use client';

import React, { useCallback, useEffect, useRef } from 'react';
import type { DzikrPeriod } from '@/data/dzikrData';
import { periodLabel } from '@/lib/dzikrPeriod';
import type { SkyState } from '@/lib/sky';
import SkyBackdrop from './SkyBackdrop';

interface CompletionMomentProps {
  period: DzikrPeriod;
  sky: SkyState | null;
  dzikrCount: number;
  totalReps: number;
  onClose: () => void;
  onRestart: () => void;
}

// An eight-pointed star (two squares turned 45° apart), the base of the
// rosette; four rings of them rotated against each other make the pattern.
const STAR_POINTS = (radius: number) => {
  const points: string[] = [];
  for (let index = 0; index < 16; index += 1) {
    const angle = (Math.PI / 8) * index - Math.PI / 2;
    const r = index % 2 === 0 ? radius : radius * 0.7654;
    points.push(`${(Math.cos(angle) * r).toFixed(2)},${(Math.sin(angle) * r).toFixed(2)}`);
  }
  return points.join(' ');
};

const Rosette: React.FC = () => (
  <svg className="completion-rosette" viewBox="-100 -100 200 200" aria-hidden="true">
    <g className="rosette-ring is-outer">
      {Array.from({ length: 16 }, (_, index) => (
        <polygon
          key={index}
          points={STAR_POINTS(14)}
          pathLength={1}
          transform={`rotate(${index * 22.5}) translate(0 -78)`}
        />
      ))}
      <circle r="64" pathLength={1} />
      <circle r="92" pathLength={1} />
    </g>
    <g className="rosette-ring is-middle">
      <polygon points={STAR_POINTS(60)} pathLength={1} />
      <polygon points={STAR_POINTS(60)} transform="rotate(22.5)" pathLength={1} />
    </g>
    <g className="rosette-ring is-inner">
      <polygon points={STAR_POINTS(34)} pathLength={1} />
      <circle r="22" pathLength={1} />
    </g>
  </svg>
);

/**
 * Shown once when the last dzikr of the round is finished: the light spreads
 * out from the centre, a geometric rosette draws itself in, then thanks,
 * session stats, and the closing prayer (kaffaratul majlis).
 */
const CompletionMoment: React.FC<CompletionMomentProps> = ({
  period,
  sky,
  dzikrCount,
  totalReps,
  onClose,
  onRestart,
}) => {
  // Brief guard so an accidental double-tap on the last dzikr doesn't dismiss immediately.
  const openedAt = useRef(Date.now());
  const closeFromBackdrop = useCallback(() => {
    if (Date.now() - openedAt.current > 800) onClose();
  }, [onClose]);

  useEffect(() => {
    if ('vibrate' in navigator) navigator.vibrate([18, 70, 18, 70, 36]);
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      } else if (event.key === 'Enter') {
        closeFromBackdrop();
      }
    };
    // Capture phase prevents Escape from leaking through to useFocusMode underneath.
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [onClose, closeFromBackdrop]);

  return (
    <div
      className="completion"
      data-ink={sky?.ink ?? 'dark'}
      role="dialog"
      aria-modal="true"
      aria-label={`${periodLabel[period]} selesai`}
      onClick={closeFromBackdrop}
    >
      <SkyBackdrop sky={sky} />
      <div className="completion-bloom" aria-hidden="true" />

      <div className="completion-content" onClick={(event) => event.stopPropagation()}>
        <div className="completion-emblem">
          <Rosette />
          <span className="completion-check" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          </span>
        </div>

        <span className="completion-arabic arabic" lang="ar" dir="rtl">الْحَمْدُ لِلّٰهِ</span>
        <h2 className="completion-title">{periodLabel[period]} selesai</h2>
        <p className="completion-sub">
          {dzikrCount} dzikir · {totalReps} bacaan — semoga Allah menerima amalmu hari ini.
        </p>

        <figure className="completion-doa">
          <figcaption>Doa penutup majelis</figcaption>
          <span className="arabic" lang="ar" dir="rtl">
            سُبْحَانَكَ اللّٰهُمَّ وَبِحَمْدِكَ، أَشْهَدُ أَنْ لَا إِلٰهَ إِلَّا أَنْتَ، أَسْتَغْفِرُكَ وَأَتُوبُ إِلَيْكَ
          </span>
          <blockquote>
            Maha Suci Engkau ya Allah, dan segala puji bagi-Mu. Aku bersaksi tiada Tuhan selain
            Engkau. Aku memohon ampun dan bertaubat kepada-Mu.
          </blockquote>
          <small>HR. Abu Dawud dan Tirmidzi</small>
        </figure>

        <div className="completion-actions">
          <button type="button" className="completion-btn-secondary" onClick={onRestart}>
            Mulai ulang
          </button>
          <button type="button" className="completion-btn-primary" onClick={onClose}>
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};

export default CompletionMoment;
