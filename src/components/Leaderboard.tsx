'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useActivePeriod } from '@/lib/useDzikrPeriod';
import { fetchLeaderboard, subscribeLeaderboard, type LeaderboardRow } from '@/lib/dzikrSync';
import { supabase, ensureAnonUser } from '@/lib/supabase';
import Icon from './Icon';

const Leaderboard: React.FC = () => {
  const activePeriod = useActivePeriod();
  const [rows, setRows] = useState<LeaderboardRow[]>([]);
  const [meId, setMeId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    ensureAnonUser().then((id) => active && setMeId(id));

    const load = async () => {
      const data = await fetchLeaderboard();
      if (active) {
        setRows(data);
        setLoading(false);
      }
    };
    load();

    // Re-fetch whenever anyone's score changes.
    const unsub = subscribeLeaderboard(load);
    return () => {
      active = false;
      unsub();
    };
  }, []);

  const rankClass = (rank: number) =>
    rank === 1 ? 'is-gold' : rank === 2 ? 'is-silver' : rank === 3 ? 'is-bronze' : '';

  return (
    <div className="subpage-shell">
      <div className={`reading-glow is-${activePeriod}`} aria-hidden="true" />

      <div className="subpage-inner">
        <header className="subpage-header">
          <Link href="/" className="icon-button" aria-label="Kembali">
            <Icon icon="fa-solid fa-chevron-left" size={14} />
          </Link>
          <h1 className="subpage-title">Peringkat Hari Ini</h1>
          <span className="subpage-header-spacer" aria-hidden="true" />
        </header>

        {!supabase ? (
          <div className="subpage-empty-card">
            <Icon icon="fa-solid fa-trophy" size={24} className="subpage-empty-icon" />
            <p>Papan peringkat sedang tidak tersedia saat ini.</p>
            <Link href="/" className="subpage-cta">
              Kembali berdzikr
            </Link>
          </div>
        ) : loading ? (
          <div className="subpage-empty">Memuat peringkat…</div>
        ) : rows.length === 0 ? (
          <div className="subpage-empty-card">
            <Icon icon="fa-solid fa-trophy" size={24} className="subpage-empty-icon" />
            <p>Belum ada yang berdzikr hari ini. Jadilah yang pertama!</p>
            <Link href="/" className="subpage-cta">
              Mulai berdzikr
            </Link>
          </div>
        ) : (
          <div className="subpage-list">
            {rows.map((r, i) => {
              const rank = i + 1;
              const isMe = r.user_id === meId;
              return (
                <div
                  key={r.user_id}
                  className={`leaderboard-row ${isMe ? 'is-me' : ''}`}
                >
                  <span className={`leaderboard-rank ${rankClass(rank)}`}>{rank}</span>
                  <span className="leaderboard-name">
                    {r.display_name}
                    {isMe ? ' (kamu)' : ''}
                  </span>
                  <span className="leaderboard-score">{r.total}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default Leaderboard;
