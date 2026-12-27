import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { DzikrPeriod } from '@/data/dzikrData';

/** Local calendar day, so a round started after midnight counts as a new day. */
export const todayKey = (now: Date = new Date()): string =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

type RoundKey = `${string}:${DzikrPeriod}`;

interface WidgetState {
  /** Reps done per dzikr id, for one day and one period. Older rounds are dropped. */
  rounds: Record<RoundKey, Record<number, number>>;
  increment: (round: RoundKey, dzikrId: number, target: number) => number;
  resetRound: (round: RoundKey) => void;
}

/**
 * The widget keeps its own small progress store instead of the app's: it lives
 * inside other apps (where the browser partitions storage per host anyway) and
 * starts fresh every day, so the reader never opens it to yesterday's ticks.
 */
export const useWidgetStore = create<WidgetState>()(
  persist(
    (set, get) => ({
      rounds: {},
      increment: (round, dzikrId, target) => {
        const current = get().rounds[round] ?? {};
        const next = Math.min((current[dzikrId] ?? 0) + 1, target);
        // Keep only today's rounds so storage never grows.
        const day = round.split(':')[0];
        const kept = Object.fromEntries(
          Object.entries(get().rounds).filter(([key]) => key.startsWith(day)),
        ) as WidgetState['rounds'];
        set({ rounds: { ...kept, [round]: { ...current, [dzikrId]: next } } });
        return next;
      },
      resetRound: (round) => {
        set({ rounds: { ...get().rounds, [round]: {} } });
      },
    }),
    { name: 'dzikr-widget', version: 1 },
  ),
);

export const roundKey = (period: DzikrPeriod, now: Date = new Date()): RoundKey =>
  `${todayKey(now)}:${period}`;
