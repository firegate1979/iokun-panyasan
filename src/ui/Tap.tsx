// Big toddler button. Ordinary buttons squish the moment a finger lands and
// confirm on release inside the button (the click). Play objects (`instant`:
// bread, dough, trays) answer the moment a finger lands, even with
// a hand resting on the screen edge, and a finger that slips off afterwards
// still counts. On iPhone it is a native switch control so each press gives a
// light haptic tick.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { sound } from '../audio/sound';
import { guard, instantOk } from '../input/guard';
import { HouseIcon } from './art';

type Props = {
  children: ReactNode;
  onTap: () => void;
  label: string;
  className?: string;
  style?: CSSProperties;
  disabled?: boolean;
  squish?: boolean;
  quiet?: boolean;
  /** Answer on touch-down instead of on release (play objects, never exits). */
  instant?: boolean;
  multiTouch?: boolean;
  [data: `data-${string}`]: string | number | boolean | undefined;
};

export function supportsSwitchHaptics() {
  if (typeof navigator === 'undefined') return false;
  return navigator.maxTouchPoints > 0 && typeof navigator.vibrate !== 'function'
    && /AppleWebKit/.test(navigator.userAgent)
    && (/iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel');
}

export function Tap({ children, onTap, label, className = '', style, disabled, squish = true, quiet = false, instant = false, multiTouch = false, ...data }: Props) {
  const [native] = useState(supportsSwitchHaptics);
  const [down, setDown] = useState(false);
  const pressing = useRef(new Set<number>());
  const fire = () => {
    if (disabled) return;
    if (!quiet) sound.buzz();
    onTap();
  };
  const release = (e: React.PointerEvent) => {
    if (!instant && e.type === 'pointerup' && e.pointerType === 'touch' && pressing.current.has(e.pointerId)) {
      const r = e.currentTarget.getBoundingClientRect();
      const slop = 8;
      const inside = e.clientX >= r.left - slop && e.clientX <= r.right + slop &&
        e.clientY >= r.top - slop && e.clientY <= r.bottom + slop;
      if (!inside) guard.claimPress(e.pointerId);
      else if (!e.isPrimary && guard.canConfirm(e.pointerId)) {
        // Browsers need not synthesize a click for a secondary touch.
        guard.claimPress(e.pointerId);
        fire();
      }
    }
    pressing.current.delete(e.pointerId);
    if (!pressing.current.size) setDown(false);
  };
  const press = {
    onPointerDown: (e: React.PointerEvent) => {
      if (disabled || e.button !== 0 || !instantOk(e.clientX, e.clientY)) return;
      for (const id of pressing.current) if (id === e.pointerId || !guard.isActive(id)) pressing.current.delete(id);
      const nativeInput = native && e.target instanceof HTMLInputElement ? e.target : undefined;
      if (instant) {
        if (pressing.current.size && !multiTouch) {
          guard.claimPress(e.pointerId);
          return;
        }
        guard.claimPress(e.pointerId, nativeInput);
      }
      pressing.current.add(e.pointerId);
      if (instant) try { (nativeInput ?? e.currentTarget).setPointerCapture(e.pointerId); } catch { /* The press still counts. */ }
      sound.unlock();
      if (squish) setDown(true);
      if (!quiet) sound.effect('puni');
      if (instant) fire();
    },
    onPointerUp: release,
    onPointerCancel: release,
    onLostPointerCapture: release,
    onPointerLeave: (e: React.PointerEvent) => { if (!instant) setDown(false); else if (e.pointerType === 'mouse') release(e); },
  };
  const cls = `tap ${className}${down ? ' is-down' : ''}`;
  if (native) {
    return (
      <label {...data} className={`${cls} haptic`} style={style}
        aria-disabled={disabled || undefined} {...press}
        onClick={(e) => { if (disabled) e.preventDefault(); }}>
        <input type="checkbox" {...{ switch: '' }} aria-label={label} disabled={disabled}
          onClick={e => { if (!instant || e.detail === 0) fire(); }} />
        {children}
      </label>
    );
  }
  return (
    <button {...data} type="button" className={cls} style={style}
      aria-label={label} disabled={disabled} {...press} onClick={fire}>
      {children}
    </button>
  );
}

/** Press-and-hold button. Fills a ring while held. */
export function HoldButton({ children, onDone, label, ms, className = '', onShort, ...data }: {
  children: ReactNode; onDone: () => void; label: string; ms: number; className?: string; onShort?: () => void;
  [data: `data-${string}`]: string | number | boolean | undefined;
}) {
  const [p, setP] = useState(0);
  const owner = useRef<number | 'key' | undefined>(undefined);
  const timer = useRef<number | undefined>(undefined);
  const start = useRef(0);
  const done = useRef(onDone);
  done.current = onDone;
  const stop = () => {
    if (timer.current) cancelAnimationFrame(timer.current);
    timer.current = undefined;
    owner.current = undefined;
    setP(0);
  };
  useEffect(() => {
    const end = (e: PointerEvent) => {
      if (owner.current === e.pointerId) stop();
    };
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    window.addEventListener('blur', stop);
    window.addEventListener('pagehide', stop);
    document.addEventListener('visibilitychange', stop);
    return () => {
      if (timer.current) cancelAnimationFrame(timer.current);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      window.removeEventListener('blur', stop);
      window.removeEventListener('pagehide', stop);
      document.removeEventListener('visibilitychange', stop);
    };
  }, []);
  const tick = () => {
    if (document.hidden || (typeof owner.current === 'number' && !guard.isActive(owner.current))) return stop();
    const v = Math.min(1, (performance.now() - start.current) / ms);
    setP(v);
    if (v >= 1) {
      timer.current = undefined;
      setP(0);
      done.current();
    } else timer.current = requestAnimationFrame(tick);
  };
  return (
    <button {...data} type="button" className={`hold ${className}`} aria-label={label}
      style={{ ['--p' as string]: p }}
      onPointerDown={(e) => {
        if (e.button !== 0 || !instantOk(e.clientX, e.clientY)) return;
        guard.claimPress(e.pointerId);
        if (owner.current === 'key' || (owner.current !== undefined && owner.current !== e.pointerId && guard.isActive(owner.current))) return;
        stop();
        owner.current = e.pointerId;
        sound.unlock();
        sound.effect('soft');
        setP(.04);
        start.current = performance.now();
        try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* ignore */ }
        timer.current = requestAnimationFrame(tick);
      }}
      onPointerUp={e => {
        if (owner.current !== e.pointerId) return;
        if (timer.current) onShort?.();
        stop();
      }} onLostPointerCapture={e => { if (owner.current === e.pointerId) stop(); }}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        if (e.repeat || owner.current !== undefined) return;
        owner.current = 'key';
        sound.unlock();
        sound.effect('soft');
        setP(.04);
        start.current = performance.now();
        timer.current = requestAnimationFrame(tick);
      }}
      onKeyUp={(e) => { if (owner.current === 'key' && (e.key === 'Enter' || e.key === ' ')) stop(); }}
      onBlur={() => { if (owner.current === 'key') stop(); }}
      onContextMenu={(e) => e.preventDefault()}>
      <span className="hold-ring" aria-hidden="true" />
      {children}
    </button>
  );
}

export function HomeButton({ className, ...props }: Omit<Parameters<typeof HoldButton>[0], 'children' | 'ms'>) {
  return <HoldButton {...props} onShort={() => sound.effect('soft')} ms={700} className={`home-exit ${className ?? ''}`}><HouseIcon /></HoldButton>;
}

/** A picture of bread that is not a button still answers a poke: it hops with a soft ぷに. */
export function Poke({ children, className = '', ...data }: {
  children: ReactNode; className?: string;
  [data: `data-${string}`]: string | number | boolean | undefined;
}) {
  return <span {...data} className={`poke ${className}`} aria-hidden="true" onPointerDown={(e) => {
    if (!instantOk(e.clientX, e.clientY)) return;
    sound.unlock();
    sound.effect('puni');
    const el = e.currentTarget;
    el.classList.remove('hop');
    void el.offsetWidth;
    el.classList.add('hop');
  }}>{children}</span>;
}
