'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { defaultWidgetConfig, widgetQuery, type WidgetConfig } from '@/components/embed/widgetConfig';
import '@/styles/pasang.css';

const PUBLIC_URL = 'https://dzikir-harian.netlify.app';

type Mode = 'inline' | 'floating';

const ACCENTS: { label: string; value: string | null }[] = [
  { label: 'Hijau Tap Tap Dzikr', value: null },
  { label: 'Teal', value: '0e7c66' },
  { label: 'Biru', value: '2563eb' },
  { label: 'Ungu', value: '7c3aed' },
  { label: 'Emas', value: 'c9971c' },
];

function buildSnippet(origin: string, mode: Mode, config: WidgetConfig): string {
  const attrs: string[] = [];
  if (mode === 'inline') attrs.push('data-target="#dzikir"');
  if (config.theme !== 'auto') attrs.push(`data-theme="${config.theme}"`);
  if (config.period !== 'auto') attrs.push(`data-period="${config.period}"`);
  if (config.accent) attrs.push(`data-accent="${config.accent}"`);
  if (!config.showTranslation) attrs.push('data-terjemah="0"');
  if (config.showLatin) attrs.push('data-latin="1"');
  const tag = `<script src="${origin}/widget.js"${attrs.length ? `\n  ${attrs.join('\n  ')}` : ''}\n  async></script>`;
  return mode === 'inline' ? `<div id="dzikir"></div>\n${tag}` : tag;
}

function Choice<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div className="ps-choice" role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          className={value === option.value ? 'is-on' : ''}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** How another app adds the dzikr widget: pick options, see it live, copy the code. */
export default function InstallPage() {
  const [origin, setOrigin] = useState(PUBLIC_URL);
  const [mode, setMode] = useState<Mode>('inline');
  const [config, setConfig] = useState<WidgetConfig>(defaultWidgetConfig);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    // Deploy previews hand out code that points at themselves.
    setOrigin(window.location.origin);
  }, []);

  const update = (patch: Partial<WidgetConfig>) => setConfig((current) => ({ ...current, ...patch }));
  const snippet = useMemo(() => buildSnippet(origin, mode, config), [origin, mode, config]);
  const embedUrl = `${origin}/embed${widgetQuery(config)}`;

  const copy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      window.setTimeout(() => setCopied(null), 1600);
    } catch {
      setCopied(null);
    }
  };

  return (
    <div className="ps-page">
      <div className="ps-wrap">
        <header className="ps-hero">
          <a href="/" className="ps-brand">
            <span className="ps-mark">d.</span> Tap Tap Dzikr
          </a>
          <h1>Pasang dzikir pagi &amp; petang di app kamu</h1>
          <p>
            Banyak app muslim punya jadwal shalat, Al-Qur&apos;an, atau kajian, tapi belum ada dzikirnya. Tempel satu
            baris kode, dan penggunamu bisa berdzikir di sana, bersama orang lain yang sedang berdzikir di waktu yang
            sama. Gratis, tanpa daftar, tanpa iklan.
          </p>
        </header>

        <section className="ps-builder">
          <div className="ps-options">
            <div className="ps-field">
              <span className="ps-label">Bentuk</span>
              <Choice
                label="Bentuk widget"
                value={mode}
                onChange={setMode}
                options={[
                  { value: 'inline', label: 'Di dalam halaman' },
                  { value: 'floating', label: 'Tombol mengambang' },
                ]}
              />
            </div>
            <div className="ps-field">
              <span className="ps-label">Tema</span>
              <Choice
                label="Tema"
                value={config.theme}
                onChange={(theme) => update({ theme })}
                options={[
                  { value: 'auto', label: 'Ikut perangkat' },
                  { value: 'light', label: 'Terang' },
                  { value: 'dark', label: 'Gelap' },
                ]}
              />
            </div>
            <div className="ps-field">
              <span className="ps-label">Dzikir</span>
              <Choice
                label="Waktu dzikir"
                value={config.period}
                onChange={(period) => update({ period })}
                options={[
                  { value: 'auto', label: 'Ikut waktu shalat' },
                  { value: 'pagi', label: 'Pagi' },
                  { value: 'petang', label: 'Petang' },
                ]}
              />
            </div>
            <div className="ps-field">
              <span className="ps-label">Warna</span>
              <div className="ps-swatches">
                {ACCENTS.map((accent) => (
                  <button
                    key={accent.label}
                    type="button"
                    aria-label={accent.label}
                    aria-pressed={config.accent === accent.value}
                    className={config.accent === accent.value ? 'is-on' : ''}
                    style={{ background: accent.value ? `#${accent.value}` : '#173d32' }}
                    onClick={() => update({ accent: accent.value })}
                  />
                ))}
              </div>
            </div>
            <div className="ps-field ps-toggles">
              <label>
                <input
                  type="checkbox"
                  checked={config.showTranslation}
                  onChange={(event) => update({ showTranslation: event.target.checked })}
                />
                Terjemahan
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={config.showLatin}
                  onChange={(event) => update({ showLatin: event.target.checked })}
                />
                Latin
              </label>
            </div>

            <div className="ps-code">
              <div className="ps-code-head">
                <span>Tempel di HTML app kamu</span>
                <button type="button" onClick={() => copy(snippet, 'snippet')}>
                  {copied === 'snippet' ? 'Tersalin' : 'Salin'}
                </button>
              </div>
              <pre><code>{snippet}</code></pre>
            </div>
          </div>

          <div className={`ps-preview is-${mode}`} aria-label="Pratinjau widget">
            <div className="ps-phone">
              <div className="ps-fake-app">
                <div className="ps-fake-bar">
                  <span>Waktu Shalat</span>
                  <span className="ps-fake-dot" />
                </div>
                <div className="ps-fake-card">
                  <small>Berikutnya</small>
                  <strong>Ashar · 15:12</strong>
                </div>
                {mode === 'inline' ? (
                  <div className="ps-embed">
                    <iframe key={embedUrl} src={embedUrl} title="Pratinjau widget dzikir" />
                  </div>
                ) : (
                  <>
                    <div className="ps-fake-lines">
                      <span />
                      <span />
                      <span />
                    </div>
                    <div className="ps-float-panel">
                      <iframe key={embedUrl} src={embedUrl} title="Pratinjau widget dzikir" />
                    </div>
                    <span className="ps-float-btn">Dzikir</span>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>

        <section className="ps-notes">
          <article>
            <h2>App Android atau iOS</h2>
            <p>
              Buka alamat ini di WebView, misalnya di tab atau bottom sheet &quot;Dzikir&quot;. Opsi yang sama
              ditulis di alamatnya.
            </p>
            <div className="ps-inline-code">
              <code>{embedUrl}</code>
              <button type="button" onClick={() => copy(embedUrl, 'url')}>
                {copied === 'url' ? 'Tersalin' : 'Salin'}
              </button>
            </div>
          </article>
          <article>
            <h2>Tahu saat penggunamu selesai</h2>
            <p>Widget mengirim event ke halamanmu, misalnya untuk memberi lencana atau ucapan.</p>
            <pre>
              <code>{`window.addEventListener('taptapdzikr:complete', (e) => {
  // e.detail.period: 'pagi' atau 'petang'
});`}</code>
            </pre>
          </article>
          <article>
            <h2>Privasi</h2>
            <p>
              Progres disimpan di perangkat pengguna dan direset setiap hari. Tidak ada login, dan app kamu hanya
              menerima jumlah dzikir yang selesai, bukan data pengguna.
            </p>
          </article>
        </section>

        <footer className="ps-foot">
          <a href="/widget-demo.html">Lihat contoh app yang memasang widget</a>
        </footer>
      </div>
    </div>
  );
}
