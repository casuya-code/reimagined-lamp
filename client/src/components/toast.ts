let stack: HTMLElement | null = null;

export function mountToast() {
  if (stack) return;
  stack = document.createElement('div');
  stack.className = 'toast-stack';
  document.body.appendChild(stack);
}

export function toast(message: string, kind: 'info' | 'error' = 'info', ms = 3500) {
  mountToast();
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.textContent = message;
  stack!.appendChild(el);
  setTimeout(() => el.remove(), ms);
}
