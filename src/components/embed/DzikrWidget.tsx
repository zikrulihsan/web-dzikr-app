'use client';

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { getDzikrList, type DzikrPeriod } from '@/data/dzikrData';
import { detectPeriod, periodLabel } from '@/lib/dzikrPeriod';
import { usePresence } from '@/lib/usePresence';
import { trackEvent } from '@/lib/analytics';
import { defaultWidgetConfig, hexToRgbTriple, isLightColor, parseWidgetConfig, type WidgetConfig } from './widgetConfig';
import { roundKey, useWidgetStore } from './widgetStore';
import '@/styles/embed.css';

const APP_URL = 'https://dzikir-harian.netlify.app';
const EMPTY: Record<number, number> = {};

/** Tells the host page (public/widget.js) what happened, if there is one. */
function notifyHost(type: string, detail: Record<string, unknown> = {}) {
  if (typeof window === 'undefined' || window.parent === window) return;
  // Only progress counts go out, nothing about the reader, so any host may hear it.
  window.parent.postMessage({ source: 'tap-tap-dzikr', type, ...detail }, '*');
}

function shortCategory(category: string) {
  return category.replace(/^Membaca Surah /, 'Surah ').replace(/^Membaca /, '');
}

/**
 * The dzikr widget other apps embed: one dzikr at a time, a big button to tap
 * each repetition, and a quiet line showing who else is reading right now.
 */
const DzikrWidget: React.FC = () => {
  const [config, setConfig] = useState<WidgetConfig>(defaultWidgetConfig);
  const [detected, setDetected] = useState<DzikrPeriod | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  // Theme and accent are applied before paint, and the lock stops the app's
  // ThemeProvider from swapping in the reader's saved app theme afterwards.
  useLayoutEffect(() => {
    const next = parseWidgetConfig(window.location.search);
    setConfig(next);
    const root = document.documentElement;
    const theme =
      next.theme !== 'auto'
        ? next.theme
        : window.matchMedia?.('(prefers-color-scheme: dark)').matches
          ? 'dark'
          : 'light';
    root.setAttribute('data-theme-locked', '');
    root.setAttribute('data-theme', theme);
    root.classList.add('is-embed');
  }, []);

  useEffect(() => {
    const sync = () => setDetected(detectPeriod());
    sync();
    const timer = window.setInterval(sync, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const period: DzikrPeriod = config.period === 'auto' ? detected ?? 'pagi' : config.period;
  const isReady = config.period !== 'auto' || detected !== null;
  const list = useMemo(() => getDzikrList(period), [period]);
  const round = roundKey(period);
  const progress = useWidgetStore((state) => state.rounds[round]) ?? EMPTY;
  const increment = useWidgetStore((state) => state.increment);
  const resetRound = useWidgetStore((state) => state.resetRound);

  // Wait for the stored progress before choosing where to open, so a reader
  // who already finished half comes back to the first dzikr still left.
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    if (useWidgetStore.persist.hasHydrated()) setHydrated(true);
    return useWidgetStore.persist.onFinishHydration(() => setHydrated(true));
  }, []);

  const firstOpen = useMemo(() => {
    const index = list.findIndex((item) => (progress[item.id] ?? 0) < item.count);
    return index === -1 ? 0 : index;
    // Only on open and when the period flips, not on every tap.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list, hydrated]);
  const [index, setIndex] = useState(0);
  useEffect(() => setIndex(firstOpen), [firstOpen]);

  const dzikr = list[Math.min(index, list.length - 1)];
  const done = progress[dzikr.id] ?? 0;
  const isDzikrDone = done >= dzikr.count;
  const finishedCount = list.filter((item) => (progress[item.id] ?? 0) >= item.count).length;
  const isRoundDone = finishedCount === list.length;
  const totalReps = Object.values(progress).reduce((sum, value) => sum + value, 0);

  const [pulse, setPulse] = useState(0);
  const advanceTimer = useRef<number>();
  useEffect(() => () => window.clearTimeout(advanceTimer.current), []);

  const handleTap = useCallback(() => {
    if (isDzikrDone) return;
    const reached = increment(round, dzikr.id, dzikr.count);
    setPulse((value) => value + 1);
    navigator.vibrate?.(reached >= dzikr.count ? [12, 40, 18] : 8);
    if (reached < dzikr.count) return;

    notifyHost('dzikr', { period, dzikrId: dzikr.id, finished: finishedCount + 1, total: list.length });
    trackEvent('widget_dzikr_complete', { dzikr_id: dzikr.id, period });
    if (finishedCount + 1 === list.length) {
      notifyHost('complete', { period, total: list.length });
      trackEvent('widget_period_complete', { period });
      return;
    }
    // Let the done state show for a beat, then move on to the next one left.
    advanceTimer.current = window.setTimeout(() => {
      const after = list.findIndex(
        (item, position) => position > index && (useWidgetStore.getState().rounds[round]?.[item.id] ?? 0) < item.count,
      );
      const wrapped = list.findIndex(
        (item) => (useWidgetStore.getState().rounds[round]?.[item.id] ?? 0) < item.count,
      );
      setIndex(after !== -1 ? after : Math.max(wrapped, 0));
    }, 700);
  }, [dzikr, finishedCount, increment, index, isDzikrDone, list, period, round]);

  const go = (step: number) => {
    window.clearTimeout(advanceTimer.current);
    setIndex((value) => (value + step + list.length) % list.length);
  };

  const { count: presentCount } = usePresence(shortCategory(dzikr.category), totalReps);
  const othersPresent = Math.max(presentCount - 1, 0);

  // Inline hosts size the iframe to the widget rather than guessing a height.
  useEffect(() => {
    const node = rootRef.current;
    if (!node || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => notifyHost('resize', { height: Math.ceil(node.getBoundingClientRect().height) }));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    notifyHost('ready');
    let host = 'langsung';
    try {
      if (document.referrer) host = new URL(document.referrer).hostname;
    } catch {
      // A malformed referrer just counts as a direct open.
    }
    trackEvent('widget_open', { host });
  }, []);

  const style = config.accent
    ? ({
        '--widget-accent': hexToRgbTriple(config.accent),
        '--widget-ink': isLightColor(config.accent) ? '#14201c' : '#ffffff',
      } as React.CSSProperties)
    : undefined;

  return (
    <div ref={rootRef} className={`dzikr-widget is-${period}${isReady ? '' : ' is-pending'}`} style={style}>
      <div className="dw-glow" aria-hidden="true" />

      <header className="dw-head">
        <div className="dw-period">
          <span className="dw-mark" aria-hidden="true">d.</span>
          <span>{periodLabel[period]}</span>
        </div>
        <span className="dw-step" aria-label={`${finishedCount} dari ${list.length} dzikir selesai`}>
          {finishedCount}/{list.length}
        </span>
      </header>

      <div className="dw-track" aria-hidden="true">
        {list.map((item, position) => (
          <span
            key={item.id}
            className={`dw-seg${(progress[item.id] ?? 0) >= item.count ? ' is-done' : ''}${position === index && !isRoundDone ? ' is-here' : ''}`}
          />
        ))}
      </div>

      {isRoundDone ? (
        <section className="dw-finish" aria-live="polite">
          <div className="dw-finish-burst" aria-hidden="true">
            {Array.from({ length: 8 }, (_, n) => <span key={n} style={{ '--n': n } as React.CSSProperties} />)}
          </div>
          <p className="arabic dw-finish-ar" lang="ar" dir="rtl">الْحَمْدُ لِلَّهِ</p>
          <h2>{periodLabel[period]} selesai</h2>
          <p className="dw-finish-sub">
            {totalReps} kali menyebut Allah hari ini. Semoga Allah menerima dan menjagamu sampai{' '}
            {period === 'pagi' ? 'petang' : 'pagi'}.
          </p>
          <div className="dw-finish-actions">
            <button type="button" className="dw-ghost" onClick={() => { resetRound(round); setIndex(0); }}>
              Ulangi
            </button>
            <a className="dw-link-btn" href={APP_URL} target="_blank" rel="noopener noreferrer">
              Buka Tap Tap Dzikr
            </a>
          </div>
        </section>
      ) : (
        <>
          <section className="dw-body" key={`${period}-${dzikr.id}`}>
            <span className="dw-eyebrow">{shortCategory(dzikr.category)}</span>
            <div className="dw-text">
              <p className="arabic dw-arabic" lang="ar" dir="rtl">{dzikr.arabic.replace(/\n{2,}/g, '\n')}</p>
              {config.showLatin && dzikr.latin && <p className="dw-latin">{dzikr.latin}</p>}
              {config.showTranslation && <p className="dw-translation">{dzikr.translation}</p>}
            </div>
          </section>

          <div className="dw-controls">
            <button type="button" className="dw-nav" onClick={() => go(-1)} aria-label="Dzikir sebelumnya">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
            </button>

            <button
              type="button"
              className={`dw-tap${isDzikrDone ? ' is-done' : ''}`}
              onClick={handleTap}
              aria-label={isDzikrDone ? 'Sudah selesai' : `Ketuk untuk menghitung, ${done} dari ${dzikr.count}`}
            >
              <svg className="dw-ring" viewBox="0 0 100 100" aria-hidden="true">
                <circle cx="50" cy="50" r="46" className="dw-ring-bg" />
                <circle
                  cx="50"
                  cy="50"
                  r="46"
                  className="dw-ring-fill"
                  style={{ strokeDashoffset: 289 * (1 - done / dzikr.count) }}
                />
              </svg>
              {pulse > 0 && <span className="dw-ripple" key={pulse} aria-hidden="true" />}
              <span className="dw-tap-inner">
                {isDzikrDone ? (
                  <svg viewBox="0 0 24 24" className="dw-check" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" /></svg>
                ) : (
                  <>
                    <span className="dw-count">{done}<small>/{dzikr.count}</small></span>
                    <span className="dw-hint">ketuk</span>
                  </>
                )}
              </span>
            </button>

            <button type="button" className="dw-nav" onClick={() => go(1)} aria-label="Dzikir berikutnya">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
            </button>
          </div>
        </>
      )}

      <footer className="dw-foot">
        {othersPresent > 0 ? (
          <span className="dw-presence">
            <span className="dw-live" aria-hidden="true" />
            {othersPresent} orang lain sedang berdzikir bersamamu
          </span>
        ) : (
          <span className="dw-presence is-quiet">Satu ketukan, satu dzikir</span>
        )}
        <a href={APP_URL} target="_blank" rel="noopener noreferrer" className="dw-brand">
          Tap Tap Dzikr
        </a>
      </footer>
    </div>
  );
};

export default DzikrWidget;
