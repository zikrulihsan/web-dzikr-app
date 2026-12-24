'use client';

import React, { useCallback, useRef, useState } from 'react';

interface Ripple {
  id: number;
  x: number;
  y: number;
}

const RIPPLE_MS = 1300;
// A burst of taps on a 100× dzikr shouldn't pile up dozens of layers.
const MAX_RIPPLES = 6;

/**
 * A drop of water where the screen was tapped: a bead that falls into the
 * surface and spreads in three thin rings. Returns the layer to render and a
 * function to call with the tap's position.
 */
export function useTapRipples() {
  const [ripples, setRipples] = useState<Ripple[]>([]);
  const nextId = useRef(0);

  const addRipple = useCallback((x: number, y: number) => {
    const id = nextId.current++;
    setRipples((current) => [...current.slice(-(MAX_RIPPLES - 1)), { id, x, y }]);
    window.setTimeout(() => {
      setRipples((current) => current.filter((ripple) => ripple.id !== id));
    }, RIPPLE_MS);
  }, []);

  const layer = (
    <div className="tap-ripples" aria-hidden="true">
      {ripples.map((ripple) => (
        <span className="tap-ripple" key={ripple.id} style={{ left: ripple.x, top: ripple.y }}>
          <span className="tap-ripple-ring" />
          <span className="tap-ripple-ring is-second" />
          <span className="tap-ripple-ring is-third" />
          <span className="tap-ripple-drop" />
        </span>
      ))}
    </div>
  );

  return { addRipple, layer };
}

/** Where a click happened, or the middle of the element for a keyboard press. */
export function clickPoint(event: React.MouseEvent<HTMLElement>): [number, number] {
  if (event.detail > 0) return [event.clientX, event.clientY];
  const rect = event.currentTarget.getBoundingClientRect();
  return [rect.left + rect.width / 2, rect.top + rect.height / 2];
}

export default useTapRipples;
