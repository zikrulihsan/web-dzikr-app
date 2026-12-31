'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useDzikrStore, type DarkTone, type FontSizePreference } from '@/store/dzikrStore';
import { useResolvedTheme } from '@/lib/useResolvedTheme';
import { clickPoint, useTapRipples } from './TapRipples';
import Icon from './Icon';

// Bumped for the interactive guided setup so returning users can customize once.
const ONBOARDING_KEY = 'dzikr-onboarding-v3';

export const hasSeenOnboarding = (): boolean => {
  try {
    return window.localStorage.getItem(ONBOARDING_KEY) === '1';
  } catch {
    return true;
  }
};

export const markOnboardingSeen = (): void => {
  try {
    window.localStorage.setItem(ONBOARDING_KEY, '1');
  } catch {
    /* ignore */
  }
};

interface OnboardingProps {
  isOpen: boolean;
  onComplete: () => void;
}

type SwatchId = 'terang' | DarkTone;

const SWATCHES: Array<{
  id: SwatchId;
  label: string;
  bg: string;
  card: string;
  ink: string;
}> = [
  { id: 'terang', label: 'Terang', bg: '#f3f0e8', card: '#fffdf7', ink: '#173d32' },
  { id: 'abu', label: 'Gelap', bg: '#212121', card: '#2f2f2f', ink: '#ececec' },
  { id: 'biru', label: 'Biru malam', bg: '#0b1224', card: '#141d33', ink: '#e9edf6' },
  { id: 'hitam', label: 'Hitam', bg: '#000000', card: '#121212', ink: '#ededed' },
];

type ReaderPreset = 'arabic' | 'translation' | 'full';

const READER_PRESETS: Array<{
  id: ReaderPreset;
  label: string;
  desc: string;
  showLatin: boolean;
  showTranslation: boolean;
}> = [
  { id: 'arabic', label: 'Arab saja', desc: 'Fokus penuh', showLatin: false, showTranslation: false },
  { id: 'translation', label: 'Arab & Arti', desc: 'Tanpa latin', showLatin: false, showTranslation: true },
  { id: 'full', label: 'Lengkap', desc: 'Arab, latin, arti', showLatin: true, showTranslation: true },
];

const FONT_SIZES: Array<{ label: string; value: FontSizePreference }> = [
  { label: 'Kecil', value: 'small' },
  { label: 'Sedang', value: 'medium' },
  { label: 'Besar', value: 'large' },
];

const TOTAL_STEPS = 3;

/**
 * Interactive 3-step first-visit setup with a live preview card:
 * 1) Theme palette & focus/normal layout
 * 2) Reader content preset & Arabic text size
 * 3) Counting method (finger one-tap vs on-screen counter) with live tap trial
 */
const Onboarding: React.FC<OnboardingProps> = ({ isOpen, onComplete }) => {
  const settings = useDzikrStore((state) => state.settings);
  const updateSettings = useDzikrStore((state) => state.updateSettings);
  const resolvedTheme = useResolvedTheme();
  const { addRipple, layer: rippleLayer } = useTapRipples();

  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState<'forward' | 'backward'>('forward');
  const [isLeaving, setIsLeaving] = useState(false);
  const [demoCount, setDemoCount] = useState(1);
  const [demoDone, setDemoDone] = useState(false);
  const [hasTriedTap, setHasTriedTap] = useState(false);
  const closeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (isOpen) {
      setStep(0);
      setDirection('forward');
      setIsLeaving(false);
      setDemoCount(1);
      setDemoDone(false);
      setHasTriedTap(false);
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
    };
  }, []);

  const finish = useCallback(() => {
    if (isLeaving) return;
    markOnboardingSeen();
    setIsLeaving(true);
    closeTimerRef.current = window.setTimeout(() => {
      onComplete();
    }, 240);
  }, [isLeaving, onComplete]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        finish();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, finish]);

  if (!isOpen) return null;

  const darkTone = settings.darkTone ?? 'abu';
  const activeSwatch: SwatchId = resolvedTheme === 'light' ? 'terang' : darkTone;
  const isOneTap = settings.countingMethod === 'penanda';
  const arabicFontSize = settings.arabicFontSize ?? 'medium';
  const focusMode = settings.focusMode ?? true;

  const activePreset: ReaderPreset =
    settings.showLatin && settings.showTranslation
      ? 'full'
      : settings.showTranslation
        ? 'translation'
        : 'arabic';

  const selectSwatch = (id: SwatchId) => {
    if (id === 'terang') {
      updateSettings({ theme: 'light' });
    } else {
      updateSettings({ theme: 'dark', darkTone: id });
    }
  };

  const goToStep = (nextStep: number) => {
    setDirection(nextStep >= step ? 'forward' : 'backward');
    setStep(nextStep);
  };

  const handlePreviewTap = (event: React.MouseEvent<HTMLDivElement>) => {
    if (step !== 2) return;
    addRipple(...clickPoint(event));
    if ('vibrate' in navigator) navigator.vibrate(10);
    setHasTriedTap(true);
    if (isOneTap) {
      setDemoDone((prev) => !prev);
    } else {
      setDemoCount((prev) => (prev >= 3 ? 0 : prev + 1));
    }
  };

  const stepMeta = [
    {
      eyebrow: 'Langkah 1 dari 3',
      title: 'Pilih suasana membaca',
      sub: 'Sesuaikan warna latar dan gaya layar agar mata terasa nyaman.',
    },
    {
      eyebrow: 'Langkah 2 dari 3',
      title: 'Atur tampilan bacaan',
      sub: 'Pilih bagian yang ingin tampil dan ukuran huruf Arab yang pas.',
    },
    {
      eyebrow: 'Langkah 3 dari 3',
      title: 'Pilih cara menghitung',
      sub: 'Coba ketuk kartu di atas untuk merasakan langsung sentuhannya.',
    },
  ][step];

  return (
    <div
      className={`setup-overlay ${isLeaving ? 'is-leaving' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="setup-title"
    >
      <div className="setup-inner">
        <header className="setup-top">
          <div className="setup-progress" aria-label={`Langkah ${step + 1} dari ${TOTAL_STEPS}`}>
            {Array.from({ length: TOTAL_STEPS }, (_, index) => (
              <span
                key={index}
                className={`setup-progress-dot ${
                  index === step ? 'is-active' : index < step ? 'is-done' : ''
                }`}
              />
            ))}
          </div>
          <button type="button" className="setup-skip" onClick={finish}>
            Lewati
          </button>
        </header>

        {/* Live miniature dzikr card that responds smoothly to every choice */}
        <div
          className={`setup-preview font-arabic-${arabicFontSize} ${
            focusMode ? 'is-focus-preview' : 'is-card-preview'
          } ${step === 2 ? 'is-interactive' : ''}`}
          onClick={handlePreviewTap}
          role={step === 2 ? 'button' : undefined}
          tabIndex={step === 2 ? 0 : undefined}
          onKeyDown={
            step === 2
              ? (event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    const rect = event.currentTarget.getBoundingClientRect();
                    addRipple(rect.left + rect.width / 2, rect.top + rect.height / 2);
                    setHasTriedTap(true);
                    if (isOneTap) setDemoDone((prev) => !prev);
                    else setDemoCount((prev) => (prev >= 3 ? 0 : prev + 1));
                  }
                }
              : undefined
          }
          aria-label={step === 2 ? 'Coba ketuk kartu preview dzikir' : undefined}
        >
          <div className="setup-preview-head">
            <div>
              <span className="setup-preview-eyebrow">
                {focusMode ? 'Mode fokus · Dzikir harian' : 'Mode biasa · Dzikir harian'}
              </span>
              <strong className="setup-preview-title">Tasbih &amp; Tahmid</strong>
            </div>

            {isOneTap ? (
              <span className={`setup-preview-status ${demoDone ? 'is-done' : ''}`}>
                {demoDone ? (
                  <span className="done-mark" aria-label="Sudah dibaca">
                    <Icon icon="fa-solid fa-check" size={11} />
                  </span>
                ) : (
                  <span className="setup-preview-count">3×</span>
                )}
              </span>
            ) : (
              <div className="setup-preview-counter">
                <span className="setup-preview-counter-num">
                  {demoCount} <span>/</span> 3
                </span>
                <div className="setup-preview-dots" aria-hidden="true">
                  {[0, 1, 2].map((dot) => (
                    <span
                      key={dot}
                      className={`count-marker ${dot < demoCount ? 'is-filled' : ''}`}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="setup-preview-body">
            <div className="arabic setup-preview-arabic" dir="rtl" lang="ar">
              سُبْحَانَ اللهِ وَبِحَمْدِهِ
            </div>

            <div className={`setup-collapse ${settings.showLatin ? 'is-open' : ''}`}>
              <div>
                <p className="setup-preview-latin">Subhanallahi wa bihamdihi.</p>
              </div>
            </div>

            <div className={`setup-collapse ${settings.showTranslation ? 'is-open' : ''}`}>
              <div>
                <p className="setup-preview-translation">Maha Suci Allah, aku memuji-Nya.</p>
              </div>
            </div>
          </div>

          {step === 2 && (
            <div className={`setup-try-pill ${hasTriedTap ? 'is-tried' : ''}`}>
              {hasTriedTap
                ? 'Tap sisi kanan untuk lanjut · kiri untuk kembali'
                : 'Coba ketuk kartu ini untuk merasakan riaknya'}
            </div>
          )}
        </div>

        {/* Step-specific controls with smooth horizontal fade transition */}
        <div
          className={`setup-step is-${direction}`}
          key={step}
        >
          <div className="setup-heading">
            <span className="setup-eyebrow">{stepMeta.eyebrow}</span>
            <h1 id="setup-title">{stepMeta.title}</h1>
            <p>{stepMeta.sub}</p>
          </div>

          {step === 0 && (
            <div className="setup-controls">
              <div className="setup-swatches" role="radiogroup" aria-label="Pilih warna tema">
                {SWATCHES.map((swatch) => {
                  const selected = activeSwatch === swatch.id;
                  return (
                    <button
                      key={swatch.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      className={`setup-swatch ${selected ? 'is-active' : ''}`}
                      onClick={() => selectSwatch(swatch.id)}
                    >
                      <span
                        className="setup-swatch-preview"
                        style={{ background: swatch.bg }}
                        aria-hidden="true"
                      >
                        <span
                          className="setup-swatch-card"
                          style={{ background: swatch.card }}
                        >
                          <span style={{ background: swatch.ink }} />
                        </span>
                      </span>
                      <span className="setup-swatch-label">{swatch.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="setup-group">
                <span className="setup-group-label">Gaya layar</span>
                <div className="segmented setup-segmented-2" role="radiogroup" aria-label="Gaya layar">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={focusMode}
                    className={focusMode ? 'is-active' : ''}
                    onClick={() => updateSettings({ focusMode: true })}
                  >
                    Fokus (penuh)
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={!focusMode}
                    className={!focusMode ? 'is-active' : ''}
                    onClick={() => updateSettings({ focusMode: false })}
                  >
                    Biasa (dengan header)
                  </button>
                </div>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="setup-controls">
              <div className="setup-presets" role="radiogroup" aria-label="Pilih tampilan bacaan">
                {READER_PRESETS.map((preset) => {
                  const selected = activePreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      className={`setup-preset ${selected ? 'is-active' : ''}`}
                      onClick={() =>
                        updateSettings({
                          showLatin: preset.showLatin,
                          showTranslation: preset.showTranslation,
                        })
                      }
                    >
                      <strong>{preset.label}</strong>
                      <span>{preset.desc}</span>
                    </button>
                  );
                })}
              </div>

              <div className="setup-group">
                <span className="setup-group-label">Ukuran teks Arab</span>
                <div className="segmented" role="radiogroup" aria-label="Ukuran teks Arab">
                  {FONT_SIZES.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={arabicFontSize === option.value}
                      className={arabicFontSize === option.value ? 'is-active' : ''}
                      onClick={() => updateSettings({ arabicFontSize: option.value })}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="setup-controls">
              <div className="setup-choices" role="radiogroup" aria-label="Pilih cara menghitung">
                <button
                  type="button"
                  role="radio"
                  aria-checked={isOneTap}
                  className={`setup-choice-card ${isOneTap ? 'is-active' : ''}`}
                  onClick={() => {
                    updateSettings({ countingMethod: 'penanda' });
                    setDemoDone(false);
                  }}
                >
                  <div className="setup-choice-head">
                    <strong>
                      Hitung jari · sekali tap <em className="setting-badge">Disarankan</em>
                    </strong>
                    <span className={`setup-choice-dot ${isOneTap ? 'is-checked' : ''}`} aria-hidden="true" />
                  </div>
                  <p>
                    Hitung dengan jari sesuai Sunnah Nabi, lalu sekali tap untuk menandai dzikr
                    selesai.
                  </p>
                </button>

                <button
                  type="button"
                  role="radio"
                  aria-checked={!isOneTap}
                  className={`setup-choice-card ${!isOneTap ? 'is-active' : ''}`}
                  onClick={() => {
                    updateSettings({ countingMethod: 'counter' });
                    setDemoCount(1);
                  }}
                >
                  <div className="setup-choice-head">
                    <strong>Counter di layar</strong>
                    <span className={`setup-choice-dot ${!isOneTap ? 'is-checked' : ''}`} aria-hidden="true" />
                  </div>
                  <p>
                    Tap sisi kanan kartu atau tombol + setiap kali membaca. Cocok saat butuh bantuan
                    menghitung.
                  </p>
                </button>
              </div>
            </div>
          )}
        </div>

        <footer className="setup-footer">
          {step > 0 && (
            <button
              type="button"
              className="setup-btn-back"
              onClick={() => goToStep(step - 1)}
            >
              Kembali
            </button>
          )}
          <button
            type="button"
            className="setup-btn-next"
            onClick={() => {
              if (step < TOTAL_STEPS - 1) goToStep(step + 1);
              else finish();
            }}
          >
            {step < TOTAL_STEPS - 1 ? 'Lanjut' : 'Mulai berdzikr'}
          </button>
        </footer>
      </div>

      {rippleLayer}
    </div>
  );
};

export default Onboarding;
