'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Header from '@/components/Header';
import DzikrSlider from '@/components/DzikrSlider';
import FocusMenu from '@/components/FocusMenu';
import Onboarding, { hasSeenOnboarding } from '@/components/Onboarding';
import StartScreen from '@/components/StartScreen';
import SkyBackdrop, { useSky } from '@/components/SkyBackdrop';
import { useFocusMode } from '@/lib/useFocusMode';
import { useDzikrStore } from '@/store/dzikrStore';
import { trackEvent } from '@/lib/analytics';

export default function Home() {
  const { isFocusMode, enterFocusMode } = useFocusMode();
  const currentIndex = useDzikrStore((state) => state.currentIndex);
  const updateSettings = useDzikrStore((state) => state.updateSettings);
  const [hasStarted, setHasStarted] = useState(false);
  const [isStartLeaving, setIsStartLeaving] = useState(false);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);
  const leaveTimerRef = useRef<number | null>(null);
  const sky = useSky();

  useEffect(() => {
    return () => {
      if (leaveTimerRef.current !== null) window.clearTimeout(leaveTimerRef.current);
    };
  }, []);

  const dismissStartScreen = useCallback(() => {
    setIsStartLeaving(true);
    if (leaveTimerRef.current !== null) window.clearTimeout(leaveTimerRef.current);
    leaveTimerRef.current = window.setTimeout(() => {
      setHasStarted(true);
      setIsStartLeaving(false);
    }, 240);
  }, []);

  // First visit opens the interactive 3-step setup so readers can personalize
  // theme, reader view, and tap mode smoothly; returning visits go straight in.
  const handleStart = useCallback(() => {
    if (isStartLeaving || isOnboardingOpen) return;
    trackEvent('dzikr_start');

    if (!hasSeenOnboarding()) {
      updateSettings({ focusMode: true });
      setIsOnboardingOpen(true);
      dismissStartScreen();
      return;
    }

    const preferFocus = useDzikrStore.getState().settings.focusMode;
    if (preferFocus) enterFocusMode();
    dismissStartScreen();
  }, [dismissStartScreen, enterFocusMode, isOnboardingOpen, isStartLeaving, updateSettings]);

  const handleCustomize = useCallback(() => {
    if (isStartLeaving || isOnboardingOpen) return;
    if (!hasSeenOnboarding()) {
      updateSettings({ focusMode: true });
    }
    setIsOnboardingOpen(true);
  }, [isOnboardingOpen, isStartLeaving, updateSettings]);

  const handleOnboardingComplete = useCallback(() => {
    setIsOnboardingOpen(false);
    const preferFocus = useDzikrStore.getState().settings.focusMode;
    if (preferFocus) enterFocusMode();
    if (!hasStarted) {
      setHasStarted(true);
      setIsStartLeaving(false);
    }
  }, [enterFocusMode, hasStarted]);

  return (
    <div className={`app-shell ${isFocusMode ? 'is-focus' : ''}`}>
      {/* Spans behind both header and slider so Normal Mode has no horizontal sky seam. */}
      <SkyBackdrop sky={sky} variant="ambient" seed={currentIndex + 1} />

      <Header />

      <div className="app-body">
        <DzikrSlider sky={sky} />
      </div>

      {isFocusMode && hasStarted && !isOnboardingOpen && <FocusMenu />}
      <Onboarding isOpen={isOnboardingOpen} onComplete={handleOnboardingComplete} />
      {!hasStarted && (
        <StartScreen
          sky={sky}
          isLeaving={isStartLeaving}
          onStart={handleStart}
          onCustomize={handleCustomize}
        />
      )}
    </div>
  );
}
