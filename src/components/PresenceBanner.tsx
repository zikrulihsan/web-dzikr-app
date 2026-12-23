'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useDzikrStore } from '@/store/dzikrStore';
import { usePresence, type PresenceEvent, type PresentPerson } from '@/lib/usePresence';
import { DEFAULT_DISPLAY_NAME } from '@/lib/dzikrSync';
import { periodLabel } from '@/lib/dzikrPeriod';
import { formatId } from '@/lib/formatId';
import { supabase } from '@/lib/supabase';
import type { DzikrPeriod } from '@/data/dzikrData';

// How long a banner stays down, and the pause before the next one may drop.
const SHOW_MS = 4500;
const GAP_MS = 1600;
// With nothing new happening, remind the reader who else is here this often.
const AMBIENT_MS = 28_000;
// The first banner waits a moment so it doesn't land on top of the page load.
const FIRST_DELAY_MS = 3500;
// An event older than this is stale by the time its turn comes; skip it.
const EVENT_TTL_MS = 30_000;
// Hold banners while the reader is busy with one of these on screen.
const BUSY_SELECTOR = '.onboarding, .settings-overlay, .focus-menu-panel';

interface BannerMessage {
  id: string;
  name: string;
  action: string;
  detail: string;
  tone: 'live' | 'done';
}

const GRADIENTS = [
  'linear-gradient(135deg,#3f7a5f,#24493a)',
  'linear-gradient(135deg,#8a6d3b,#5a4524)',
  'linear-gradient(135deg,#3d6b80,#244252)',
  'linear-gradient(135deg,#6e5684,#46355a)',
  'linear-gradient(135deg,#8a4f4f,#5a3030)',
];

const gradientFor = (key: string) => {
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) hash = (hash * 31 + key.charCodeAt(i)) | 0;
  return GRADIENTS[Math.abs(hash) % GRADIENTS.length];
};

const nameOf = (name: string) => name.trim() || DEFAULT_DISPLAY_NAME;

const roundLabel = (period?: string) =>
  period && period in periodLabel ? periodLabel[period as DzikrPeriod] : 'dzikir hari ini';

function fromEvent(event: PresenceEvent, together: number): BannerMessage {
  if (event.kind === 'done') {
    return {
      id: event.id,
      name: nameOf(event.name),
      action: `selesai ${roundLabel(event.period)}`,
      detail: 'Masya Allah, semoga istiqamah',
      tone: 'done',
    };
  }
  return {
    id: event.id,
    name: nameOf(event.name),
    action: 'baru mulai berdzikr',
    detail: together > 1 ? `${formatId(together)} orang berdzikr bersamamu sekarang` : 'bersamamu sekarang',
    tone: 'live',
  };
}

function fromPerson(person: PresentPerson, together: number): BannerMessage {
  return {
    id: `${person.key}-ambient-${Date.now()}`,
    name: nameOf(person.name),
    action: 'sedang berdzikr',
    detail: person.tag
      ? `membaca ${person.tag}`
      : `${formatId(together)} orang berdzikr bersamamu sekarang`,
    tone: 'live',
  };
}

// Preview data for `?demo=bersama`, so the banner can be seen before a
// Supabase project is connected. Never shown otherwise.
const DEMO: BannerMessage[] = [
  { id: 'd1', name: 'Ahmad', action: 'sedang berdzikr', detail: 'membaca Ayat Kursi', tone: 'live' },
  { id: 'd2', name: 'Fatimah', action: 'baru mulai berdzikr', detail: '12 orang berdzikr bersamamu sekarang', tone: 'live' },
  { id: 'd3', name: 'Hamba Allah', action: 'selesai Dzikir Pagi', detail: 'Masya Allah, semoga istiqamah', tone: 'done' },
];

/**
 * A small notification that drops from the top of the screen, marketplace
 * style, saying who else is reading: "Ahmad sedang berdzikr", "Fatimah baru
 * mulai berdzikr", "… selesai Dzikir Pagi". New arrivals and
 * finished rounds go first; when it's quiet, someone already here is named
 * now and then. Tapping it opens the community page; swiping it up hides it.
 */
const PresenceBanner: React.FC = () => {
  const enabled = useDzikrStore((s) => s.settings.showPresenceBanner ?? true);
  const { people, events } = usePresence();
  const [demo, setDemo] = useState(false);
  const [message, setMessage] = useState<BannerMessage | null>(null);
  const [visible, setVisible] = useState(false);

  const others = useMemo(() => people.filter((p) => !p.isMe), [people]);
  const together = people.length;

  // Read through refs inside the scheduler so it runs on one steady clock.
  const othersRef = useRef(others);
  const togetherRef = useRef(together);
  const queueRef = useRef<PresenceEvent[]>([]);
  const seenRef = useRef<Set<string>>(new Set());
  const lastShownRef = useRef(0);
  const lastKeyRef = useRef<string | null>(null);
  const busyRef = useRef(false);
  const touchY = useRef<number | null>(null);
  othersRef.current = others;
  togetherRef.current = together;

  useEffect(() => {
    try {
      setDemo(new URLSearchParams(window.location.search).get('demo') === 'bersama');
    } catch {
      setDemo(false);
    }
  }, []);

  // Queue events we haven't announced yet, oldest first.
  useEffect(() => {
    const fresh = events.filter((e) => !seenRef.current.has(e.id)).reverse();
    fresh.forEach((e) => seenRef.current.add(e.id));
    queueRef.current.push(...fresh);
  }, [events]);

  useEffect(() => {
    if (!enabled || (!supabase && !demo)) return;
    let hideTimer: number | undefined;
    let demoIndex = 0;
    const startedAt = Date.now();

    const show = (next: BannerMessage, key: string | null) => {
      busyRef.current = true;
      lastShownRef.current = Date.now();
      lastKeyRef.current = key;
      setMessage(next);
      setVisible(true);
      hideTimer = window.setTimeout(() => {
        setVisible(false);
        hideTimer = window.setTimeout(() => {
          busyRef.current = false;
        }, GAP_MS);
      }, SHOW_MS);
    };

    const tick = () => {
      if (busyRef.current || document.hidden || document.querySelector(BUSY_SELECTOR)) return;
      const now = Date.now();
      if (now - startedAt < FIRST_DELAY_MS) return;

      if (demo) {
        if (now - lastShownRef.current < 6000) return;
        show(DEMO[demoIndex % DEMO.length], null);
        demoIndex += 1;
        return;
      }

      const current = othersRef.current;
      while (queueRef.current.length) {
        const event = queueRef.current.shift()!;
        // Skip stale news and people who have already left.
        if (now - event.at > EVENT_TTL_MS || !current.some((p) => p.key === event.key)) continue;
        show(fromEvent(event, togetherRef.current), event.key);
        return;
      }

      if (current.length === 0 || now - lastShownRef.current < AMBIENT_MS) return;
      // Naming the same lone companion every half minute gets old fast.
      if (current.length === 1 && current[0].key === lastKeyRef.current && now - lastShownRef.current < AMBIENT_MS * 3) {
        return;
      }
      const pool = current.length > 1 ? current.filter((p) => p.key !== lastKeyRef.current) : current;
      const person = pool[Math.floor(Math.random() * pool.length)];
      show(fromPerson(person, togetherRef.current), person.key);
    };

    // First ambient banner may come right after the opening delay.
    lastShownRef.current = Date.now() - AMBIENT_MS + FIRST_DELAY_MS;
    const timer = window.setInterval(tick, 700);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(hideTimer);
      busyRef.current = false;
      setVisible(false);
    };
  }, [enabled, demo]);

  if (!message) return null;

  return (
    <div className={`presence-banner-wrap ${visible ? 'is-visible' : ''}`} aria-live="polite">
      <Link
        href="/community"
        className={`presence-banner is-${message.tone}`}
        tabIndex={visible ? 0 : -1}
        aria-hidden={!visible}
        onTouchStart={(event) => {
          touchY.current = event.touches[0]?.clientY ?? null;
        }}
        onTouchMove={(event) => {
          const start = touchY.current;
          const y = event.touches[0]?.clientY;
          if (start !== null && y !== undefined && start - y > 24) {
            touchY.current = null;
            setVisible(false);
          }
        }}
      >
        <span className="presence-banner-avatar" style={{ background: gradientFor(message.name) }} aria-hidden="true">
          {message.name[0]?.toUpperCase() ?? 'H'}
          <span className={`presence-banner-badge is-${message.tone}`} />
        </span>
        <span className="presence-banner-copy">
          <span className="presence-banner-title">
            <strong>{message.name}</strong> {message.action}
          </span>
          <span className="presence-banner-detail">{message.detail}</span>
        </span>
        <span className="presence-banner-time" aria-hidden="true">
          {message.tone === 'done' ? 'baru saja' : 'sekarang'}
        </span>
      </Link>
    </div>
  );
};

export default PresenceBanner;
