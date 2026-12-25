/**
 * Utilitas DOM, format data, notifikasi, dan validasi tampilan.
 * Modul ini sengaja tidak mengimpor auth/api agar bebas dari import berulang.
 */
import { STORAGE_KEYS } from './config.js';

export const qs = (selector, root = document) => root.querySelector(selector);
export const qsa = (selector, root = document) => Array.from(root.querySelectorAll(selector));

/**
 * Pembuat elemen aman: semua teks dari API masuk melalui textContent,
 * bukan innerHTML.
 */
export function createEl(tag, options = {}, children = []) {
  const el = document.createElement(tag);

  if (options.className) el.className = options.className;
  if (options.text !== undefined) el.textContent = String(options.text);
  if (options.htmlFor) el.htmlFor = options.htmlFor;

  Object.entries(options.attrs ?? {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null) el.setAttribute(key, String(value));
  });

  Object.entries(options.dataset ?? {}).forEach(([key, value]) => {
    el.dataset[key] = String(value);
  });

  const childList = Array.isArray(children) ? children : [children];
  childList.filter(Boolean).forEach((child) => el.append(child));

  return el;
}

const TOAST_STYLES = Object.freeze({
  success: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-50',
  error: 'border-rose-400/40 bg-rose-500/15 text-rose-50',
  warning: 'border-amber-400/40 bg-amber-500/15 text-amber-50',
  info: 'border-violet-400/40 bg-violet-500/15 text-violet-50',
});

const TOAST_ICONS = Object.freeze({
  success: '✓',
  error: '!',
  warning: '!',
  info: 'i',
});

/** Toast sederhana tanpa library. */
export function showToast(message, type = 'info', duration = 4500) {
  const style = TOAST_STYLES[type] ?? TOAST_STYLES.info;
  const iconStyle = type === 'error' || type === 'warning'
    ? 'bg-white/20 text-white'
    : 'bg-white/20 text-white';

  const toast = createEl('div', {
    className: `pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-2xl backdrop-blur-xl ${style}`,
    attrs: { role: 'status', 'aria-live': 'polite' },
  }, [
    createEl('span', {
      className: `mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-bold ${iconStyle}`,
      text: TOAST_ICONS[type] ?? TOAST_ICONS.info,
    }),
    createEl('span', { className: 'flex-1 leading-snug', text: message }),
    createEl('button', {
      className: '-mr-1 -mt-1 rounded-md px-1.5 py-0.5 text-lg leading-none text-white/70 hover:text-white',
      attrs: { type: 'button', 'aria-label': 'Tutup notifikasi' },
      text: '×',
    }),
  ]);

  toast.querySelector('button').addEventListener('click', () => toast.remove());

  let region = qs('[data-toast-region]');
  if (!region) {
    region = createEl('div', {
      className: 'pointer-events-none fixed right-4 top-20 z-[100] flex flex-col gap-2',
      attrs: { 'data-toast-region': '', 'aria-label': 'Notifikasi' },
    });
    document.body.append(region);
  }

  region.append(toast);
  window.setTimeout(() => {
    toast.classList.add('opacity-0', 'transition', 'duration-300');
    window.setTimeout(() => toast.remove(), 320);
  }, duration);

  return toast;
}

/** Pesan yang harus tetap tampil setelah redirect halaman. */
export function setFlash(message, type = 'info') {
  try {
    window.sessionStorage.setItem(STORAGE_KEYS.flash, JSON.stringify({ message, type }));
  } catch {
    /* localStorage/sessionStorage bisa diblokir; abaikan agar halaman tidak crash. */
  }
}

export function consumeFlash() {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEYS.flash);
    if (!raw) return null;
    window.sessionStorage.removeItem(STORAGE_KEYS.flash);
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function showFlash() {
  const flash = consumeFlash();
  if (flash?.message) showToast(flash.message, flash.type ?? 'info', 6000);
}

export const capitalize = (value = '') => {
  const text = String(value);
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : '';
};

export const formatTahun = (value) => (value ? String(value) : '—');
export const formatDurasi = (value) => (value ? `${value} menit` : '—');

export function truncate(value = '', max = 110) {
  const text = String(value);
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/** Hanya izinkan http/https agar URL API tidak bisa menjadi javascript:. */
export function safeImageUrl(url) {
  if (!url || typeof url !== 'string') return null;
  try {
    const parsed = new URL(url, window.location.origin);
    return ['http:', 'https:'].includes(parsed.protocol) ? parsed.href : null;
  } catch {
    return null;
  }
}

const PLACEHOLDER_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" viewBox="0 0 640 400">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#1b2245"/>
      <stop offset="55%" stop-color="#111630"/>
      <stop offset="100%" stop-color="#05060f"/>
    </linearGradient>
  </defs>
  <rect width="640" height="400" fill="url(#g)"/>
  <circle cx="320" cy="168" r="58" fill="none" stroke="#a78bfa" stroke-opacity=".45" stroke-width="3"/>
  <path d="M300 142l42 26-42 26z" fill="#a78bfa" fill-opacity=".7"/>
  <text x="320" y="280" text-anchor="middle" font-family="Segoe UI, sans-serif" font-size="26" font-weight="600" fill="#cbd5e1">FlipPlay</text>
  <text x="320" y="312" text-anchor="middle" font-family="Segoe UI, sans-serif" font-size="15" fill="#64748b">Cover tidak tersedia</text>
</svg>`.trim();

export const PLACEHOLDER_IMAGE = `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(PLACEHOLDER_SVG)}`;

/** Pasang gambar dengan fallback aman bila URL kosong atau gagal dimuat. */
export function setImageSafe(img, url, alt = '') {
  if (!img) return;
  img.alt = alt;
  img.loading = 'lazy';
  img.decoding = 'async';

  const safeUrl = safeImageUrl(url);
  img.onerror = () => {
    img.onerror = null;
    img.src = PLACEHOLDER_IMAGE;
  };
  img.src = safeUrl || PLACEHOLDER_IMAGE;
}

/** Preview file lokal memakai blob: URL (berasal dari file pilihan pengguna). */
export function setPreviewImage(img, url, alt = 'Preview thumbnail') {
  if (!img) return;
  img.alt = alt;
  img.loading = 'eager';
  img.src = url || PLACEHOLDER_IMAGE;
  img.onerror = () => {
    img.onerror = null;
    img.src = PLACEHOLDER_IMAGE;
  };
}

/** Ambil nilai form sebagai object biasa; file ditangani terpisah. */
export function getFormValues(form) {
  const entries = new FormData(form);
  return Object.fromEntries(entries.entries());
}

/** Tampilkan error 422 Laravel pada masing-masing field. */
export function clearFieldErrors(form) {
  qsa('[data-error-for]', form).forEach((node) => {
    node.textContent = '';
    node.classList.add('hidden');
  });

  qsa('input, select, textarea', form).forEach((input) => {
    input.removeAttribute('aria-invalid');
    input.classList.remove('border-rose-400/70');
  });
}

export function showFieldErrors(form, errors = {}) {
  clearFieldErrors(form);

  Object.entries(errors).forEach(([field, messages]) => {
    const message = Array.isArray(messages) ? messages.join(' ') : String(messages);
    const errorNode = qs(`[data-error-for="${field}"]`, form);
    const input = form.elements.namedItem(field);

    if (errorNode) {
      errorNode.textContent = message;
      errorNode.classList.remove('hidden');
    }

    if (input && typeof input.setAttribute === 'function') {
      input.setAttribute('aria-invalid', 'true');
    }
  });
}

/** Ubah teks tombol saat request berjalan dan kembalikan teks semula. */
export function setLoading(button, isLoading, loadingText = 'Memproses...') {
  if (!button) return;

  if (isLoading) {
    if (!button.dataset.originalText) button.dataset.originalText = button.textContent;
    button.disabled = true;
    button.textContent = loadingText;
    button.setAttribute('aria-busy', 'true');
  } else {
    button.disabled = false;
    button.textContent = button.dataset.originalText || button.textContent;
    button.removeAttribute('aria-busy');
    delete button.dataset.originalText;
  }
}

export function setButtonLabel(button, label) {
  if (!button) return;
  button.textContent = label;
  button.dataset.originalText = label;
}

export function debounce(fn, delay = 300) {
  let timer = null;
  return (...args) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => fn(...args), delay);
  };
}

export function renderLoading(container, message = 'Memuat data...', count = 6) {
  if (!container) return;
  container.replaceChildren();

  for (let index = 0; index < count; index += 1) {
    const shimmer = createEl('div', {
      className: 'card-dark overflow-hidden',
    }, [
      createEl('div', { className: 'h-40 animate-pulse bg-white/[0.06]' }),
      createEl('div', { className: 'space-y-2 p-4' }, [
        createEl('div', { className: 'h-4 w-3/4 animate-pulse rounded bg-white/10' }),
        createEl('div', { className: 'h-3 w-1/2 animate-pulse rounded bg-white/[0.07]' }),
      ]),
    ]);
    container.append(shimmer);
  }

  const status = createEl('p', {
    className: 'sr-only',
    attrs: { role: 'status', 'aria-live': 'polite' },
    text: message,
  });
  container.append(status);
}

export function renderEmpty(container, message) {
  if (!container) return;
  container.replaceChildren(createEl('div', {
    className: 'card-dark col-span-full flex flex-col items-center justify-center px-6 py-16 text-center',
  }, [
    createEl('div', {
      className: 'mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-violet-500/15 text-xl',
      text: '✦',
    }),
    createEl('p', { className: 'font-semibold text-white', text: message }),
    createEl('p', { className: 'muted mt-1', text: 'Coba ubah kata kunci atau filter jenis media.' }),
  ]));
}

export function renderError(container, message, onRetry) {
  if (!container) return;

  const retry = createEl('button', {
    className: 'btn-secondary mt-4 px-4 py-2',
    attrs: { type: 'button' },
    text: 'Coba lagi',
  });
  if (typeof onRetry === 'function') retry.addEventListener('click', onRetry);

  container.replaceChildren(createEl('div', {
    className: 'card-dark col-span-full flex flex-col items-center justify-center px-6 py-14 text-center',
    attrs: { role: 'alert' },
  }, [
    createEl('div', {
      className: 'mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-rose-500/15 text-xl text-rose-300',
      text: '!',
    }),
    createEl('p', { className: 'font-semibold text-white', text: 'Gagal memuat data' }),
    createEl('p', { className: 'muted mt-1 max-w-md', text: message }),
    retry,
  ]));
}
