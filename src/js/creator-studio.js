/**
 * Creator Studio: guard role creator, CRUD media, upload FormData, preview, edit, dan hapus.
 */
import { apiFetch } from './api.js';
import { checkRole, getUser, initNavbar, logout } from './auth.js';
import { ENDPOINTS, MEDIA_TYPES, THUMBNAIL_RULES } from './config.js';
import {
  capitalize,
  clearFieldErrors,
  createEl,
  formatDurasi,
  formatTahun,
  getFormValues,
  qs,
  setButtonLabel,
  setImageSafe,
  setLoading,
  setPreviewImage,
  showFieldErrors,
  showFlash,
  showToast,
  renderEmpty,
  renderError,
  renderLoading,
} from './utils.js';

const state = {
  media: [],
  editingId: null,
  deleteTargetId: null,
  previewObjectUrl: null,
  currentThumbnailUrl: null,
  currentThumbnailName: '',
};

const els = {
  guard: qs('[data-guard]'),
  guardMessage: qs('[data-guard-message]'),
  userInfo: qs('[data-creator-user]'),
  stats: qs('[data-stats]'),
  list: qs('[data-media-list]'),
  listInfo: qs('[data-list-info]'),
  form: qs('[data-media-form]'),
  formTitle: qs('[data-form-title]'),
  formNotice: qs('[data-form-notice]'),
  submit: qs('[data-media-submit]'),
  cancelEdit: qs('[data-cancel-edit]'),
  fileInput: qs('[name="thumbnail"]'),
  fileName: qs('[data-thumbnail-name]'),
  preview: qs('[data-thumbnail-preview]'),
  deleteModal: qs('[data-delete-modal]'),
  deleteMessage: qs('[data-delete-message]'),
  deleteCancel: qs('[data-delete-cancel]'),
  deleteConfirm: qs('[data-delete-confirm]'),
  sidebarLogout: qs('[data-sidebar-logout]'),
  resetFormButton: qs('[data-reset-form]'),
  refreshButton: qs('[data-refresh-media]'),
};

function setGuard(visible, message = '') {
  els.guard?.classList.toggle('hidden', !visible);
  if (message && els.guardMessage) els.guardMessage.textContent = message;
}

function showFormNotice(message, type = 'success') {
  if (!els.formNotice) return;
  els.formNotice.textContent = message;
  els.formNotice.classList.toggle('border-emerald-400/30', type === 'success');
  els.formNotice.classList.toggle('bg-emerald-500/10', type === 'success');
  els.formNotice.classList.toggle('border-rose-400/30', type === 'error');
  els.formNotice.classList.toggle('bg-rose-500/10', type === 'error');
  els.formNotice.classList.remove('hidden');
}

function hideFormNotice() {
  els.formNotice?.classList.add('hidden');
}

function renderUserInfo() {
  if (!els.userInfo) return;
  const { name = 'Creator', email = '' } = getUser() ?? {};

  els.userInfo.replaceChildren(
    createEl('span', { className: 'block truncate text-sm font-semibold text-white', text: name }),
    createEl('span', { className: 'block truncate text-xs text-slate-400', text: email }),
  );
}

function renderStats() {
  if (!els.stats) return;

  const stats = [
    { label: 'Total Konten', value: state.media.length, accent: 'text-violet-300' },
    ...MEDIA_TYPES.map((type) => ({
      label: capitalize(type),
      value: state.media.filter((item) => item.jenis === type).length,
      accent: 'text-blue-300',
    })),
  ];

  els.stats.replaceChildren(...stats.map(({ label, value, accent }) => createEl('article', {
    className: 'card-dark p-4',
  }, [
    createEl('p', { className: 'text-xs uppercase tracking-wide text-slate-400', text: label }),
    createEl('p', { className: `mt-2 text-2xl font-bold ${accent}`, text: String(value) }),
  ])));
}

const typeBadgeStyles = Object.freeze({
  film: 'border-violet-400/40 bg-violet-500/10 text-violet-200',
  series: 'border-blue-400/40 bg-blue-500/10 text-blue-200',
  musik: 'border-pink-400/40 bg-pink-500/10 text-pink-200',
  podcast: 'border-amber-400/40 bg-amber-500/10 text-amber-200',
});

function buildMediaRow(item) {
  const {
    id,
    judul = 'Tanpa judul',
    jenis = 'film',
    genre = '—',
    tahun_rilis: tahunRilis,
    durasi_menit: durasiMenit,
    thumbnail_url: thumbnailUrl,
  } = item;

  const thumb = createEl('img', {
    className: 'h-20 w-28 shrink-0 rounded-lg object-cover ring-1 ring-white/10',
  });
  setImageSafe(thumb, thumbnailUrl, `Cover ${judul}`);

  const editButton = createEl('button', {
    className: 'btn-small',
    attrs: { type: 'button' },
    text: 'Edit',
  });
  editButton.addEventListener('click', () => startEdit(id));

  const deleteButton = createEl('button', {
    className: 'btn-small border-rose-400/30 text-rose-200 hover:border-rose-300 hover:text-rose-100',
    attrs: { type: 'button' },
    text: 'Hapus',
  });
  deleteButton.addEventListener('click', () => openDeleteModal(id));

  return createEl('article', {
    className: 'card-dark flex flex-col gap-4 p-4 sm:flex-row sm:items-center',
  }, [
    thumb,
    createEl('div', { className: 'min-w-0 flex-1' }, [
      createEl('div', { className: 'flex flex-wrap items-center gap-2' }, [
        createEl('h3', { className: 'truncate text-base font-bold text-white', text: judul }),
        createEl('span', {
          className: `badge ${typeBadgeStyles[jenis] ?? typeBadgeStyles.film}`,
          text: capitalize(jenis),
        }),
      ]),
      createEl('p', {
        className: 'mt-1 truncate text-xs text-slate-400',
        text: `#${id} • ${genre} • ${formatTahun(tahunRilis)} • ${formatDurasi(durasiMenit)}`,
      }),
    ]),
    createEl('div', { className: 'flex shrink-0 gap-2' }, [editButton, deleteButton]),
  ]);
}

function renderList() {
  if (!els.list) return;

  if (state.media.length === 0) {
    renderEmpty(els.list, 'Belum ada konten di Creator Studio.');
  } else {
    els.list.replaceChildren(...state.media.map((item) => buildMediaRow(item)));
  }

  if (els.listInfo) {
    els.listInfo.textContent = `${state.media.length} konten ditemukan dari backend`;
  }
}

async function loadMedia() {
  if (!els.list) return;

  renderLoading(els.list, 'Memuat konten creator...', 4);
  if (els.listInfo) els.listInfo.textContent = 'Memuat konten...';

  try {
    const payload = await apiFetch(ENDPOINTS.creatorMedia, { auth: true });
    const { data = [] } = payload ?? {};
    state.media = Array.isArray(data) ? data : [];
    renderStats();
    renderList();
  } catch (error) {
    showToast(error.message, 'error');
    renderError(els.list, error.message, () => loadMedia());
    if (els.listInfo) els.listInfo.textContent = 'Gagal memuat konten';
  }
}

function validateThumbnail(file) {
  const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
  const extensionOk = THUMBNAIL_RULES.extensions.includes(extension);
  const mimeOk = THUMBNAIL_RULES.mimeTypes.includes(file.type) || file.type === '';

  if (!extensionOk || !mimeOk) {
    return 'Format thumbnail harus jpg, jpeg, png, atau webp.';
  }
  if (file.size > THUMBNAIL_RULES.maxBytes) {
    return 'Ukuran thumbnail maksimal 10 MB.';
  }
  return null;
}

function restorePreview() {
  if (state.previewObjectUrl) {
    URL.revokeObjectURL(state.previewObjectUrl);
    state.previewObjectUrl = null;
  }
  setPreviewImage(els.preview, state.currentThumbnailUrl, 'Thumbnail media');
  if (els.fileName) {
    els.fileName.textContent = state.currentThumbnailName || 'Belum ada file dipilih • maks. 10 MB (jpg, jpeg, png, webp)';
  }
}

function updatePreviewFromFile(file) {
  if (state.previewObjectUrl) URL.revokeObjectURL(state.previewObjectUrl);
  state.previewObjectUrl = URL.createObjectURL(file);
  setPreviewImage(els.preview, state.previewObjectUrl, `Preview ${file.name}`);
  if (els.fileName) {
    els.fileName.textContent = `${file.name} • ${(file.size / 1024 / 1024).toFixed(2)} MB`;
  }
}

function resetForm() {
  els.form?.reset();
  state.editingId = null;
  state.currentThumbnailUrl = null;
  state.currentThumbnailName = '';
  clearFieldErrors(els.form);
  hideFormNotice();

  if (els.formTitle) els.formTitle.textContent = 'Tambah Media Baru';
  setButtonLabel(els.submit, 'Tambah Media');
  els.cancelEdit?.classList.add('hidden');
  restorePreview();
}

function startEdit(id) {
  const media = state.media.find((item) => item.id === id);
  if (!media) {
    showToast('Data media tidak ditemukan.', 'error');
    return;
  }

  const {
    judul = '',
    jenis = 'film',
    genre = '',
    tahun_rilis: tahunRilis,
    durasi_menit: durasiMenit,
    deskripsi = '',
    thumbnail,
    thumbnail_url: thumbnailUrl,
  } = media;

  state.editingId = media.id;
  state.currentThumbnailUrl = thumbnailUrl ?? null;
  state.currentThumbnailName = thumbnail ? `Cover tersimpan: ${thumbnail.split('/').pop()}` : '';

  clearFieldErrors(els.form);
  hideFormNotice();
  els.form.elements.namedItem('judul').value = judul;
  els.form.elements.namedItem('jenis').value = jenis;
  els.form.elements.namedItem('genre').value = genre;
  els.form.elements.namedItem('tahun_rilis').value = tahunRilis ?? '';
  els.form.elements.namedItem('durasi_menit').value = durasiMenit ?? '';
  els.form.elements.namedItem('deskripsi').value = deskripsi ?? '';
  if (els.fileInput) els.fileInput.value = '';

  if (els.formTitle) els.formTitle.textContent = `Edit: ${judul}`;
  setButtonLabel(els.submit, 'Simpan Perubahan');
  els.cancelEdit?.classList.remove('hidden');
  restorePreview();

  els.form?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  window.setTimeout(() => els.form?.elements.namedItem('judul')?.focus({ preventScroll: true }), 350);
}

function validateForm() {
  const values = getFormValues(els.form);
  const errors = {};

  const judul = String(values.judul ?? '').trim();
  const genre = String(values.genre ?? '').trim();
  const tahun = String(values.tahun_rilis ?? '').trim();
  const durasi = String(values.durasi_menit ?? '').trim();

  if (!judul) errors.judul = ['Judul media wajib diisi.'];
  else if (judul.length > 255) errors.judul = ['Judul maksimal 255 karakter.'];

  if (!MEDIA_TYPES.includes(values.jenis)) {
    errors.jenis = ['Jenis harus film, series, musik, atau podcast.'];
  }

  if (!genre) errors.genre = ['Genre wajib diisi.'];
  else if (genre.length > 100) errors.genre = ['Genre maksimal 100 karakter.'];

  if (tahun && (!/^\d+$/.test(tahun) || Number(tahun) < 1888 || Number(tahun) > 2100)) {
    errors.tahun_rilis = ['Tahun rilis harus antara 1888 dan 2100.'];
  }

  if (durasi && (!/^\d+$/.test(durasi) || Number(durasi) < 1)) {
    errors.durasi_menit = ['Durasi minimal 1 menit.'];
  }

  const file = els.fileInput?.files?.[0];
  if (file) {
    const thumbnailError = validateThumbnail(file);
    if (thumbnailError) errors.thumbnail = [thumbnailError];
  }

  showFieldErrors(els.form, errors);
  return Object.keys(errors).length === 0;
}

function buildFormData() {
  const values = getFormValues(els.form);
  const formData = new FormData();

  ['judul', 'jenis', 'genre', 'tahun_rilis', 'durasi_menit', 'deskripsi'].forEach((field) => {
    formData.append(field, String(values[field] ?? '').trim());
  });

  const file = els.fileInput?.files?.[0];
  if (file) formData.append('thumbnail', file, file.name);

  return formData;
}

async function submitMedia(event) {
  event.preventDefault();
  hideFormNotice();

  if (!validateForm()) {
    showToast('Mohon periksa field yang ditandai.', 'warning');
    return;
  }

  const isEditing = Boolean(state.editingId);
  const formData = buildFormData();
  const endpoint = isEditing
    ? `${ENDPOINTS.creatorMedia}/${state.editingId}`
    : ENDPOINTS.creatorMedia;

  setLoading(els.submit, true, isEditing ? 'Menyimpan...' : 'Menambah...');

  try {
    const payload = await apiFetch(endpoint, {
      method: isEditing ? 'PUT' : 'POST',
      body: formData,
      auth: true,
    });

    const message = payload?.message ?? (isEditing ? 'Media berhasil diperbarui.' : 'Media berhasil ditambahkan.');
    showToast(message, 'success');
    showFormNotice(message, 'success');
    resetForm();
    await loadMedia();
  } catch (error) {
    if (error?.errors) showFieldErrors(els.form, error.errors);
    showFormNotice(error.message, 'error');
  } finally {
    setLoading(els.submit, false);
  }
}

function openDeleteModal(id) {
  const media = state.media.find((item) => item.id === id);
  if (!media) {
    showToast('Data media tidak ditemukan.', 'error');
    return;
  }

  state.deleteTargetId = id;
  if (els.deleteMessage) {
    els.deleteMessage.textContent = `Yakin ingin menghapus "${media.judul}"? Tindakan ini tidak dapat dibatalkan.`;
  }
  els.deleteModal?.classList.remove('hidden');
  els.deleteCancel?.focus();
}

function closeDeleteModal() {
  els.deleteModal?.classList.add('hidden');
  state.deleteTargetId = null;
}

async function confirmDelete() {
  if (!state.deleteTargetId) return;

  setLoading(els.deleteConfirm, true, 'Menghapus...');

  try {
    const payload = await apiFetch(`${ENDPOINTS.creatorMedia}/${state.deleteTargetId}`, {
      method: 'DELETE',
      auth: true,
    });

    const deletedId = state.deleteTargetId;
    closeDeleteModal();
    showToast(payload?.message ?? 'Media berhasil dihapus.', 'success');

    if (state.editingId === deletedId) resetForm();
    await loadMedia();
  } catch (error) {
    showToast(error.message, 'error');
    closeDeleteModal();
  } finally {
    setLoading(els.deleteConfirm, false);
  }
}

function bindEvents() {
  els.form?.addEventListener('submit', submitMedia);
  els.resetFormButton?.addEventListener('click', (event) => {
    event.preventDefault();
    resetForm();
    showToast('Form dikembalikan ke mode tambah.', 'info');
  });
  els.refreshButton?.addEventListener('click', () => loadMedia());
  els.cancelEdit?.addEventListener('click', () => {
    resetForm();
    showToast('Mode edit dibatalkan.', 'info');
  });

  els.fileInput?.addEventListener('change', () => {
    const file = els.fileInput.files?.[0];
    if (!file) {
      restorePreview();
      return;
    }

    const error = validateThumbnail(file);
    if (error) {
      showFieldErrors(els.form, { thumbnail: [error] });
      showToast(error, 'warning');
      els.fileInput.value = '';
      restorePreview();
      return;
    }

    showFieldErrors(els.form, {});
    updatePreviewFromFile(file);
  });

  els.deleteCancel?.addEventListener('click', closeDeleteModal);
  els.deleteConfirm?.addEventListener('click', confirmDelete);
  els.deleteModal?.addEventListener('click', (event) => {
    if (event.target === els.deleteModal) closeDeleteModal();
  });

  els.sidebarLogout?.addEventListener('click', () => logout());
  window.addEventListener('beforeunload', () => {
    if (state.previewObjectUrl) URL.revokeObjectURL(state.previewObjectUrl);
  });
}

async function init() {
  showFlash();
  bindEvents();
  setGuard(true, 'Memeriksa hak akses creator...');

  const allowed = await checkRole(['creator']);
  if (!allowed) return;

  initNavbar({ active: 'creator' });
  renderUserInfo();
  setGuard(false);
  resetForm();
  await loadMedia();
}

init();
