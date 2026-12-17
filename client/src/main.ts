import { mountNavbar } from './components/navbar';
import { mountToast } from './components/toast';
import { getSession } from './api/authApi';

const app = document.querySelector<HTMLElement>('#app')!;

async function route() {
  const path = window.location.pathname;
  if (path.includes('login.html')) return (await import('./pages/auth/auth')).mountLogin(app);
  if (path.includes('register.html')) return (await import('./pages/auth/auth')).mountRegister(app);
  if (path.includes('forgot-password.html')) return (await import('./pages/auth/auth')).mountForgotPassword(app);
  if (path.includes('reset-password.html')) return (await import('./pages/auth/auth')).mountResetPassword(app);
  if (path.includes('studio')) return (await import('./pages/studio/studio')).mountStudio(app);
  return (await import('./pages/home/home')).mountHome(app);
}

async function boot() {
  mountToast();
  const path = window.location.pathname;
  const isHome = path === '/' || path === '/index.html';
  const isStudio = path.includes('studio');
  if (!isHome && !isStudio) {
    const session = await getSession().catch(() => null);
    mountNavbar(session?.user || null);
  }
  await route();
}

boot();
