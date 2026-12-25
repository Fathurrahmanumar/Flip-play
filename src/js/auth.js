/**
 * Autentikasi JWT, penyimpanan sesi, danRole Based Access Control sisi frontend.
 * Role selalu diambil dari payload user backend (bukan input form).
 */
import { apiFetch } from './api.js';
import { ENDPOINTS, STORAGE_KEYS } from './config.js';
import { createEl, qs, qsa, setFlash } from './utils.js';

let authCheckPromise = null;

const readJSON = (key, fallback = null) => {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

export const getToken = () => {
  try {
    return window.localStorage.getItem(STORAGE_KEYS.token) || null;
  } catch {
    return null;
  }
};

export const getUser = () => readJSON(STORAGE_KEYS.user, null);

export const getUserRole = () => {
  try {
    return window.localStorage.getItem(STORAGE_KEYS.role) || getUser()?.role || null;
  } catch {
    return getUser()?.role ?? null;
  }
};

export const isAuthenticated = () => Boolean(getToken() && getUser());

function saveSession({ token, user }) {
  window.localStorage.setItem(STORAGE_KEYS.token, token);
  window.localStorage.setItem(STORAGE_KEYS.user, JSON.stringify(user));
  window.localStorage.setItem(STORAGE_KEYS.role, user?.role ?? 'user');
  authCheckPromise = null;
}

export function clearSession() {
  ['token', 'user', 'role'].forEach((key) => {
    try {
      window.localStorage.removeItem(STORAGE_KEYS[key]);
    } catch {
      /* Abaikan jika storage tidak tersedia. */
    }
  });
  authCheckPromise = null;
}

/** POST /api/auth/login -> simpan token, role, dan info user dari backend. */
export async function login({ email, password }) {
  const payload = await apiFetch(ENDPOINTS.login, {
    method: 'POST',
    body: { email, password },
    silent: true,
  });

  const { token, user } = payload ?? {};
  if (!token || !user) {
    throw new Error('Respons login dari backend tidak valid.');
  }

  saveSession({ token, user });
  return { token, user };
}

/**
 * POST /api/auth/register.
 * Backend hanya menerima name, email, password dan selalu membuat role 'user'.
 * Konfirmasi password divalidasi di form, bukan dikirim ke backend.
 */
export async function register({ name, email, password }) {
  const payload = await apiFetch(ENDPOINTS.register, {
    method: 'POST',
    body: { name, email, password },
    silent: true,
  });

  return payload;
}

/** POST /api/auth/logout -> blacklist token lalu hapus sesi lokal. */
export async function logout({ redirect = true } = {}) {
  if (getToken()) {
    try {
      await apiFetch(ENDPOINTS.logout, {
        method: 'POST',
        auth: true,
        silent: true,
        skipAuthRedirect: true,
      });
    } catch {
      /* Token sudah invalid sekalipun, sesi lokal tetap harus dibersihkan. */
    }
  }

  clearSession();
  setFlash('Logout berhasil. Sesi Anda telah dihapus.', 'success');

  if (redirect) window.location.assign('index.html');
}

async function performCheckAuth({ redirectOnFail = true } = {}) {
  if (!getToken()) {
    clearSession();
    if (redirectOnFail) {
      setFlash('Sesi berakhir atau belum login. Silakan login kembali.', 'warning');
      window.location.assign('login.html');
    }
    return false;
  }

  try {
    const payload = await apiFetch(ENDPOINTS.me, {
      auth: true,
      silent: true,
      skipAuthRedirect: true,
    });

    const user = payload?.user;
    if (!user) throw new Error('Respons autentikasi dari backend tidak valid.');

    // Selalu segarkan role dari backend.
    window.localStorage.setItem(STORAGE_KEYS.user, JSON.stringify(user));
    window.localStorage.setItem(STORAGE_KEYS.role, user.role ?? 'user');
    return true;
  } catch (error) {
    clearSession();
    if (redirectOnFail) {
      const message = error?.status === 401
        ? 'Sesi berakhir. Silakan login kembali.'
        : 'Gagal memverifikasi sesi. Silakan login kembali.';
      setFlash(message, 'warning');
      window.location.assign('login.html');
    }
    return false;
  }
}

/** Verifikasi token ke GET /api/auth/me. */
export async function checkAuth(options = {}) {
  if (!authCheckPromise) authCheckPromise = performCheckAuth(options);

  try {
    return await authCheckPromise;
  } finally {
    authCheckPromise = null;
  }
}

/**
 * Guard halaman/aksi protected.
 * @param {string|string[]} allowedRoles Contoh: ['creator']
 */
export async function checkRole(allowedRoles = ['creator'], { redirectOnFail = true } = {}) {
  const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];
  const authenticated = await checkAuth({ redirectOnFail: false });

  if (!authenticated) {
    if (redirectOnFail) {
      setFlash('Sesi berakhir atau belum login. Silakan login kembali.', 'warning');
      window.location.assign('login.html');
    }
    return false;
  }

  const role = getUserRole();
  if (!roles.includes(role)) {
    if (redirectOnFail) {
      setFlash('Halaman ini hanya dapat diakses oleh creator.', 'error');
      window.location.assign('index.html');
    }
    return false;
  }

  return true;
}

/** Navbar responsif + area akun yang mengikuti status login/role. */
export function initNavbar({ active = 'home' } = {}) {
  const toggle = qs('[data-nav-toggle]');
  const menu = qs('[data-nav-menu]');
  const authArea = qs('[data-auth-area]');
  const creatorLink = qs('[data-creator-link]');

  if (toggle && menu) {
    toggle.addEventListener('click', () => {
      const willOpen = menu.classList.contains('hidden');
      menu.classList.toggle('hidden', !willOpen);
      toggle.setAttribute('aria-expanded', String(willOpen));
    });

    qsa('a', menu).forEach((link) => {
      link.addEventListener('click', () => {
        menu.classList.add('hidden');
        toggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  qsa('[data-nav-link]').forEach((link) => {
    if (link.dataset.navLink === active) {
      link.setAttribute('aria-current', 'page');
      link.classList.add('text-violet-300');
    }
  });

  if (creatorLink) {
    creatorLink.classList.toggle('hidden', getUserRole() !== 'creator');
  }

  if (!authArea) return;

  authArea.replaceChildren();

  if (isAuthenticated()) {
    const { name = 'Pengguna', role = 'user' } = getUser() ?? {};

    const avatar = createEl('div', {
      className: 'flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-blue-500 text-xs font-bold text-white',
      text: String(name).trim().charAt(0).toUpperCase() || 'F',
    });

    const meta = createEl('div', { className: 'hidden leading-tight sm:block' }, [
      createEl('span', { className: 'block max-w-32 truncate text-sm font-semibold text-white', text: name }),
      createEl('span', {
        className: 'block text-xs text-violet-300',
        text: role === 'creator' ? 'Creator' : 'Member',
      }),
    ]);

    const logoutButton = createEl('button', {
      className: 'btn-secondary ml-1 px-3 py-2 text-xs',
      attrs: { type: 'button' },
      text: 'Logout',
    });
    logoutButton.addEventListener('click', () => logout());

    authArea.append(createEl('div', { className: 'flex items-center gap-2' }, [
      avatar,
      meta,
      logoutButton,
    ]));
  } else {
    const loginLink = createEl('a', {
      className: 'rounded-lg px-3 py-2 text-sm font-medium text-slate-200 transition hover:text-white',
      attrs: { href: 'login.html' },
      text: 'Login',
    });
    const registerLink = createEl('a', {
      className: 'btn-primary px-4 py-2 text-xs',
      attrs: { href: 'register.html' },
      text: 'Register',
    });
    authArea.append(createEl('div', { className: 'flex items-center gap-1 sm:gap-2' }, [
      loginLink,
      registerLink,
    ]));
  }
}
