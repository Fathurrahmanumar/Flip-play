/**
 * Halaman Register: role default 'user' ditentukan backend.
 * Tidak ada pilihan role creator di form ini.
 */
import { ApiError } from './api.js';
import { initNavbar, register } from './auth.js';
import {
  clearFieldErrors,
  getFormValues,
  qs,
  setFlash,
  setLoading,
  showFieldErrors,
  showFlash,
  showToast,
} from './utils.js';

const form = qs('[data-register-form]');
const alertBox = qs('[data-register-alert]');
const submitButton = qs('[data-register-submit]');

function showAlert(message, type = 'error') {
  if (!alertBox) return;
  alertBox.textContent = message;
  alertBox.classList.toggle('border-rose-400/30', type === 'error');
  alertBox.classList.toggle('bg-rose-500/10', type === 'error');
  alertBox.classList.toggle('border-emerald-400/30', type === 'success');
  alertBox.classList.toggle('bg-emerald-500/10', type === 'success');
  alertBox.classList.remove('hidden');
}

form?.addEventListener('submit', async (event) => {
  event.preventDefault();
  alertBox?.classList.add('hidden');
  clearFieldErrors(form);

  const { name = '', email = '', password = '', password_confirmation: confirmation = '' } = getFormValues(form);
  const errors = {};

  if (!name.trim()) errors.name = ['Nama wajib diisi.'];
  else if (name.trim().length > 255) errors.name = ['Nama maksimal 255 karakter.'];

  if (!email.trim()) errors.email = ['Email wajib diisi.'];
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errors.email = ['Format email tidak valid.'];

  if (!password) errors.password = ['Kata sandi wajib diisi.'];
  else if (password.length < 6) errors.password = ['Kata sandi minimal 6 karakter.'];

  if (confirmation !== password) {
    errors.password_confirmation = ['Konfirmasi kata sandi tidak cocok.'];
  }

  if (Object.keys(errors).length > 0) {
    showFieldErrors(form, errors);
    showAlert('Mohon periksa field yang ditandai.');
    return;
  }

  setLoading(submitButton, true, 'Mendaftar...');

  try {
    await register({ name: name.trim(), email: email.trim(), password });
    showAlert('Registrasi berhasil! Anda akan diarahkan ke halaman login.', 'success');
    showToast('Registrasi berhasil. Silakan login.', 'success');
    setFlash('Registrasi berhasil. Akun Anda dibuat dengan role user.', 'success');

    form.querySelectorAll('input, button').forEach((el) => { el.disabled = true; });
    window.setTimeout(() => window.location.assign('login.html'), 1200);
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Registrasi gagal. Silakan coba lagi.';
    if (error?.errors) showFieldErrors(form, error.errors);
    showAlert(message);
    showToast(message, 'error');
    setLoading(submitButton, false);
  }
});

initNavbar({ active: 'register' });
showFlash();
