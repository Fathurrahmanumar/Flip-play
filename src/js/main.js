/**
 * Halaman Beranda: katalog media publik, pencarian judul, filter jenis, dan form kontak.
 */
import { apiFetch } from './api.js';
import { initNavbar } from './auth.js';
import { ENDPOINTS, MEDIA_TYPES } from './config.js';
import {
  capitalize,
  createEl,
  debounce,
  formatDurasi,
  formatTahun,
  qs,
  setImageSafe,
  showFlash,
  showToast,
  truncate,
  renderEmpty,
  renderError,
  renderLoading,
  getFormValues,
  clearFieldErrors,
  showFieldErrors,
} from './utils.js';

const state = {
  media: [],
  requestId: 0,
};

const grid = qs('[data-media-grid]');
const searchInput = qs('[data-media-search]');
const typeFilter = qs('[data-media-type]');
const resultInfo = qs('[data-result-info]');
const contactForm = qs('[data-contact-form]');
const contactNotice = qs('[data-contact-notice]');

const badgeStyles = Object.freeze({
  film: 'border-violet-400/40 bg-violet-500/15 text-violet-200',
  series: 'border-blue-400/40 bg-blue-500/15 text-blue-200',
  musik: 'border-pink-400/40 bg-pink-500/15 text-pink-200',
  podcast: 'border-amber-400/40 bg-amber-500/15 text-amber-200',
});

function buildMediaCard(media) {
  const {
    judul = 'Tanpa judul',
    jenis = 'film',
    genre = '—',
    tahun_rilis: tahunRilis,
    durasi_menit: durasiMenit,
    deskripsi,
    thumbnail_url: thumbnailUrl,
  } = media;

  const cover = createEl('img', {
    className: 'h-full w-full object-cover transition duration-500 group-hover:scale-105',
  });
  setImageSafe(cover, thumbnailUrl, `Cover ${judul}`);

  const badge = createEl('span', {
    className: `badge absolute left-3 top-3 backdrop-blur ${badgeStyles[jenis] ?? badgeStyles.film}`,
    text: capitalize(jenis),
  });

  const card = createEl('article', {
    className: 'card-dark group flex h-full flex-col overflow-hidden transition duration-300 hover:-translate-y-1 hover:border-violet-400/40 hover:shadow-violet-950/40',
  });

  const coverWrapper = createEl('div', {
    className: 'relative aspect-[16/10] overflow-hidden bg-flip-800',
  }, [cover, badge]);

  const meta = createEl('div', {
    className: 'flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400',
  }, [
    createEl('span', { text: `Genre: ${genre}` }),
    createEl('span', { className: 'text-slate-600', text: '•' }),
    createEl('span', { text: formatTahun(tahunRilis) }),
    createEl('span', { className: 'text-slate-600', text: '•' }),
    createEl('span', { text: formatDurasi(durasiMenit) }),
  ]);

  const body = createEl('div', { className: 'flex flex-1 flex-col p-5' }, [
    createEl('h3', {
      className: 'mb-2 text-lg font-bold leading-snug text-white',
      text: judul,
    }),
    meta,
    createEl('p', {
      className: 'muted line-clamp-2 mt-3 flex-1',
      text: truncate(deskripsi ?? 'Jelajahi koleksi FlipPlay dan temukan tontonan favoritmu.', 120),
    }),
  ]);

  card.append(coverWrapper, body);
  return card;
}

function updateResultInfo(count, jenis) {
  if (!resultInfo) return;
  const label = jenis ? capitalize(jenis) : 'Semua jenis';
  resultInfo.textContent = `Menampilkan ${count} konten • ${label}`;
}

async function loadMedia() {
  if (!grid) return;

  const requestId = state.requestId + 1;
  state.requestId = requestId;

  renderLoading(grid, 'Memuat katalog media dari backend...');
  if (resultInfo) resultInfo.textContent = 'Memuat katalog...';

  const judul = searchInput?.value.trim() ?? '';
  const jenis = typeFilter?.value ?? '';

  try {
    const payload = await apiFetch(ENDPOINTS.media, {
      params: { judul, jenis },
      silent: true,
    });

    // Abaikan respons lama jika pengguna mengubah filter lebih cepat.
    if (requestId !== state.requestId) return;

    const { data = [] } = payload ?? {};
    state.media = Array.isArray(data) ? data : [];

    if (state.media.length === 0) {
      renderEmpty(grid, 'Belum ada media yang cocok.');
    } else {
      const cards = state.media.map((media) => buildMediaCard(media));
      grid.replaceChildren(...cards);
    }

    const activeType = MEDIA_TYPES.find((type) => type === jenis);
    updateResultInfo(state.media.length, activeType ?? '');
  } catch (error) {
    if (requestId !== state.requestId) return;
    showToast(error.message, 'error');
    renderError(grid, error.message, () => loadMedia());
    if (resultInfo) resultInfo.textContent = 'Gagal memuat data';
  }
}

function initContactForm() {
  if (!contactForm) return;

  contactForm.addEventListener('submit', (event) => {
    event.preventDefault();
    clearFieldErrors(contactForm);
    if (contactNotice) contactNotice.classList.add('hidden');

    const { nama, email, pesan } = getFormValues(contactForm);
    const errors = {};

    if (!nama?.trim()) errors.nama = ['Nama wajib diisi.'];
    if (!email?.trim()) errors.email = ['Email wajib diisi.'];
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errors.email = ['Format email tidak valid.'];
    if (!pesan?.trim()) errors.pesan = ['Pesan wajib diisi.'];
    else if (pesan.trim().length < 10) errors.pesan = ['Pesan minimal 10 karakter.'];

    if (Object.keys(errors).length > 0) {
      showFieldErrors(contactForm, errors);
      showToast('Mohon lengkapi form kontak.', 'warning');
      return;
    }

    // Backend Modul 5/6 belum menyediakan endpoint kontak.
    // Karena itu tidak ada endpoint palsu: form hanya divalidasi dan diberi info.
    if (contactNotice) {
      contactNotice.textContent = `Terima kasih, ${nama.trim()}! Pesan berhasil divalidasi. Endpoint kontak belum tersedia di backend, sehingga pesan tidak dikirim ke server.`;
      contactNotice.classList.remove('hidden');
    }
    showToast('Form kontak berhasil divalidasi.', 'success');
    contactForm.reset();
  });
}

function initHero() {
  qs('[data-explore-button]')?.addEventListener('click', () => {
    document.querySelector('#explore')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.setTimeout(() => searchInput?.focus({ preventScroll: true }), 500);
  });
}

initNavbar({ active: 'home' });
showFlash();
initHero();
initContactForm();

qs('[data-filter-form]')?.addEventListener('submit', (event) => {
  event.preventDefault();
  loadMedia();
});

if (searchInput) {
  searchInput.addEventListener('input', debounce(() => loadMedia(), 350));
}
typeFilter?.addEventListener('change', () => loadMedia());
qs('[data-reset-filter]')?.addEventListener('click', () => {
  if (searchInput) searchInput.value = '';
  if (typeFilter) typeFilter.value = '';
  loadMedia();
});

loadMedia();
