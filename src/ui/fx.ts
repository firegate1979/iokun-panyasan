import type { Step } from '../audio/lines';
import { sound, type Effect } from '../audio/sound';

export const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Play a cue (optionally after an effect), then resolve after the voice ends (or after `min` ms when muted). */
export async function speak(steps: readonly Step[], min = 900, effect?: Effect, max = 15000): Promise<void> {
  const started = performance.now();
  await Promise.race([sound.say(steps, effect), wait(max)]);
  const left = min - (performance.now() - started);
  if (left > 0) await wait(left);
}

/** A ring of soft sparkles around an element (pure CSS animation, no flashing). */
export function burst(el: Element | null, host: Element | null = el?.closest('.screen') ?? null) {
  if (!el || !host) return;
  const s = host.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  const cx = r.left + r.width / 2 - s.left;
  const cy = r.top + r.height / 2 - s.top;
  for (let i = 0; i < 8; i++) {
    const p = document.createElement('span');
    p.className = 'spark';
    p.setAttribute('aria-hidden', 'true');
    const a = (i / 8) * Math.PI * 2;
    p.style.left = `${cx}px`;
    p.style.top = `${cy}px`;
    p.style.setProperty('--dx', `${Math.cos(a) * 90}px`);
    p.style.setProperty('--dy', `${Math.sin(a) * 90}px`);
    p.style.setProperty('--c', ['#ffd66b', '#ff8fb8', '#8fd6c4', '#ffffff'][i % 4]);
    host.appendChild(p);
    setTimeout(() => p.remove(), 950);
  }
}

/** Restart a CSS animation class. */
export function anim(el: Element | null, cls: string) {
  if (!el) return;
  el.classList.remove(cls);
  void (el as HTMLElement).offsetWidth;
  el.classList.add(cls);
}

export function pickOne<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}
