/**
 * Konfigurasi terpusat FlipPlay.
 * Semua alamat API, kunci localStorage, dan aturan upload didefinisikan di sini.
 */

const envBaseUrl = (import.meta.env?.VITE_API_BASE_URL ?? '').trim();
const fallbackBaseUrl = 'http://127.0.0.1:8000/api';

export const API_BASE_URL = (envBaseUrl || fallbackBaseUrl).replace(/\/+$/, '');

export const STORAGE_KEYS = Object.freeze({
  token: 'flipplay_token',
  user: 'flipplay_user',
  role: 'flipplay_role',
  flash: 'flipplay_flash',
});

export const ENDPOINTS = Object.freeze({
  register: '/auth/register',
  login: '/auth/login',
  me: '/auth/me',
  logout: '/auth/logout',
  media: '/media',
  creatorMedia: '/creator-studio/media',
});

/** Jenis media persis sesuai StoreMediaRequest / UpdateMediaRequest backend. */
export const MEDIA_TYPES = Object.freeze(['film', 'series', 'musik', 'podcast']);

/** Aturan thumbnail persis sesuai validasi backend: image|mimes:jpg,jpeg,png,webp|max:10240 (KB). */
export const THUMBNAIL_RULES = Object.freeze({
  maxBytes: 10 * 1024 * 1024,
  mimeTypes: Object.freeze(['image/jpeg', 'image/png', 'image/webp']),
  extensions: Object.freeze(['jpg', 'jpeg', 'png', 'webp']),
  accept: '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp',
});

export const REQUEST_TIMEOUT_MS = 20000;
