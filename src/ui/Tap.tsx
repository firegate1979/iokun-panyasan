// Big toddler button: squishes the moment a finger lands, confirms on release
// inside the button (the click). On iPhone it is a native switch control so
// each confirmed press gives a light haptic tick.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { sound } from '../audio/sound';
import { guard } from '../input/guard';

type Props = {
  children: ReactNode;
  onTap: () => void;
  label: string;
  className?: string;
  style?: CSSProperties;
  disabled?: boolean;
  squish?: boolean;
  quiet?: boolean;
  [data: `data-${string}`]: string | number | boolean | undefined;
};

export function supportsSwitchHaptics() {
  if (typeof navigator === 'undefined') return false;
  return navigator.maxTouchPoints > 0 && typeof navigator.vibrate !== 'function'
    && /AppleWebKit/.test(navigator.userAgent)
    && (/iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel');
}

export function Tap({ children, onTap, label, className = '', style, disabled, squish = true, quiet = false, ...data }: Props) {
  const [native] = useState(supportsSwitchHaptics);
  const [down, setDown] = useState(false);
  const ref = useRef<HTMLElement | null>(null);
  const press = {
    onPointerDown: (e: React.PointerEvent) => {
      if (disabled || !e.isPrimary) return;
      sound.unlock();
      if (squish) setDown(true);
      if (!quiet) sound.effect('puni');
    },
    onPointerUp: () => setDown(false),
    onPointerCancel: () => setDown(false),
    onPointerLeave: () => setDown(false),
  };
  const cls = `tap ${className}${down ? ' is-down' : ''}`;
  const fire = () => {
    if (disabled) return;
    if (!quiet) sound.buzz();
    onTap();
  };
  if (native) {
    return (
      <label {...data} ref={ref as React.Ref<HTMLLabelElement>} className={`${cls} haptic`} style={style}
        aria-disabled={disabled || undefined} {...press}
        onClick={(e) => { if (disabled) e.preventDefault(); }}>
        <input type="checkbox" {...{ switch: '' }} aria-label={label} disabled={disabled} onInput={fire} />
        {children}
      </label>
    );
  }
  return (
    <button {...data} ref={ref as React.Ref<HTMLButtonElement>} type="button" className={cls} style={style}
      aria-label={label} disabled={disabled} {...press} onClick={fire}>
      {children}
    </button>
  );
}

/** Press-and-hold button (the moon, the parent gate). Fills a ring while held. */
export function HoldButton({ children, onDone, label, ms, className = '', ...data }: {
  children: ReactNode; onDone: () => void; label: string; ms: number; className?: string;
  [data: `data-${string}`]: string | number | boolean | undefined;
}) {
  const [p, setP] = useState(0);
  const timer = useRef<number | undefined>(undefined);
  const start = useRef(0);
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
      onDone();
    } else timer.current = requestAnimationFrame(tick);
  };
  return (
    <button {...data} type="button" className={`hold ${className}`} aria-label={label}
      style={{ ['--p' as string]: p }}
      onPointerDown={(e) => {
        if (!e.isPrimary) return;
        sound.unlock();
        start.current = performance.now();
        try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* ignore */ }
        timer.current = requestAnimationFrame(tick);
      }}
      onPointerUp={stop} onPointerCancel={stop}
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
