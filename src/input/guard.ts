export const EDGE_PX = 20;
const PALM_MS = 180;
const CONTACT_TTL_MS = 10_000;
const CLICK_MS = 450;

type Contact = { edge: boolean; blocked: boolean; at: number; claimed: boolean; type?: string; nativeInput?: HTMLInputElement };
type Release = Contact & { until: number; x?: number; y?: number };

export const isEdge = (x: number, y: number, w: number, h: number) =>
  x < EDGE_PX || y < EDGE_PX || x > w - EDGE_PX || y > h - EDGE_PX;

export class TouchGuard {
  private active = new Map<number, Contact>();
  private releases = new Map<number, Release>();

  private prune(now: number) {
    for (const [id, p] of this.active) if (now - p.at >= CONTACT_TTL_MS) this.active.delete(id);
    for (const [id, p] of this.releases) if (now > p.until) this.releases.delete(id);
  }

  down(id: number, x: number, y: number, w: number, h: number, now = performance.now(), type?: string, primary = false) {
    this.prune(now);
    // A new primary pointer of this type means its previous sequence ended.
    if (primary && type) for (const [key, p] of this.active) if (p.type === type) this.active.delete(key);
    this.releases.delete(id);
    const p = { edge: isEdge(x, y, w, h), blocked: false, at: now, claimed: false, type };
    if (!p.edge) for (const [key, other] of this.active) {
      if (key !== id && !other.edge && now - other.at < PALM_MS) other.blocked = p.blocked = true;
    }
    this.active.set(id, p);
  }

  up(id: number, now: number, x?: number, y?: number, cancelled = false) {
    const p = this.active.get(id);
    this.active.delete(id);
    this.prune(now);
    if (p) this.releases.set(id, { ...p, blocked: p.blocked || cancelled, until: now + CLICK_MS, x, y });
  }

  reset() {
    this.active.clear();
    this.releases.clear();
  }

  isActive(id: number) {
    this.prune(performance.now());
    return this.active.has(id);
  }

  canConfirm(id: number) {
    const p = this.releases.get(id);
    return !!p && !p.edge && !p.blocked && !p.claimed;
  }

  /** Suppress the compatibility click for a press already handled on down/up,
   * even when the element that answered has disappeared. */
  claimPress(id: number, nativeInput?: HTMLInputElement) {
    const p = this.active.get(id) ?? this.releases.get(id);
    if (p) {
      p.claimed = true;
      p.nativeInput = nativeInput;
    }
  }

  blocksClick(id: number | undefined, now: number, x?: number, y?: number, target?: EventTarget | null, adult = false) {
    this.prune(now);
    // Older WebKit sends a MouseEvent. Match the release by position and time.
    const p = id !== undefined && id > 0 ? this.releases.get(id) :
      [...this.releases.values()].reverse().find(p => Math.abs(p.x! - x!) <= 6 && Math.abs(p.y! - y!) <= 6);
    if (p?.claimed) return !p.nativeInput || p.nativeInput !== target;
    return !!p && !adult && (p.edge || p.blocked);
  }
}

export const guard = new TouchGuard();

/** May a play object answer a finger that just landed here? */
export function instantOk(x: number, y: number): boolean {
  return typeof window === 'undefined' || !isEdge(x, y, window.innerWidth, window.innerHeight);
}

export function installGuard(target: Window = window) {
  const onDown = (e: PointerEvent) => guard.down(e.pointerId, e.clientX, e.clientY, target.innerWidth, target.innerHeight,
    performance.now(), e.pointerType, e.isPrimary);
  const onUp = (e: PointerEvent) => guard.up(e.pointerId, performance.now(), e.clientX, e.clientY);
  const onCancel = (e: PointerEvent) => guard.up(e.pointerId, performance.now(), e.clientX, e.clientY, true);
  const onClick = (e: MouseEvent) => {
    if (e.detail === 0) return;
    const adult = !!(e.target as Element | null)?.closest?.('[data-adult]');
    if (guard.blocksClick((e as PointerEvent).pointerId, performance.now(), e.clientX, e.clientY, e.target, adult)) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  };
  const reset = () => guard.reset();
  const noGesture = (e: Event) => e.preventDefault();
  target.addEventListener('pointerdown', onDown, true);
  target.addEventListener('pointerup', onUp, true);
  target.addEventListener('pointercancel', onCancel, true);
  target.addEventListener('click', onClick, true);
  target.addEventListener('blur', reset);
  target.addEventListener('pagehide', reset);
  target.document.addEventListener('visibilitychange', reset);
  target.addEventListener('gesturestart', noGesture, { passive: false });
  target.document.addEventListener('dblclick', noGesture, { passive: false });
  return () => {
    target.removeEventListener('pointerdown', onDown, true);
    target.removeEventListener('pointerup', onUp, true);
    target.removeEventListener('pointercancel', onCancel, true);
    target.removeEventListener('click', onClick, true);
    target.removeEventListener('blur', reset);
    target.removeEventListener('pagehide', reset);
    target.document.removeEventListener('visibilitychange', reset);
    target.removeEventListener('gesturestart', noGesture);
    target.document.removeEventListener('dblclick', noGesture);
    guard.reset();
  };
}
