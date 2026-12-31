'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Swiper, SwiperSlide } from 'swiper/react';
import type { Swiper as SwiperType } from 'swiper';
import 'swiper/css';
import '@/styles/swiper-custom.css';
import { getDzikrList, type DzikrPeriod } from '@/data/dzikrData';
import { useDzikrStore } from '@/store/dzikrStore';
import { useScoreSync } from '@/lib/useScoreSync';
import { usePeriodWatcher } from '@/lib/useDzikrPeriod';
import { periodLabel } from '@/lib/dzikrPeriod';
import type { SkyState } from '@/lib/sky';
import DzikrCard from './DzikrCard';
import CompletionMoment from './CompletionMoment';
import ConfirmDialog from './ConfirmDialog';
import { clickPoint, useTapRipples } from './TapRipples';
import { trackEvent } from '@/lib/analytics';
import Icon from './Icon';

interface DzikrSliderProps {
  sky: SkyState | null;
}

// A tap on the right of the card counts (and, once the dzikr is done, slides
// on to the next card, the same as a swipe); a tap on the left slides back to
// the previous one.

const DzikrSlider: React.FC<DzikrSliderProps> = ({ sky }) => {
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
  const contentContainerRef = useRef<HTMLDivElement>(null);
  const previousPeriodRef = useRef<DzikrPeriod | null>(null);
  const previousCompletionRef = useRef<{ period: DzikrPeriod; completed: number } | null>(null);
  const [showCompletion, setShowCompletion] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const closeCompletion = useCallback(() => setShowCompletion(false), []);
  const { addRipple, layer: rippleLayer } = useTapRipples();

  useScoreSync();
  const activePeriod = usePeriodWatcher();
  const dzikrList = getDzikrList(activePeriod);
  // A stored index can outlive the list it belonged to (petang is shorter).
  const activeIndex = Math.min(Math.max(currentIndex, 0), dzikrList.length - 1);

  const scrollContentToTop = () => {
    if (contentContainerRef.current) contentContainerRef.current.scrollTop = 0;
  };

  useEffect(() => {
    setIsClient(true);
    const handleKeyDown = (event: KeyboardEvent) => {
      if (showCompletion || showResetConfirm) return;
      if (event.key === 'ArrowRight' && activeIndex < dzikrList.length - 1) {
        setCurrentIndex(activeIndex + 1);
      } else if (event.key === 'ArrowLeft' && activeIndex > 0) {
        setCurrentIndex(activeIndex - 1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeIndex, dzikrList.length, setCurrentIndex, showCompletion, showResetConfirm]);

  // Crossing into the other part of the day starts a fresh reading session.
  useEffect(() => {
    if (previousPeriodRef.current && previousPeriodRef.current !== activePeriod) {
      setCurrentIndex(0);
      setShowCompletion(false);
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

  // Keep SSR and initial client hydration in sync before localStorage hydrates.
  const displayIndex = isClient ? activeIndex : 0;
  const displayCompletedCount = isClient ? completedCount : 0;
  const displayAllCompleted = isClient && allCompleted;

  // The closing moment plays when the round is finished here and now, not
  // when the app opens on a round that was already done.
  useEffect(() => {
    if (!isClient) return;
    const previous = previousCompletionRef.current;
    previousCompletionRef.current = { period: activePeriod, completed: completedCount };
    if (
      previous &&
      previous.period === activePeriod &&
      previous.completed < dzikrList.length &&
      completedCount === dzikrList.length
    ) {
      setShowCompletion(true);
      trackEvent('dzikr_round_complete', { period: activePeriod });
    }
  }, [isClient, activePeriod, completedCount, dzikrList.length]);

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

  const handleCardTap = (side: 'left' | 'right', point: [number, number]) => {
    if (side === 'left') {
      if (activeIndex === 0) return;
      addRipple(...point);
      movePrevious();
      return;
    }
    addRipple(...point);
    handleIncrement();
  };

  const handleIncrement = () => {
    if (isCompleted) {
      if (!isLastCard) {
        moveNext();
      } else if (allCompleted) {
        setShowCompletion(true);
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
      if (!willCompleteAll && !isLastCard) {
        moveNext();
      } else if (!willCompleteAll && isLastCard) {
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
      ? 'Lihat momen dzikr selesai'
      : isLastCard && firstUnfinishedIndex !== -1
        ? 'Buka dzikr yang belum selesai'
        : 'Lanjut ke dzikr berikutnya'
    : settings.countingMethod === 'penanda'
      ? 'Tandai selesai'
      : 'Tambah hitungan';

  return (
    <div className="slider-shell">
      <div
        className="top-progress"
        role="progressbar"
        aria-label="Progres dzikr"
        aria-valuemin={0}
        aria-valuemax={dzikrList.length}
        aria-valuenow={displayCompletedCount}
      >
        <span style={{ width: `${(displayCompletedCount / dzikrList.length) * 100}%` }} />
      </div>

      <div className="progress-rail" aria-label="Daftar progres dzikr">
        {dzikrList.map((dzikr, index) => {
          const completed = isClient && getCompletionPercentage(dzikr.id) === 100;
          const active = index === displayIndex;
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
          onClick={() => setCurrentIndex(Math.max(0, displayIndex - 1))}
          disabled={displayIndex === 0}
          aria-label="Dzikr sebelumnya"
        >
          ‹
        </button>
        <span>
          {displayIndex + 1} / {dzikrList.length}
          {displayAllCompleted ? ' · Selesai' : ''}
        </span>
        <button
          type="button"
          onClick={() => setCurrentIndex(Math.min(dzikrList.length - 1, displayIndex + 1))}
          disabled={displayIndex === dzikrList.length - 1}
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
            onClick={(event) => {
              addRipple(...clickPoint(event));
              handleIncrement();
            }}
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

      {rippleLayer}

      {showCompletion && (
        <CompletionMoment
          period={activePeriod}
          sky={sky}
          dzikrCount={dzikrList.length}
          totalReps={totalRepsRead}
          onClose={closeCompletion}
          onRestart={() => {
            setShowCompletion(false);
            setShowResetConfirm(true);
          }}
        />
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
