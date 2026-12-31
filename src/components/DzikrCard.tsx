'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useDzikrStore } from '@/store/dzikrStore';
import type { DzikrItem } from '@/data/dzikrData';
import Icon from './Icon';

interface DzikrCardProps {
  dzikr: DzikrItem;
  /** Which half of the card was tapped (right reads on, left goes back), and where. */
  onTap?: (side: 'left' | 'right', point: [x: number, y: number]) => void;
}

const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

const toArabicNumerals = (num: number): string =>
  String(num)
    .split('')
    .map((digit) => ARABIC_DIGITS[Number(digit)] ?? digit)
    .join('');

/**
 * Replaces U+06DD (۝), which renders as a missing-glyph tofu box in webfont
 * subsets, with a crisp circular mushaf-style ayah numeral badge.
 */
const renderArabicText = (text: string): React.ReactNode => {
  if (!text.includes('۝')) return text;

  const segments = text.split('۝');
  return segments.map((segment, index) => (
    <React.Fragment key={index}>
      {segment}
      {index < segments.length - 1 && (
        <span className="ayah-badge" aria-hidden="true">
          {toArabicNumerals(index + 1)}
        </span>
      )}
    </React.Fragment>
  ));
};

const renderDescriptionParagraphs = (description: string) =>
  description
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, index) => {
      const match = line.match(/^(Faedah|Hikmah):\s*(.+)$/);
      return (
        <span className="description-paragraph" key={index}>
          {match ? (
            <>
              <strong>{match[1]}:</strong> {match[2]}
            </>
          ) : (
            line
          )}
        </span>
      );
    });

const DzikrCard: React.FC<DzikrCardProps> = ({ dzikr, onTap }) => {
  const [expanded, setExpanded] = useState(false);
  const [tapSide, setTapSide] = useState<'left' | 'right' | null>(null);
  const tapTimerRef = useRef<number | null>(null);
  const { getProgress, getCompletionPercentage, settings } = useDzikrStore();

  useEffect(() => {
    return () => {
      if (tapTimerRef.current !== null) window.clearTimeout(tapTimerRef.current);
    };
  }, []);

  const progress = getProgress(dzikr.id);
  const percentage = getCompletionPercentage(dzikr.id);
  const isCompleted = progress >= dzikr.count;
  const arabicDensity =
    dzikr.arabic.length > 240
      ? 'is-long'
      : dzikr.arabic.length > 110
        ? 'is-medium'
        : '';
  const categoryPrefix = dzikr.category.startsWith('Membaca Surah ')
    ? 'Membaca surah'
    : dzikr.category.startsWith('Membaca ')
      ? 'Membaca'
      : 'Dzikir harian';
  const categoryTitle = dzikr.category
    .replace(/^Membaca Surah /, '')
    .replace(/^Membaca /, '');
  // One tap marks the whole dzikr, so the card shows how many times to read
  // and a single done mark instead of a running 0/3.
  const isOneTap = settings.countingMethod === 'penanda';
  const markerCount = Math.min(dzikr.count, 10);
  const filledMarkers = dzikr.count <= 10
    ? progress
    : Math.ceil((progress / dzikr.count) * markerCount);
  const arabicFontSize = settings.arabicFontSize ?? 'medium';
  const latinFontSize = settings.latinFontSize ?? 'medium';
  const translationFontSize = settings.translationFontSize ?? 'medium';

  const handleCardTap = (event: React.MouseEvent<HTMLElement>) => {
    const target = event.target as HTMLElement;
    if (!onTap || target.closest('button, a, input, label') || window.getSelection()?.toString()) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const side: 'left' | 'right' = event.clientX < rect.left + rect.width / 2 ? 'left' : 'right';
    setTapSide(side);
    if (tapTimerRef.current !== null) window.clearTimeout(tapTimerRef.current);
    tapTimerRef.current = window.setTimeout(() => setTapSide(null), 260);
    onTap(side, [event.clientX, event.clientY]);
  };

  return (
    <article
      className={`dzikr-card font-arabic-${arabicFontSize} font-latin-${latinFontSize} font-translation-${translationFontSize} ${onTap ? 'is-tappable' : ''} ${tapSide ? `is-tap-${tapSide}` : ''}`}
      onClick={handleCardTap}
    >
      <div className="card-head">
        <span className="card-eyebrow">{categoryPrefix}</span>
        <div className="card-title-row">
          <h1>{categoryTitle}</h1>
          {isOneTap ? (
            isCompleted && (
              <span className="done-mark" aria-label="Sudah dibaca">
                <Icon icon="fa-solid fa-check" size={11} />
              </span>
            )
          ) : (
            <span className="counter-badge" aria-label={`${progress} dari ${dzikr.count} bacaan`}>
              {progress} <span>/</span> {dzikr.count}
            </span>
          )}
        </div>

        {isOneTap ? (
          <span className="read-count">{dzikr.count}×</span>
        ) : (
          <div className="count-markers" aria-label={`Progres ${Math.round(percentage)} persen`}>
            {Array.from({ length: markerCount }, (_, index) => (
              <span
                className={`count-marker ${index < filledMarkers ? 'is-filled' : ''}`}
                key={index}
              />
            ))}
          </div>
        )}
      </div>

      <div className="dzikr-copy">
        <div
          className={`arabic dzikr-arabic ${arabicDensity}`}
          dir="rtl"
          lang="ar"
        >
          {renderArabicText(dzikr.arabic)}
        </div>

        {settings.showLatin && dzikr.latin && (
          <div className="dzikr-latin">{dzikr.latin}</div>
        )}

        {settings.showTranslation && (
          <p className="dzikr-translation">{dzikr.translation}</p>
        )}

        {dzikr.note && <p className="dzikr-note">{dzikr.note}</p>}
      </div>

      {settings.showDescription && (dzikr.description || dzikr.source) && (
        <button
          className="description-toggle"
          type="button"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
        >
          <span className="description-toggle-head">
            <span>Keterangan & sumber</span>
            <span aria-hidden="true">{expanded ? '−' : '+'}</span>
          </span>
          {expanded && (
            <span className="description-body">
              {dzikr.description && renderDescriptionParagraphs(dzikr.description)}
              {dzikr.source && <span className="description-source">Sumber: {dzikr.source}</span>}
            </span>
          )}
        </button>
      )}
    </article>
  );
};

export default DzikrCard;
