/**
 * Halaman Login: email + password -> JWT dari backend -> localStorage -> beranda.
 */
import { ApiError } from './api.js';
import { getUser, initNavbar, isAuthenticated, login } from './auth.js';
import {
  clearFieldErrors,
  createEl,
  getFormValues,
  qs,
  setFlash,
  setLoading,
  showFieldErrors,
  showFlash,
  showToast,
} from './utils.js';

const form = qs('[data-login-form]');
const alertBox = qs('[data-login-alert]');
const submitButton = qs('[data-login-submit]');
const passwordInput = qs('[name="password"]', form ?? document);
const togglePassword = qs('[data-toggle-password]');

function showAlert(message) {
  if (!alertBox) return;
  alertBox.textContent = message;
  alertBox.classList.remove('hidden');
}

function hideAlert() {
  alertBox?.classList.add('hidden');
}

function showSignedInNotice() {
  const user = getUser();
  const target = qs('[data-signed-in-notice]');
  if (!target || !user) return;

  const link = createEl('a', {
    className: 'font-semibold text-violet-300 underline underline-offset-4',
    attrs: { href: 'index.html' },
    text: 'kembali ke beranda',
  });

  target.replaceChildren(
    document.createTextNode(`Anda sudah login sebagai ${user.name ?? 'pengguna'}. `),
    link,
  );
  target.classList.remove('hidden');
}

if (togglePassword && passwordInput) {
  togglePassword.addEventListener('click', () => {
    const isPassword = passwordInput.type === 'password';
    passwordInput.type = isPassword ? 'text' : 'password';
    togglePassword.textContent = isPassword ? 'Sembunyikan' : 'Tampilkan';
    togglePassword.setAttribute('aria-label', isPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi');
  });
}

form?.addEventListener('submit', async (event) => {
  event.preventDefault();
  hideAlert();
  clearFieldErrors(form);

  const { email = '', password = '' } = getFormValues(form);
  const errors = {};

  if (!email.trim()) errors.email = ['Email wajib diisi.'];
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errors.email = ['Format email tidak valid.'];
  if (!password) errors.password = ['Kata sandi wajib diisi.'];

  if (Object.keys(errors).length > 0) {
    showFieldErrors(form, errors);
    showAlert('Mohon periksa kembali email dan kata sandi.');
    return;
  }

  setLoading(submitButton, true, 'Memproses...');

  try {
    const { user } = await login({ email: email.trim(), password });
    setFlash(`Login berhasil. Selamat datang, ${user?.name ?? 'pengguna'}!`, 'success');
    window.location.assign('index.html');
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Login gagal. Silakan coba lagi.';
    if (error?.errors) showFieldErrors(form, error.errors);
    showAlert(message);
    showToast(message, 'error');
  } finally {
    setLoading(submitButton, false);
  }
});

initNavbar({ active: 'login' });
showFlash();
if (isAuthenticated()) showSignedInNotice();
