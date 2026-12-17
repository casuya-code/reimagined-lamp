import type { User } from '../types/auth.types';
import { logout } from '../api/authApi';
import { toast } from './toast';

export function mountNavbar(user: User | null) {
  document.querySelector('.app-nav')?.remove();
  const nav = document.createElement('nav');
  nav.className = 'app-nav';
  nav.innerHTML = `
    <a class="brand" href="/">3D STUDIO</a>
    <div class="links">
      ${user ? `<span>${user.fullName || user.email}</span><a href="/studio.html">Studio</a><button class="btn ghost" data-logout>Log out</button>` : `<a href="/login.html">Log In</a><a class="btn" href="/register.html">Create Account</a>`}
    </div>`;
  document.body.prepend(nav);
  nav.querySelector('[data-logout]')?.addEventListener('click', async () => {
    await logout();
    location.href = '/';
  });
}

export { toast };
