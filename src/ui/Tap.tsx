// Big toddler button. Ordinary buttons squish the moment a finger lands and
// confirm on release inside the button (the click). Play objects (`instant`:
// bread, dough, trays) answer the moment a finger lands — any finger, even with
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
  const ref = useRef<HTMLElement | null>(null);
  // fingers currently pressing this object, and "the click of this press was already answered"
  const pressing = useRef(new Set<number>());
  const answered = useRef(false);
  const fire = () => {
    if (disabled) return;
    if (!quiet) sound.buzz();
    onTap();
  };
  const release = (e: React.PointerEvent) => {
    pressing.current.delete(e.pointerId);
    if (!pressing.current.size) setDown(false);
  };
  const press = {
    onPointerDown: (e: React.PointerEvent) => {
      if (disabled) return;
      if (instant) {
        if (e.button !== 0 || !instantOk(e.clientX, e.clientY)) return;
        const first = pressing.current.size === 0;
        pressing.current.add(e.pointerId);
        // a palm or a second finger on the same object is the same press
        if (!first && !multiTouch) return;
        try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ }
        sound.unlock();
        if (squish) setDown(true);
        if (!quiet) sound.effect('puni');
        answered.current = true;
        guard.claimPress(e.currentTarget, e.pointerId);
        fire();
        return;
      }
      if (!e.isPrimary) return;
      sound.unlock();
      if (squish) setDown(true);
      if (!quiet) sound.effect('puni');
    },
    onPointerUp: release,
    onPointerCancel: release,
    onLostPointerCapture: release,
    onPointerLeave: (e: React.PointerEvent) => { if (!instant) setDown(false); else if (e.pointerType === 'mouse') release(e); },
    // keyboard activation is always its own press
    onKeyDown: () => { answered.current = false; },
  };
  const cls = `tap ${className}${down ? ' is-down' : ''}`;
  const click = () => {
    if (answered.current) {
      answered.current = false;
      return;
    }
    fire();
  };
  if (native) {
    return (
      <label {...data} ref={ref as React.Ref<HTMLLabelElement>} className={`${cls} haptic`} style={style}
        aria-disabled={disabled || undefined} {...press}
        onClick={(e) => { if (disabled) e.preventDefault(); }}>
        <input type="checkbox" {...{ switch: '' }} aria-label={label} disabled={disabled} onInput={click} />
        {children}
      </label>
    );
  }
  return (
    <button {...data} ref={ref as React.Ref<HTMLButtonElement>} type="button" className={cls} style={style}
      aria-label={label} disabled={disabled} {...press} onClick={click}>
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
  const timer = useRef<number | undefined>(undefined);
  const start = useRef(0);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => () => { if (timer.current) cancelAnimationFrame(timer.current); }, []);
  const stop = () => {
    if (timer.current) cancelAnimationFrame(timer.current);
    timer.current = undefined;
    setP(0);
  };
  const tick = () => {
    // a second finger or a palm cancels the hold
    if (guard.held || document.hidden) return stop();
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
        if (!e.isPrimary || e.button !== 0 || timer.current || !instantOk(e.clientX, e.clientY)) return;
        sound.unlock();
        start.current = performance.now();
        try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* ignore */ }
        guard.claimPress(e.currentTarget, e.pointerId);
        timer.current = requestAnimationFrame(tick);
      }}
      onPointerUp={() => {
        if (timer.current && !guard.held) onShort?.();
        stop();
      }} onPointerCancel={stop} onLostPointerCapture={stop}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        if (e.repeat || timer.current) return;
        sound.unlock();
        start.current = performance.now();
        timer.current = requestAnimationFrame(tick);
      }}
      onKeyUp={(e) => { if (e.key === 'Enter' || e.key === ' ') stop(); }}
      onBlur={stop}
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
