'use client';

import React from 'react';
import Link from 'next/link';
import { totalCompleted, useDzikrStore } from '@/store/dzikrStore';
import { useActivePeriod } from '@/lib/useDzikrPeriod';
import { usePresence } from '@/lib/usePresence';
import Icon from './Icon';

// Avatar gradients cycled across anonymous presence rows.
const AVATARS = [
  'linear-gradient(135deg,#3a4d44,#26332e)',
  'linear-gradient(135deg,#4a4233,#2f2a20)',
  'linear-gradient(135deg,#33454d,#222e33)',
  'linear-gradient(135deg,#44384a,#2c2430)',
  'linear-gradient(135deg,#4a3a3a,#2f2424)',
];

const formatId = (n: number) => n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');

const CommunityPresence: React.FC = () => {
  const progress = useDzikrStore((state) => state.progress);
  const activePeriod = useActivePeriod();
  const myTotal = totalCompleted(progress);
  // Real shared presence via Supabase Realtime.
  const { count: live, people } = usePresence('', myTotal);

  return (
    <div className="subpage-shell">
      <div className={`reading-glow is-${activePeriod}`} aria-hidden="true" />

      <div className="subpage-inner">
        <header className="subpage-header">
          <Link href="/" className="icon-button" aria-label="Kembali">
            <Icon icon="fa-solid fa-chevron-left" size={14} />
          </Link>
          <h1 className="subpage-title">Bersama Berdzikr</h1>
          <Link href="/leaderboard" className="icon-button" aria-label="Peringkat">
            <Icon icon="fa-solid fa-trophy" size={14} />
          </Link>
        </header>

        <div className="community-hero">
          <div className="community-orb" aria-hidden="true">
            <span className="community-pulse" />
            <span className="community-pulse is-late" />
            <div className="community-orb-core">
              <div className="community-orb-count">{formatId(live)}</div>
              <div className="community-orb-label">SEKARANG</div>
            </div>
          </div>

          <h2 className="community-hero-heading">
            {live > 0 ? 'sedang berdzikr sekarang' : 'Belum ada yang aktif sekarang'}
          </h2>
          <p className="community-hero-sub">
            {live > 0
              ? 'Kamu tidak sendiri — banyak yang sedang mengingat Allah bersamamu.'
              : 'Mulai dzikirmu hari ini dan jadilah yang pertama menghidupkan suasana.'}
          </p>
        </div>

        <div className="subpage-divider">
          <span>Beberapa di antara mereka</span>
          <span className="subpage-divider-line" aria-hidden="true" />
        </div>

        <div className="subpage-list">
          {people.length === 0 ? (
            <div className="subpage-empty">
              Menunggu sahabat dzikir lain bergabung…
            </div>
          ) : (
            people.map((p, i) => (
              <div key={p.key} className="community-row">
                <div
                  className="community-avatar"
                  style={{ background: AVATARS[i % AVATARS.length] }}
                  aria-hidden="true"
                />
                <div className="community-row-body">
                  <div className="community-row-top">
                    <span className="community-row-name">Hamba Allah</span>
                    <span className="community-row-time">sekarang</span>
                  </div>
                  <div className="community-row-meta">
                    <span>membaca</span>
                    <span className="community-tag">{p.tag || 'Berdzikr'}</span>
                  </div>
                </div>
                <div className="community-row-total">
                  <strong>{p.total}</strong>
                  <span>dibaca</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default CommunityPresence;
