// Toddler touch guard.
//  - A press is confirmed on release inside the target (click), never on down.
//  - While two or more pointers are down (several fingers, a palm) nothing is
//    confirmed; every pointer that shared the screen with another is void.
//  - Presses that start within 20px of the screen edge are ignored.
export const EDGE_PX = 20;
const SETTLE_MS = 80;

type Pointer = { edge: boolean; multi: boolean };

export class TouchGuard {
  private active = new Map<number, Pointer>();
  private last: Pointer = { edge: false, multi: false };
  private settleUntil = 0;

  down(id: number, x: number, y: number, w: number, h: number) {
    const edge = x < EDGE_PX || y < EDGE_PX || x > w - EDGE_PX || y > h - EDGE_PX;
    this.active.set(id, { edge, multi: false });
    if (this.active.size > 1) for (const p of this.active.values()) p.multi = true;
  }

  up(id: number, now: number) {
    const p = this.active.get(id);
    this.active.delete(id);
    this.last = p ?? { edge: false, multi: false };
    if (this.active.size) {
      // Fingers are still down: this release cannot confirm anything.
      this.last = { ...this.last, multi: true };
    } else if (p?.multi) this.settleUntil = now + SETTLE_MS;
  }

  cancel(id: number, now: number) {
    this.up(id, now);
    this.last = { edge: this.last.edge, multi: true };
  }

  reset() {
    this.active.clear();
    this.last = { edge: false, multi: false };
    this.settleUntil = 0;
  }

  /** May the action that follows the latest release run? */
  allow(now: number): boolean {
    return !this.last.edge && !this.last.multi && this.active.size === 0 && now >= this.settleUntil;
  }

  get held() {
    return this.active.size > 1;
  }
}

export const guard = new TouchGuard();
const clock = () => performance.now();

/** Installs capture-phase listeners so every click in the app goes through the guard. */
export function installGuard(target: Window = window) {
  const vw = () => target.innerWidth;
  const vh = () => target.innerHeight;
  const onDown = (e: PointerEvent) => guard.down(e.pointerId, e.clientX, e.clientY, vw(), vh());
  const onUp = (e: PointerEvent) => guard.up(e.pointerId, clock());
  const onCancel = (e: PointerEvent) => guard.cancel(e.pointerId, clock());
  const onClick = (e: MouseEvent) => {
    // Parent screens are for adults: no toddler guard there.
    if ((e.target as Element | null)?.closest?.('[data-adult]')) return;
    // Keyboard activation (detail 0) is not a touch.
    if (e.detail === 0) return;
    if (!guard.allow(clock())) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  };
  const onBlur = () => guard.reset();
  const noGesture = (e: Event) => e.preventDefault();
  target.addEventListener('pointerdown', onDown, true);
  target.addEventListener('pointerup', onUp, true);
  target.addEventListener('pointercancel', onCancel, true);
  target.addEventListener('click', onClick, true);
  target.addEventListener('blur', onBlur);
  // iOS pinch zoom and double-tap zoom.
  target.addEventListener('gesturestart', noGesture as EventListener, { passive: false } as AddEventListenerOptions);
  target.document.addEventListener('dblclick', noGesture, { passive: false });
  return () => {
    target.removeEventListener('pointerdown', onDown, true);
    target.removeEventListener('pointerup', onUp, true);
    target.removeEventListener('pointercancel', onCancel, true);
    target.removeEventListener('click', onClick, true);
    target.removeEventListener('blur', onBlur);
    target.removeEventListener('gesturestart', noGesture as EventListener);
    target.document.removeEventListener('dblclick', noGesture);
  };
}
