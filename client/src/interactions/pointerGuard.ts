import type { InteractionLock } from '../types/studio.types';

type Listener = (lock: InteractionLock, pointerId: number | null) => void;

class PointerGuard {
  private lock: InteractionLock = 'none';
  private pointerId: number | null = null;
  private listeners = new Set<Listener>();

  get current() {
    return this.lock;
  }

  get activePointerId() {
    return this.pointerId;
  }

  canAcquire(requested: InteractionLock, pointerId: number) {
    return this.lock === 'none' || (this.lock === requested && this.pointerId === pointerId);
  }

  acquire(requested: InteractionLock, pointerId: number) {
    if (!this.canAcquire(requested, pointerId)) return false;
    this.lock = requested;
    this.pointerId = pointerId;
    this.emit();
    return true;
  }

  release(pointerId?: number) {
    if (pointerId !== undefined && this.pointerId !== pointerId) return;
    this.lock = 'none';
    this.pointerId = null;
    this.emit();
  }

  onChange(fn: Listener) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    this.listeners.forEach((fn) => fn(this.lock, this.pointerId));
  }
}

export const pointerGuard = new PointerGuard();

export function attachGlobalPointerRelease() {
  const release = (e: PointerEvent) => pointerGuard.release(e.pointerId);
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  window.addEventListener('blur', () => pointerGuard.release());
}
