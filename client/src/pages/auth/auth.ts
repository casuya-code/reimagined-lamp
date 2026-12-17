import loginHtml from './login.html?raw';
import registerHtml from './register.html?raw';
import forgotHtml from './forgot-password.html?raw';
import resetHtml from './reset-password.html?raw';
import * as authApi from '../../api/authApi';
import { toast } from '../../components/toast';

function render(root: HTMLElement, html: string, onSubmit: (form: HTMLFormElement) => Promise<void>) {
  root.innerHTML = `<section class="page">${html}</section>`;
  root.querySelector('form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    try {
      await onSubmit(form);
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  });
}

function values(form: HTMLFormElement) {
  return Object.fromEntries(new FormData(form)) as Record<string, string>;
}

function nextPath(fallback = '/studio.html') {
  const next = new URLSearchParams(location.search).get('next');
  // Only allow same-origin relative paths.
  if (next && next.startsWith('/') && !next.startsWith('//')) return next;
  return fallback;
}

export function mountLogin(root: HTMLElement) {
  render(root, loginHtml, async (form) => {
    const { email, password } = values(form);
    await authApi.login(email, password);
    location.href = nextPath('/studio.html');
  });
}

export function mountRegister(root: HTMLElement) {
  render(root, registerHtml, async (form) => {
    const { email, password, fullName } = values(form);
    await authApi.register(email, password, fullName || undefined);
    location.href = nextPath('/studio.html');
  });
}

export function mountForgotPassword(root: HTMLElement) {
  render(root, forgotHtml, async (form) => {
    const { email } = values(form);
    const res = await authApi.forgotPassword(email);
    toast(res.message);
    form.reset();
  });
}

export function mountResetPassword(root: HTMLElement) {
  render(root, resetHtml, async (form) => {
    const v = values(form);
    if (v.password !== v.confirm) throw new Error('Passwords do not match');
    const token = v.token || new URLSearchParams(location.search).get('token') || '';
    const res = await authApi.resetPassword(token, v.password);
    toast(res.message);
    setTimeout(() => (location.href = '/login.html'), 800);
  });
}
