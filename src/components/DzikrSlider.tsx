'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Swiper, SwiperSlide } from 'swiper/react';
import type { Swiper as SwiperType } from 'swiper';
import 'swiper/css';
import '@/styles/swiper-custom.css';
import { getDzikrList, type DzikrPeriod } from '@/data/dzikrData';
import { useDzikrStore } from '@/store/dzikrStore';
import { useScoreSync } from '@/lib/useScoreSync';
import { usePeriodWatcher } from '@/lib/useDzikrPeriod';
import { periodLabel } from '@/lib/dzikrPeriod';
import { prayerLabel } from '@/lib/prayerTimes';
import { formatClock, formatCountdown, usePrayerTimes } from '@/lib/usePrayerTimes';
import DzikrCard from './DzikrCard';
import ConfirmDialog from './ConfirmDialog';
import Icon from './Icon';

// A tap on the right of the card counts (and, once the dzikr is done, slides
// on to the next card, the same as a swipe); a tap on the left slides back to
// the previous one.

const DzikrSlider: React.FC = () => {
  const {
    currentIndex,
    setCurrentIndex,
    getCompletionPercentage,
    getProgress,
    incrementCount,
    decrementCount,
    resetCount,
    resetAllProgress,
    settings,
  } = useDzikrStore();
  const [isClient, setIsClient] = useState(false);
  const [swiperInstance, setSwiperInstance] = useState<SwiperType | null>(null);
  const [showCompleteModal, setShowCompleteModal] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const contentContainerRef = useRef<HTMLDivElement>(null);
  const previousPeriodRef = useRef<DzikrPeriod | null>(null);

  useScoreSync();
  const activePeriod = usePeriodWatcher();
  const { next, now } = usePrayerTimes();
  const dzikrList = getDzikrList(activePeriod);
  // A stored index can outlive the list it belonged to (petang is shorter).
  const activeIndex = Math.min(Math.max(currentIndex, 0), dzikrList.length - 1);

  const scrollContentToTop = () => {
    if (contentContainerRef.current) contentContainerRef.current.scrollTop = 0;
  };

  useEffect(() => {
    setIsClient(true);
    const handleKeyDown = (event: KeyboardEvent) => {
      if (showCompleteModal) {
        if (event.key === 'Escape') setShowCompleteModal(false);
        return;
      }
      if (event.key === 'ArrowRight' && activeIndex < dzikrList.length - 1) {
        setCurrentIndex(activeIndex + 1);
      } else if (event.key === 'ArrowLeft' && activeIndex > 0) {
        setCurrentIndex(activeIndex - 1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeIndex, dzikrList.length, setCurrentIndex, showCompleteModal]);

  // Crossing into the other part of the day starts a fresh reading session.
  useEffect(() => {
    if (previousPeriodRef.current && previousPeriodRef.current !== activePeriod) {
      setCurrentIndex(0);
      setShowCompleteModal(false);
      scrollContentToTop();
    }
    previousPeriodRef.current = activePeriod;
  }, [activePeriod, setCurrentIndex]);

  useEffect(() => {
    if (swiperInstance && swiperInstance.activeIndex !== activeIndex) {
      swiperInstance.slideTo(activeIndex);
      scrollContentToTop();
    }
  }, [activeIndex, swiperInstance]);

  const currentDzikr = dzikrList[activeIndex];
  const completedCount = dzikrList.filter((dzikr) => getCompletionPercentage(dzikr.id) === 100).length;
  const totalRepsRead = dzikrList.reduce((sum, dzikr) => sum + getProgress(dzikr.id), 0);
  const allCompleted = completedCount === dzikrList.length;
  const isLastCard = activeIndex === dzikrList.length - 1;
  const firstUnfinishedIndex = dzikrList.findIndex(
    (dzikr) => getProgress(dzikr.id) < dzikr.count,
  );
  const currentProgress = getProgress(currentDzikr.id);
  const isCompleted = currentProgress >= currentDzikr.count;

  const moveNext = () => {
    if (activeIndex < dzikrList.length - 1) {
      setCurrentIndex(activeIndex + 1);
      scrollContentToTop();
    }
  };

  const movePrevious = () => {
    if (activeIndex === 0) return;
    setCurrentIndex(activeIndex - 1);
    scrollContentToTop();
  };

  const handleCardTap = (side: 'left' | 'right') => {
    if (side === 'left') movePrevious();
    else handleIncrement();
  };

  const handleIncrement = () => {
    if (isCompleted) {
      if (!isLastCard) {
        moveNext();
      } else if (allCompleted) {
        setShowCompleteModal(true);
      } else if (firstUnfinishedIndex !== -1) {
        setCurrentIndex(firstUnfinishedIndex);
        scrollContentToTop();
      }
      return;
    }

    if ('vibrate' in navigator) navigator.vibrate(10);

    const finishes =
      settings.countingMethod === 'penanda' || currentProgress + 1 >= currentDzikr.count;

    if (settings.countingMethod === 'penanda') {
      for (let count = currentProgress; count < currentDzikr.count; count += 1) {
        incrementCount(currentDzikr.id);
      }
    } else {
      incrementCount(currentDzikr.id);
    }

    if (finishes) {
      const willCompleteAll = completedCount + 1 >= dzikrList.length;
      if (willCompleteAll) {
        setShowCompleteModal(true);
      } else if (!isLastCard) {
        moveNext();
      } else {
        const nextUnfinished = dzikrList.findIndex(
          (dzikr) => dzikr.id !== currentDzikr.id && getProgress(dzikr.id) < dzikr.count,
        );
        if (nextUnfinished !== -1) {
          setCurrentIndex(nextUnfinished);
          scrollContentToTop();
        }
      }
    }
  };

  const mainButtonLabel = isCompleted
    ? allCompleted && isLastCard
      ? 'Lihat ringkasan dzikr selesai'
      : isLastCard && firstUnfinishedIndex !== -1
        ? 'Buka dzikr yang belum selesai'
        : 'Lanjut ke dzikr berikutnya'
    : settings.countingMethod === 'penanda'
      ? 'Tandai selesai'
      : 'Tambah hitungan';

  return (
    <div className="slider-shell">
      <div className={`reading-glow is-${activePeriod}`} aria-hidden="true" />

      <div
        className="top-progress"
        role="progressbar"
        aria-label="Progres dzikr"
        aria-valuemin={0}
        aria-valuemax={dzikrList.length}
        aria-valuenow={completedCount}
      >
        <span style={{ width: `${(completedCount / dzikrList.length) * 100}%` }} />
      </div>

      <div className="progress-rail" aria-label="Daftar progres dzikr">
        {dzikrList.map((dzikr, index) => {
          const completed = getCompletionPercentage(dzikr.id) === 100;
          const active = index === activeIndex;
          const classes = [
            'progress-segment',
            completed ? 'is-complete' : '',
            active ? 'is-active' : '',
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <button
              className={classes}
              key={dzikr.id}
              type="button"
              onClick={() => setCurrentIndex(index)}
              aria-label={`Buka dzikr ${index + 1}: ${dzikr.category}${completed ? ' (selesai)' : ''}`}
              aria-current={active ? 'step' : undefined}
            />
          );
        })}
      </div>

      <nav className="slider-position" aria-label="Navigasi dzikr">
        <button
          type="button"
          onClick={() => setCurrentIndex(Math.max(0, activeIndex - 1))}
          disabled={activeIndex === 0}
          aria-label="Dzikr sebelumnya"
        >
          ‹
        </button>
        <span>
          {activeIndex + 1} / {dzikrList.length}
          {allCompleted ? ' · Selesai' : ''}
        </span>
        <button
          type="button"
          onClick={() => setCurrentIndex(Math.min(dzikrList.length - 1, activeIndex + 1))}
          disabled={activeIndex === dzikrList.length - 1}
          aria-label="Dzikr berikutnya"
        >
          ›
        </button>
      </nav>

      <div className="slider-content" ref={contentContainerRef}>
        {isClient ? (
          <Swiper
            grabCursor
            slidesPerView={1}
            // Remount on a period change so the slides match the new list.
            key={activePeriod}
            initialSlide={activeIndex}
            onSwiper={setSwiperInstance}
            onSlideChange={(swiper) => {
              setCurrentIndex(swiper.activeIndex);
              scrollContentToTop();
            }}
          >
            {dzikrList.map((dzikr, index) => (
              <SwiperSlide key={dzikr.id}>
                <DzikrCard
                  dzikr={dzikr}
                  onTap={index === activeIndex ? handleCardTap : undefined}
                />
              </SwiperSlide>
            ))}
          </Swiper>
        ) : (
          <div style={{ padding: '18px 0 24px' }}>
            <DzikrCard dzikr={dzikrList[0]} />
          </div>
        )}
      </div>

      {isClient && (
        <div className="action-float">
          <div className={`action-corrections ${currentProgress === 0 ? 'is-hidden' : ''}`}>
            <button
              className="action-small"
              type="button"
              onClick={() => decrementCount(currentDzikr.id)}
              aria-label="Kurangi hitungan"
              tabIndex={currentProgress === 0 ? -1 : 0}
            >
              −
            </button>

            <button
              className="action-small"
              type="button"
              onClick={() => resetCount(currentDzikr.id)}
              aria-label="Atur ulang dzikr ini"
              tabIndex={currentProgress === 0 ? -1 : 0}
            >
              <Icon icon="fa-solid fa-rotate-left" size={13} />
            </button>
          </div>

          <button
            className={`action-main ${isCompleted ? 'is-complete' : ''}`}
            type="button"
            onClick={handleIncrement}
            aria-label={mainButtonLabel}
          >
            {isCompleted ? (
              allCompleted && isLastCard ? (
                <Icon icon="fa-solid fa-check-double" size={20} />
              ) : (
                <Icon icon="fa-solid fa-arrow-right" size={20} />
              )
            ) : settings.countingMethod === 'counter' ? (
              <span className="action-plus" aria-hidden="true">+</span>
            ) : (
              <Icon icon="fa-solid fa-check" size={20} />
            )}
          </button>
        </div>
      )}

      {showCompleteModal && (
        <div
          className="dialog-overlay"
          role="presentation"
          onMouseDown={() => setShowCompleteModal(false)}
        >
          <section
            className="dialog-panel complete-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="complete-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="complete-emblem" aria-hidden="true">
              <Icon icon="fa-solid fa-check" size={22} />
            </div>
            <span className="category-pill">Alhamdulillah</span>
            <h2 id="complete-title" className="complete-title">
              {periodLabel[activePeriod]} selesai
            </h2>
            <p className="complete-copy">
              Semoga Allah menerima dzikir dan menjaga hati serta harimu hari ini.
            </p>
            <div className="complete-stats">
              <div>
                <strong>{dzikrList.length}</strong>
                <span>dzikir</span>
              </div>
              <div>
                <strong>{totalRepsRead}</strong>
                <span>bacaan</span>
              </div>
            </div>
            {next && now && (
              <div className="complete-prayer">
                <span>Shalat berikutnya</span>
                <strong>
                  {prayerLabel[next.name]} {formatClock(next.time)} · {formatCountdown(now, next.time)}
                </strong>
              </div>
            )}
            <div className="dialog-actions">
              <button
                type="button"
                className="dialog-btn-secondary"
                onClick={() => {
                  setShowCompleteModal(false);
                  setShowResetConfirm(true);
                }}
              >
                Mulai ulang
              </button>
              <button
                type="button"
                className="dialog-btn-primary"
                onClick={() => setShowCompleteModal(false)}
              >
                Selesai
              </button>
            </div>
          </section>
        </div>
      )}

      <ConfirmDialog
        isOpen={showResetConfirm}
        title="Mulai ulang progres?"
        message={`Semua progres ${periodLabel[activePeriod].toLowerCase()} akan dikembalikan ke awal.`}
        confirmLabel="Mulai ulang"
        onConfirm={() => {
          resetAllProgress();
          setShowResetConfirm(false);
        }}
        onCancel={() => setShowResetConfirm(false)}
      />
    </div>
  );
};

export default DzikrSlider;
