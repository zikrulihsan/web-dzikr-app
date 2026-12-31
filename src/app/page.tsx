'use client';

import React, { useCallback, useState } from 'react';
import Header from '@/components/Header';
import DzikrSlider from '@/components/DzikrSlider';
import FocusMenu from '@/components/FocusMenu';
import Onboarding from '@/components/Onboarding';
import StartScreen from '@/components/StartScreen';
import SkyBackdrop, { useSky } from '@/components/SkyBackdrop';
import { useFocusMode } from '@/lib/useFocusMode';
import { useDzikrStore } from '@/store/dzikrStore';
import { trackEvent } from '@/lib/analytics';

export default function Home() {
  const { isFocusMode, enterFocusMode } = useFocusMode();
  const currentIndex = useDzikrStore((state) => state.currentIndex);
  const [hasStarted, setHasStarted] = useState(false);
  const sky = useSky();

  // Every visit opens on the start screen; the tap that dismisses it is the
  // gesture the browser needs before it allows fullscreen.
  const handleStart = useCallback(() => {
    enterFocusMode();
    setHasStarted(true);
    trackEvent('dzikr_start');
  }, [enterFocusMode]);

  return (
    <div className={`app-shell ${isFocusMode ? 'is-focus' : ''}`}>
      {/* Spans behind both header and slider so Normal Mode has no horizontal sky seam. */}
      <SkyBackdrop sky={sky} variant="ambient" seed={currentIndex + 1} />

      <Header />

      <div className="app-body">
        <DzikrSlider sky={sky} />
      </div>

      {isFocusMode && hasStarted && <FocusMenu />}
      {isFocusMode && hasStarted && <Onboarding />}
      {!hasStarted && <StartScreen sky={sky} onStart={handleStart} />}
    </div>
  );
}
