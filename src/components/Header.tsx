'use client';

import React, { useState } from 'react';
import { useDzikrStore } from '@/store/dzikrStore';
import { useFocusMode } from '@/lib/useFocusMode';
import { useActivePeriod } from '@/lib/useDzikrPeriod';
import { periodLabel } from '@/lib/dzikrPeriod';
import Settings from './Settings';
import ConfirmDialog from './ConfirmDialog';
import Icon from './Icon';

const Header: React.FC = () => {
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const { resetAllProgress } = useDzikrStore();
  const { enterFocusMode } = useFocusMode();
  const activePeriod = useActivePeriod();

  const handleSettingsClick = () => {
    setIsSettingsOpen(true);
  };

  return (
    <>
      <header className="app-header">
        <div className="header-left">
          <button
            className="icon-button"
            type="button"
            onClick={() => setIsResetConfirmOpen(true)}
            aria-label={`Atur ulang progres ${periodLabel[activePeriod].toLowerCase()}`}
            title="Mulai ulang progres"
          >
            <Icon icon="fa-solid fa-rotate-left" size={14} />
          </button>
        </div>

        <div className="app-brand" aria-label="Tap Tap Dzikr">
          <span className="app-brand-mark">d.</span>
          <span className="app-brand-copy">
            <strong>Tap Tap Dzikr</strong>
            <span>{periodLabel[activePeriod]}</span>
          </span>
        </div>

        <div className="header-actions">
          <button
            className="icon-button"
            type="button"
            onClick={enterFocusMode}
            aria-label="Mode fokus layar penuh"
            title="Mode fokus — hanya kartu dzikr"
          >
            <Icon icon="fa-solid fa-expand" size={14} />
          </button>

          <button
            className="icon-button"
            type="button"
            id="settings-button"
            onClick={handleSettingsClick}
            aria-label="Buka pengaturan"
            title="Pengaturan"
          >
            <Icon icon="fa-solid fa-sliders" size={15} />
          </button>
        </div>
      </header>

      <Settings isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />

      <ConfirmDialog
        isOpen={isResetConfirmOpen}
        title="Mulai ulang progres?"
        message={`Semua progres ${periodLabel[activePeriod].toLowerCase()} akan dikembalikan ke awal.`}
        confirmLabel="Mulai ulang"
        onConfirm={() => {
          resetAllProgress();
          setIsResetConfirmOpen(false);
        }}
        onCancel={() => setIsResetConfirmOpen(false)}
      />
    </>
  );
};

export default Header;
