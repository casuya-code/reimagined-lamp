import template from './home.html?raw';
import { mountHomePreview } from '../../scene3d/homePreview';

let disposePreview: (() => void) | null = null;

export function mountHome(root: HTMLElement) {
  disposePreview?.();
  root.innerHTML = template;

  const modelHost = root.querySelector<HTMLElement>('#home-model');
  if (modelHost) disposePreview = mountHomePreview(modelHost);

  const tiltCard = root.querySelector<HTMLElement>('#tilt-card');
  const toast = root.querySelector<HTMLElement>('#status-toast');
  let toastTimer: number | undefined;

  function showToast(message: string) {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove('visible'), 2400);
  }

  if (tiltCard) {
    tiltCard.addEventListener('mousemove', (event) => {
      const rect = tiltCard.getBoundingClientRect();
      const nx = (event.clientX - rect.left) / rect.width - 0.5;
      const ny = (event.clientY - rect.top) / rect.height - 0.5;
      const rotateY = nx * 7;
      const rotateX = -ny * 7;
      tiltCard.style.transform = `perspective(900px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg)`;
    });
    tiltCard.addEventListener('mouseleave', () => {
      tiltCard.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg)';
    });
  }

  root.querySelectorAll<HTMLButtonElement>('[data-auth-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const action = btn.dataset.authAction;
      const target = action === 'login' ? '/login.html' : '/register.html';
      showToast(`Navigating to ${action === 'login' ? 'Log In' : 'Create Account'}...`);
      window.setTimeout(() => {
        window.location.href = target;
      }, 350);
    });
  });

  // If already signed in, swap the auth links for a direct Studio link.
  fetch('/api/auth/me', { credentials: 'include' })
    .then((res) => (res.ok ? res.json() : Promise.reject()))
    .then(() => {
      const nav = root.querySelector('nav');
      if (!nav) return;
      nav.innerHTML = `
        <a href="/studio.html" class="text-sm font-semibold text-white bg-[#6d5dfc] hover:bg-[#5c4bed] px-4 py-2 rounded-lg transition-colors">Open Studio</a>
      `;
    })
    .catch(() => {});
}
