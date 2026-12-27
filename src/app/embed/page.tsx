import type { Metadata } from 'next';
import DzikrWidget from '@/components/embed/DzikrWidget';

export const metadata: Metadata = {
  title: 'Widget Tap Tap Dzikr',
  description: 'Widget dzikir pagi dan petang untuk dipasang di app lain.',
  robots: { index: false },
};

/** What the iframe from public/widget.js loads. Options arrive as URL params. */
export default function EmbedPage() {
  return <DzikrWidget />;
}
