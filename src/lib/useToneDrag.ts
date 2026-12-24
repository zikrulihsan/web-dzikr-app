'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import { useDzikrStore, type DarkTone } from '@/store/dzikrStore';
import { useResolvedTheme } from './useResolvedTheme';

/** From light to darkest: what a drag down walks through, and a drag up back. */
export const TONES = [
  { id: 'terang', label: 'Terang', swatch: '#f3f0e8' },
  { id: 'abu', label: 'Gelap', swatch: '#212121' },
  { id: 'biru', label: 'Biru malam', swatch: '#0b1224' },
  { id: 'hitam', label: 'Hitam', swatch: '#000000' },
] as const;

// Finger travel per step: long enough that a step is a decision, short
// enough that light to black fits in one comfortable pull.
const STEP_PX = 72;
// Near the left and right edges a vertical drag always changes the tone,
// even on a dzikr long enough to scroll.
const EDGE_PX = 40;
const DECIDE_PX = 10;

/** Whether anything between the touched element and `area` scrolls up and down. */
function scrollsVertically(target: Node | null, area: HTMLElement): boolean {
  for (
    let node = target instanceof Element ? target : (target?.parentElement ?? null);
    node && node !== area.parentElement;
    node = node.parentElement
  ) {
    const overflow = getComputedStyle(node).overflowY;
    if ((overflow === 'auto' || overflow === 'scroll') && node.scrollHeight > node.clientHeight + 4)
      return true;
  }
  return false;
}

/**
 * Drag up and down on the reading screen to move between the palettes:
 * down is darker (light, grey, night blue, black), up is lighter. On a dzikr
 * that scrolls, a drag in the middle scrolls as usual and a drag along the
 * left or right edge changes the tone. Returns the tone to show in the
 * indicator while (and just after) a drag, or null.
 */
export function useToneDrag(areaRef: RefObject<HTMLElement>): number | null {
  const resolvedTheme = useResolvedTheme();
  const darkTone = useDzikrStore((state) => state.settings.darkTone ?? 'abu');
  const updateSettings = useDzikrStore((state) => state.updateSettings);
  const currentIndex = resolvedTheme === 'light' ? 0 : TONES.findIndex((tone) => tone.id === darkTone);
  const currentRef = useRef(currentIndex);
  currentRef.current = currentIndex;
  const [shown, setShown] = useState<number | null>(null);

  useEffect(() => {
    const area = areaRef.current;
    if (!area) return;

    let start: { x: number; y: number; index: number; allowed: boolean } | null = null;
    let decided = false;
    let claimed = false;
    let hideTimer = 0;

    const apply = (index: number) => {
      const tone = TONES[index].id;
      if (tone === 'terang') updateSettings({ theme: 'light' });
      else updateSettings({ theme: 'dark', darkTone: tone as DarkTone });
    };

    const begin = (x: number, y: number, target: EventTarget | null) => {
      if ((target as HTMLElement | null)?.closest?.('button, a, input, label, [role="dialog"]')) return;
      const scrollable = scrollsVertically(target as Node | null, area);
      const nearEdge = x < EDGE_PX || x > window.innerWidth - EDGE_PX;
      start = { x, y, index: currentRef.current, allowed: !scrollable || nearEdge };
      decided = false;
      claimed = false;
    };

    // True while this gesture is ours, so the caller can stop the scroll.
    const move = (x: number, y: number): boolean => {
      if (!start) return false;
      const dx = x - start.x;
      const dy = y - start.y;
      if (!decided) {
        if (Math.abs(dx) < DECIDE_PX && Math.abs(dy) < DECIDE_PX) return false;
        decided = true;
        claimed = start.allowed && Math.abs(dy) > Math.abs(dx) * 1.5;
        if (!claimed) {
          start = null;
          return false;
        }
        window.clearTimeout(hideTimer);
        setShown(start.index);
      }
      if (!claimed) return false;
      const index = Math.min(TONES.length - 1, Math.max(0, start.index + Math.round(dy / STEP_PX)));
      if (index !== currentRef.current) {
        currentRef.current = index;
        apply(index);
        if ('vibrate' in navigator) navigator.vibrate(6);
      }
      setShown(index);
      return true;
    };

    const end = () => {
      if (claimed) {
        hideTimer = window.setTimeout(() => setShown(null), 1100);
        // The release after a drag must not count as a tap on the card.
        const swallow = (event: MouseEvent) => {
          event.stopPropagation();
          event.preventDefault();
        };
        window.addEventListener('click', swallow, { capture: true, once: true });
        window.setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 400);
      }
      start = null;
      claimed = false;
    };

    const onTouchStart = (event: TouchEvent) => {
      if (event.touches.length !== 1) return;
      begin(event.touches[0].clientX, event.touches[0].clientY, event.target);
    };
    const onTouchMove = (event: TouchEvent) => {
      if (move(event.touches[0].clientX, event.touches[0].clientY) && event.cancelable)
        event.preventDefault();
    };
    let mouseDown = false;
    const onMouseDown = (event: MouseEvent) => {
      if (event.button !== 0) return;
      mouseDown = true;
      begin(event.clientX, event.clientY, event.target);
    };
    const onMouseMove = (event: MouseEvent) => {
      if (mouseDown) move(event.clientX, event.clientY);
    };
    const onMouseUp = () => {
      if (!mouseDown) return;
      mouseDown = false;
      end();
    };

    area.addEventListener('touchstart', onTouchStart, { passive: true });
    area.addEventListener('touchmove', onTouchMove, { passive: false });
    area.addEventListener('touchend', end);
    area.addEventListener('touchcancel', end);
    area.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.clearTimeout(hideTimer);
      area.removeEventListener('touchstart', onTouchStart);
      area.removeEventListener('touchmove', onTouchMove);
      area.removeEventListener('touchend', end);
      area.removeEventListener('touchcancel', end);
      area.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [areaRef, updateSettings]);

  return shown;
}
