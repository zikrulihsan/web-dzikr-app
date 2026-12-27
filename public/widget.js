/*!
 * Tap Tap Dzikr widget — tempel dzikir pagi & petang di app atau website kamu.
 *
 *   <script src="https://dzikir-harian.netlify.app/widget.js" async></script>
 *
 * Tanpa opsi, muncul tombol mengambang di pojok kanan bawah. Untuk menaruhnya
 * di dalam halaman, beri wadah dan arahkan ke sana:
 *
 *   <div id="dzikir"></div>
 *   <script src=".../widget.js" data-target="#dzikir" async></script>
 *
 * Opsi (atribut data-*): theme (auto|light|dark), period (auto|pagi|petang),
 * accent (hex, mis. 0e7c66), terjemah (1|0), latin (0|1), position (right|left),
 * label (teks tombol mengambang).
 *
 * Event di window: "taptapdzikr:dzikr" tiap satu dzikir selesai, dan
 * "taptapdzikr:complete" saat semua dzikir pagi/petang selesai (event.detail).
 * API: TapTapDzikr.open(), .close(), .toggle(), .mount(elemen, opsi).
 */
(function () {
  'use strict';
  if (window.TapTapDzikr && window.TapTapDzikr.version) return;

  var script =
    document.currentScript ||
    document.querySelector('script[src*="widget.js"][data-target], script[src*="widget.js"]');
  var base = (function () {
    try {
      return new URL(script.src).origin;
    } catch (e) {
      return 'https://dzikir-harian.netlify.app';
    }
  })();

  var OPTION_KEYS = ['theme', 'period', 'accent', 'terjemah', 'latin'];
  var frames = [];

  function readOptions(el) {
    var options = {};
    if (!el) return options;
    ['target', 'position', 'label'].concat(OPTION_KEYS).forEach(function (key) {
      var value = el.getAttribute('data-' + key);
      if (value !== null && value !== '') options[key] = value;
    });
    return options;
  }

  function frameUrl(options) {
    var params = new URLSearchParams();
    OPTION_KEYS.forEach(function (key) {
      if (options[key] != null) params.set(key, String(options[key]).replace(/^#/, ''));
    });
    var query = params.toString();
    return base + '/embed' + (query ? '?' + query : '');
  }

  function createFrame(options) {
    var iframe = document.createElement('iframe');
    iframe.src = frameUrl(options);
    iframe.title = 'Dzikir pagi dan petang — Tap Tap Dzikr';
    iframe.loading = 'lazy';
    iframe.setAttribute('allow', 'vibrate');
    iframe.style.cssText = 'border:0;display:block;width:100%;height:470px;background:transparent;color-scheme:normal;';
    frames.push(iframe);
    return iframe;
  }

  // The widget reports its height and progress; match each message to its frame.
  window.addEventListener('message', function (event) {
    var data = event.data;
    if (event.origin !== base || !data || data.source !== 'tap-tap-dzikr') return;
    for (var i = 0; i < frames.length; i++) {
      var frame = frames[i];
      if (frame.contentWindow !== event.source) continue;
      if (data.type === 'resize' && data.height > 0) frame.style.height = data.height + 'px';
      if (data.type === 'dzikr' || data.type === 'complete') {
        var detail = { period: data.period, total: data.total, finished: data.finished, dzikrId: data.dzikrId };
        window.dispatchEvent(new CustomEvent('taptapdzikr:' + data.type, { detail: detail }));
      }
    }
  });

  /** Puts the widget inside an element of the host page. */
  function mount(target, options) {
    var el = typeof target === 'string' ? document.querySelector(target) : target;
    if (!el) {
      console.warn('[Tap Tap Dzikr] Wadah tidak ditemukan:', target);
      return null;
    }
    var wrap = document.createElement('div');
    wrap.style.cssText =
      'border-radius:20px;overflow:hidden;max-width:420px;width:100%;box-shadow:0 1px 2px rgba(0,0,0,.06),0 10px 30px -12px rgba(0,0,0,.25);';
    wrap.appendChild(createFrame(options || {}));
    el.appendChild(wrap);
    return wrap;
  }

  var floating = null;

  function buildFloating(options) {
    var host = document.createElement('div');
    host.setAttribute('data-tap-tap-dzikr', '');
    var root = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;
    var side = options.position === 'left' ? 'left' : 'right';
    var label = options.label || 'Dzikir';

    var darkPanel =
      '.panel{background:#212121}.sheet-head::before{background:rgba(255,255,255,.25)}' +
      '.sheet-close{background:rgba(255,255,255,.1);color:#ececec}';
    var style = document.createElement('style');
    style.textContent =
      ':host{all:initial}' +
      '.btn{position:fixed;' + side + ':20px;bottom:20px;z-index:2147483000;display:flex;align-items:center;gap:8px;' +
      'height:52px;padding:0 18px 0 14px;border:0;border-radius:999px;cursor:pointer;background:#173d32;color:#fffdf7;' +
      'font:600 14px/1 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;letter-spacing:-.01em;' +
      'box-shadow:0 10px 28px -8px rgba(23,61,50,.55);transition:transform .18s ease,box-shadow .2s ease;-webkit-tap-highlight-color:transparent}' +
      '.btn:hover{transform:translateY(-2px)}.btn:active{transform:scale(.96)}' +
      '.btn svg{width:22px;height:22px}' +
      '.btn .dot{position:absolute;top:8px;' + (side === 'right' ? 'left' : 'right') + ':10px;width:8px;height:8px;border-radius:50%;background:#f2bd3a;box-shadow:0 0 0 2px #173d32}' +
      '.panel{position:fixed;' + side + ':20px;bottom:84px;z-index:2147483001;width:380px;max-width:calc(100vw - 24px);' +
      'max-height:calc(100vh - 110px);overflow:auto;border-radius:22px;background:#f3f0e8;' +
      'box-shadow:0 2px 6px rgba(0,0,0,.08),0 24px 60px -16px rgba(0,0,0,.4);' +
      'transform-origin:bottom ' + side + ';transform:translateY(12px) scale(.96);opacity:0;pointer-events:none;' +
      'transition:transform .28s cubic-bezier(.2,.8,.2,1),opacity .2s ease}' +
      '.panel.open{transform:none;opacity:1;pointer-events:auto}' +
      '.sheet-head{display:none}' +
      '.backdrop{position:fixed;inset:0;z-index:2147483000;background:rgba(15,23,20,.42);opacity:0;pointer-events:none;transition:opacity .2s ease;display:none}' +
      '@media (max-width:480px){.panel{left:0;right:0;bottom:0;width:auto;max-width:none;border-radius:22px 22px 0 0;max-height:88vh}' +
      '.backdrop{display:block}.backdrop.open{opacity:1;pointer-events:auto}' +
      '.sheet-head{display:flex;align-items:center;justify-content:center;position:relative;height:34px;background:inherit}' +
      '.sheet-head::before{content:"";width:40px;height:4px;border-radius:2px;background:rgba(23,61,50,.22)}' +
      '.sheet-close{position:absolute;right:10px;top:4px;width:28px;height:28px;border:0;border-radius:50%;cursor:pointer;' +
      'background:rgba(23,61,50,.08);color:#173d32;font:500 18px/28px system-ui,sans-serif;padding:0}' +
      '.panel.open~.btn{opacity:0;pointer-events:none}}' +
      '@media (prefers-reduced-motion:reduce){.panel,.btn{transition:none}}' +
      // Match the sheet's own strip to the widget's palette.
      (options.theme === 'dark'
        ? darkPanel
        : options.theme === 'light'
          ? ''
          : '@media (prefers-color-scheme:dark){' + darkPanel + '}');

    var backdrop = document.createElement('div');
    backdrop.className = 'backdrop';

    var panel = document.createElement('div');
    panel.className = 'panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'Dzikir pagi dan petang');
    // On phones the panel is a bottom sheet that covers the button, so it
    // carries its own close button; the dimmed page behind it closes it too.
    var sheetHead = document.createElement('div');
    sheetHead.className = 'sheet-head';
    var sheetClose = document.createElement('button');
    sheetClose.className = 'sheet-close';
    sheetClose.type = 'button';
    sheetClose.setAttribute('aria-label', 'Tutup');
    sheetClose.textContent = '\u00d7';
    sheetHead.appendChild(sheetClose);
    panel.appendChild(sheetHead);

    var button = document.createElement('button');
    button.className = 'btn';
    button.type = 'button';
    button.setAttribute('aria-expanded', 'false');
    // A loop of prayer beads.
    button.innerHTML =
      '<span class="dot" aria-hidden="true"></span>' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">' +
      '<circle cx="12" cy="4.5" r="1.6"/><circle cx="17.3" cy="6.7" r="1.6"/><circle cx="19.5" cy="12" r="1.6"/>' +
      '<circle cx="17.3" cy="17.3" r="1.6"/><circle cx="6.7" cy="17.3" r="1.6"/><circle cx="4.5" cy="12" r="1.6"/>' +
      '<circle cx="6.7" cy="6.7" r="1.6"/><path d="M12 19v2.5"/><circle cx="12" cy="18.2" r="1.2" fill="currentColor"/></svg>' +
      '<span class="label"></span>';
    button.querySelector('.label').textContent = label;

    root.appendChild(style);
    root.appendChild(backdrop);
    root.appendChild(panel);
    root.appendChild(button);
    document.body.appendChild(host);

    var state = { panel: panel, button: button, backdrop: backdrop, frame: null, open: false };
    button.addEventListener('click', function () {
      toggle();
    });
    sheetClose.addEventListener('click', function () {
      close();
    });
    backdrop.addEventListener('click', function () {
      close();
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && state.open) close();
    });
    return state;
  }

  function open() {
    if (!floating) return;
    if (!floating.frame) {
      // Load the widget only on first open so the host page stays light.
      floating.frame = createFrame(floating.options);
      floating.frame.loading = 'eager';
      floating.panel.appendChild(floating.frame);
    }
    floating.open = true;
    floating.panel.classList.add('open');
    floating.backdrop.classList.add('open');
    floating.button.setAttribute('aria-expanded', 'true');
    var dot = floating.button.querySelector('.dot');
    if (dot) dot.style.display = 'none';
  }

  function close() {
    if (!floating) return;
    floating.open = false;
    floating.panel.classList.remove('open');
    floating.backdrop.classList.remove('open');
    floating.button.setAttribute('aria-expanded', 'false');
  }

  function toggle() {
    if (floating && floating.open) close();
    else open();
  }

  function start() {
    var options = readOptions(script);
    if (options.target) {
      mount(options.target, options);
    } else if (script && script.getAttribute('data-manual') === null) {
      floating = buildFloating(options);
      floating.options = options;
    }
  }

  window.TapTapDzikr = {
    version: '0.1.0',
    open: open,
    close: close,
    toggle: toggle,
    mount: mount,
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
