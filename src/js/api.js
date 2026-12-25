/**
 * Satu-satunya jalur komunikasi frontend -> backend Laravel.
 * Semua request API di project ini wajib memakai apiFetch().
 */
import { API_BASE_URL, REQUEST_TIMEOUT_MS } from './config.js';
import { clearSession, getToken } from './auth.js';
import { setFlash, showToast } from './utils.js';

export class ApiError extends Error {
  constructor({ status = 0, message = '', errors = null, payload = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
    this.payload = payload;
  }
}

const STATUS_MESSAGES = Object.freeze({
  400: 'Permintaan tidak valid. Periksa kembali data yang dikirim.',
  401: 'Sesi tidak valid atau sudah berakhir. Silakan login kembali.',
  403: 'Akses ditolak. Anda tidak memiliki izin untuk melakukan aksi ini.',
  404: 'Data tidak ditemukan.',
  409: 'Data sudah ada atau terjadi duplikasi.',
  422: 'Mohon periksa kembali field yang ditandai.',
  500: 'Terjadi kesalahan pada server. Silakan coba lagi nanti.',
});

const BACKEND_MESSAGES = Object.freeze({
  'Invalid email or password': 'Email atau kata sandi salah.',
  'Unauthenticated.': 'Sesi tidak valid atau sudah berakhir. Silakan login kembali.',
  Forbidden: 'Akses ditolak. Anda tidak memiliki izin untuk melakukan aksi ini.',
});

export function buildUrl(endpoint = '', params = {}) {
  const isAbsolute = /^https?:\/\//i.test(endpoint);
  const base = isAbsolute ? endpoint : `${API_BASE_URL}/${String(endpoint).replace(/^\/+/, '')}`;
  const url = new URL(base, window.location.origin);

  Object.entries(params ?? {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value) !== '') {
      url.searchParams.set(key, String(value));
    }
  });

  return url.toString();
}

async function parseResponse(response) {
  const text = await response.text();
  if (!text) return null;

  try {
    return JSON.parse(text);
  } catch {
    return { message: text };
  }
}

function resolveMessage(payload, status) {
  const backendMessage = typeof payload?.message === 'string' ? payload.message : '';

  if (status === 422) return STATUS_MESSAGES[422];
  if (BACKEND_MESSAGES[backendMessage]) return BACKEND_MESSAGES[backendMessage];
  if (backendMessage) return backendMessage;

  return STATUS_MESSAGES[status] ?? 'Terjadi kesalahan. Silakan coba lagi.';
}

function redirectToLogin() {
  const loginUrl = new URL('login.html', window.location.href);
  const current = `${window.location.pathname}${window.location.search}`;
  if (!window.location.pathname.endsWith('login.html')) {
    loginUrl.searchParams.set('redirect', current);
  }
  window.location.assign(loginUrl.toString());
}

/**
 * @param {string} endpoint Contoh: '/media' atau '/auth/login'
 * @param {object} options  { method, body, params, auth, silent, skipAuthRedirect, headers, signal, timeout }
 * @returns {Promise<any>} Seluruh payload JSON backend (atau null untuk 204)
 */
export async function apiFetch(endpoint, options = {}) {
  const {
    method = 'GET',
    body = undefined,
    params = {},
    auth = false,
    silent = false,
    skipAuthRedirect = false,
    headers: customHeaders = {},
    signal = undefined,
    timeout = REQUEST_TIMEOUT_MS,
  } = options;

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeout);
  if (signal) signal.addEventListener('abort', () => controller.abort(), { once: true });

  const headers = {
    Accept: 'application/json',
    ...customHeaders,
  };

  let requestBody = body;
  let requestMethod = method.toUpperCase();
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;

  // PHP tidak mengurai multipart/form-data untuk method PUT/PATCH.
  // Laravel menerima method spoofing lewat field "_method" pada request POST,
  // sehingga route PUT/PATCH backend tetap dipakai tanpa endpoint baru.
  if (isFormData && ['PUT', 'PATCH'].includes(requestMethod)) {
    if (!requestBody.has('_method')) requestBody.append('_method', requestMethod);
    requestMethod = 'POST';
  }

  if (body !== undefined && body !== null && !isFormData) {
    headers['Content-Type'] = 'application/json';
    requestBody = JSON.stringify(body);
  }

  if (auth) {
    const token = getToken();
    if (!token) {
      const error = new ApiError({ status: 401, message: STATUS_MESSAGES[401] });
      if (!silent) showToast(error.message, 'warning');
      if (!skipAuthRedirect) {
        clearSession();
        setFlash('Sesi berakhir. Silakan login kembali.', 'warning');
        redirectToLogin();
      }
      throw error;
    }
    headers.Authorization = `Bearer ${token}`;
  }

  try {
    const response = await fetch(buildUrl(endpoint, params), {
      method: requestMethod,
      headers,
      body: requestBody,
      signal: controller.signal,
    });

    const payload = await parseResponse(response);

    if (!response.ok) {
      const status = response.status;
      const message = resolveMessage(payload, status);
      const errors = status === 422 && payload?.errors && typeof payload.errors === 'object'
        ? payload.errors
        : null;

      const error = new ApiError({ status, message, errors, payload });

      if (status === 401 && auth && !skipAuthRedirect) {
        clearSession();
        setFlash('Sesi berakhir. Silakan login kembali.', 'warning');
      }

      if (!silent) {
        showToast(message, status === 403 ? 'error' : 'warning');
      }

      if (status === 401 && auth && !skipAuthRedirect) redirectToLogin();
      throw error;
    }

    return payload;
  } catch (error) {
    if (error instanceof ApiError) throw error;

    const isAbort = error?.name === 'AbortError' || controller.signal.aborted;
    const message = isAbort
      ? 'Request terlalu lama. Periksa koneksi ke backend lalu coba lagi.'
      : 'Tidak dapat terhubung ke backend. Periksa koneksi, server Laravel, dan konfigurasi CORS.';

    if (!silent) showToast(message, 'error');
    throw new ApiError({ status: 0, message });
  } finally {
    window.clearTimeout(timer);
  }
}

export default apiFetch;
