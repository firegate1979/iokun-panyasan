import { useEffect, useRef, type PointerEvent } from 'react';
import { sound } from '../audio/sound';
import { guard, instantOk } from '../input/guard';
import { anim } from '../ui/fx';

const MIN_RESULT_MS = 450;

/** A result owns one completion, with a short minimum display and a bounded wait. */
export function useResult() {
  const pending = useRef<{ started: number; timer: ReturnType<typeof setTimeout>; finish: () => void } | undefined>(undefined);
  const stop = () => {
    clearTimeout(pending.current?.timer);
    pending.current = undefined;
  };
  useEffect(() => stop, []);
  const finish = () => {
    const current = pending.current;
    if (!current) return;
    stop();
    current.finish();
  };
  const start = (ms: number, done: () => void) => {
    if (!pending.current) pending.current = { started: performance.now(), timer: setTimeout(finish, ms), finish: done };
  };
  const poke = (e: PointerEvent, picture: Element | null) => {
    if (!pending.current || e.button !== 0 || !instantOk(e.clientX, e.clientY)) return;
    e.stopPropagation();
    guard.claimPress(e.pointerId);
    sound.unlock();
    sound.effect('puni');
    anim(picture, 'result-poke');
    if (performance.now() - pending.current.started >= MIN_RESULT_MS) finish();
  };
  return { start, stop, poke };
}
