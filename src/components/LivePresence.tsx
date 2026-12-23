'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { useDzikrStore } from '@/store/dzikrStore';
import { getDzikrList } from '@/data/dzikrData';
import { useActivePeriod } from '@/lib/useDzikrPeriod';
import { updatePresence, usePresence } from '@/lib/usePresence';
import { useDayStats } from '@/lib/useDayStats';
import { supabase } from '@/lib/supabase';
import { formatId } from '@/lib/formatId';

/**
 * Ambient "you are not alone" strip on the main dzikr screen: how many people
 * are reading right now and everyone's dzikr today. Opens the community page.
 * Who exactly is here is announced by PresenceBanner.
 */
const LivePresence: React.FC = () => {
  const currentIndex = useDzikrStore((s) => s.currentIndex);
  const period = useActivePeriod();
  const tag = getDzikrList(period)[currentIndex]?.category ?? '';
  const { ready, count } = usePresence();
  const stats = useDayStats();

  useEffect(() => {
    updatePresence({ tag });
  }, [tag]);

  if (!supabase) return null;

  return (
    <div className="live-presence">
      <Link href="/community" className="live-pill" aria-label="Buka halaman Bersama Berdzikr">
        <span className={`live-dot ${ready ? 'is-live' : ''}`} aria-hidden="true" />
        {ready ? (
          <span>
            <strong>{formatId(count)}</strong> sedang berdzikr
          </span>
        ) : (
          <span>Berdzikr bersama</span>
        )}
        {stats && (
          <>
            <span className="live-sep" aria-hidden="true">·</span>
            <span>
              <strong>{formatId(stats.total)}</strong> dzikr hari ini
            </span>
          </>
        )}
        <span className="live-chevron" aria-hidden="true">›</span>
      </Link>
    </div>
  );
};

export default LivePresence;
