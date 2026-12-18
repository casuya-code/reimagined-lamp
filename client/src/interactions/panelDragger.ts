import { pointerGuard } from './pointerGuard';

export function makePanelDraggable(panel: HTMLElement, handle: HTMLElement) {
  let startX = 0;
  let startY = 0;
  let originLeft = 0;
  let originTop = 0;
  let pointerId: number | null = null;

  handle.addEventListener('pointerdown', (e) => {
    if (pointerGuard.current !== 'none') return;
    if (!pointerGuard.acquire('panel-drag', e.pointerId)) return;
    const rect = panel.getBoundingClientRect();
    panel.style.left = `${rect.left}px`;
    panel.style.top = `${rect.top}px`;
    panel.style.right = 'auto';
    panel.style.bottom = 'auto';
    startX = e.clientX;
    startY = e.clientY;
    originLeft = rect.left;
    originTop = rect.top;
    pointerId = e.pointerId;
    handle.setPointerCapture?.(e.pointerId);
    e.preventDefault();

    const onMove = (ev: PointerEvent) => {
      if (pointerGuard.current !== 'panel-drag' || pointerGuard.activePointerId !== pointerId) return;
      const snap = 14;
      let left = Math.min(window.innerWidth - 80, Math.max(8, originLeft + (ev.clientX - startX)));
      let top = Math.min(window.innerHeight - 48, Math.max(8, originTop + (ev.clientY - startY)));
      const w = panel.offsetWidth || 280;
      const right = left + w;
      if (Math.abs(left - 10) < snap) left = 10;
      if (Math.abs(top - 68) < snap) top = 68;
      if (Math.abs(window.innerWidth - 10 - right) < snap) left = Math.max(8, window.innerWidth - 10 - w);
      if (Math.abs(window.innerHeight - 10 - (top + (panel.offsetHeight || 120))) < snap) top = Math.max(8, window.innerHeight - 10 - (panel.offsetHeight || 120));
      panel.style.left = `${left}px`;
      panel.style.top = `${top}px`;
    };
    const onUp = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      pointerGuard.release(ev.pointerId);
      pointerId = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  });
}
