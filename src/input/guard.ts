// Toddler touch guard.
//  - Ordinary buttons confirm on release inside the target (click), never on down.
//  - While two or more fingers are down on the play area (several fingers, a
//    palm) nothing is confirmed; every pointer that shared the screen with
//    another is void.
//  - Presses that start within 20px of the screen edge are ignored, and such a
//    resting hand (a thumb holding the iPad) never voids the other finger.
//  - Play objects (bread!) answer the moment a finger lands ("instant" presses).
//    The click that follows such a press is swallowed unless it lands on the very
//    object that answered, so a screen that changes under the finger can never
//    receive a ghost tap.
export const EDGE_PX = 20;
const SETTLE_MS = 80;
const CLAIM_MS = 450;

type Pointer = { edge: boolean; multi: boolean };

export const isEdge = (x: number, y: number, w: number, h: number) =>
  x < EDGE_PX || y < EDGE_PX || x > w - EDGE_PX || y > h - EDGE_PX;

export class TouchGuard {
  private active = new Map<number, Pointer>();
  private last: Pointer = { edge: false, multi: false };
  private settleUntil = 0;
  private claim?: { el: Element; id: number; until: number };

  private inner() {
    let n = 0;
    for (const p of this.active.values()) if (!p.edge) n++;
    return n;
  }

  down(id: number, x: number, y: number, w: number, h: number) {
    // a new press: a released instant press can no longer own the next click
    if (this.claim && !this.active.has(this.claim.id)) this.claim = undefined;
    const edge = isEdge(x, y, w, h);
    this.active.set(id, { edge, multi: false });
    if (edge) return;
    if (this.inner() > 1) for (const p of this.active.values()) if (!p.edge) p.multi = true;
  }

  up(id: number, now: number) {
    const p = this.active.get(id);
    this.active.delete(id);
    if (this.claim?.id === id) this.claim.until = now + CLAIM_MS;
    this.last = p ?? { edge: false, multi: false };
    if (this.inner()) {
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
    this.claim = undefined;
  }

  /** May the action that follows the latest release run? */
  allow(now: number): boolean {
    return !this.last.edge && !this.last.multi && this.inner() === 0 && now >= this.settleUntil;
  }

  /** An instant play object answered pointer `id`; the click of that press belongs to it. */
  claimPress(el: Element, id: number) {
    this.claim = { el, id, until: Infinity };
  }

  /** Is this click the leftover of an instant press that already answered? */
  swallows(target: EventTarget | null, now: number): boolean {
    const c = this.claim;
    if (!c) return false;
    if (now > c.until) {
      this.claim = undefined;
      return false;
    }
    return !(target && c.el.isConnected && c.el.contains(target as Node));
  }

  get held() {
    return this.inner() > 1;
  }
}

export const guard = new TouchGuard();
const clock = () => performance.now();

/** May a play object answer a finger that just landed here? (Everything but the screen edge.) */
export function instantOk(x: number, y: number): boolean {
  if (typeof window === 'undefined') return true;
  return !isEdge(x, y, window.innerWidth, window.innerHeight);
}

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
    if (guard.swallows(e.target, clock()) || !guard.allow(clock())) {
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
