// Pre-recorded voice clips (never the browser text-to-speech), played through Web Audio.
// A cue is a list of clip ids and pauses; the "間" between clips depends on who speaks
// and how (src/audio/timing.ts), and a cue can wait for a sound effect to land first.
import type { Step } from './lines';
import { line } from './script';
import { gapBetween, isHushed } from './timing';
import { voiceManifest } from './voiceManifest';

const base = (import.meta as ImportMeta & { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './';
export const voiceUrl = (file: string) => `${base}voices/${file}.mp3`;
export const voiceFile = (clipId: string): string | undefined => voiceManifest[clipId];

type Clip = { buffer: AudioBuffer; offset: number; duration: number };

/** Skip the encoder lead-in/tail so a tap is answered immediately. */
export function trimClip(buffer: AudioBuffer): Clip {
  const data = buffer.getChannelData(0);
  const threshold = 0.008;
  let first = 0;
  while (first < data.length && Math.abs(data[first]) < threshold) first++;
  let last = data.length - 1;
  while (last > first && Math.abs(data[last]) < threshold) last--;
  if (first >= last) return { buffer, offset: 0, duration: buffer.duration };
  const rate = buffer.sampleRate;
  const offset = Math.max(0, first / rate - 0.02);
  return { buffer, offset, duration: Math.min(buffer.duration, last / rate + 0.1) - offset };
}

function decode(ctx: BaseAudioContext, data: ArrayBuffer) {
  return new Promise<AudioBuffer>((resolve, reject) => {
    const r = ctx.decodeAudioData(data.slice(0), resolve, reject) as Promise<AudioBuffer> | undefined;
    r?.then?.(resolve, reject);
  });
}

export type Planned = { id: string; at: number };

/** Start time (s, relative to the cue start) of every clip in a cue. Pauses replace the default gap. */
export function plan(steps: readonly Step[], durations: Record<string, number>, lead = 0): Planned[] {
  const out: Planned[] = [];
  let at = lead;
  let prev: string | undefined;
  let pause: number | undefined;
  for (const s of steps) {
    if (typeof s === 'number') {
      pause = (pause ?? 0) + s;
      continue;
    }
    if (prev !== undefined) at += durations[prev] + (pause ?? gapBetween(line(prev), line(s)));
    else if (pause) at += pause;
    out.push({ id: s, at });
    prev = s;
    pause = undefined;
  }
  return out;
}

class AudioCache<T> {
  private entries = new Map<string, { value: Promise<T>; bytes: number }>();
  private bytes = 0;

  constructor(private readonly cap: number, private readonly sizeOf: (value: T) => number) {}

  get(key: string, load: () => Promise<T>) {
    const cached = this.entries.get(key);
    if (cached) {
      this.entries.delete(key);
      this.entries.set(key, cached);
      return cached.value;
    }
    const entry = { value: load(), bytes: 0 };
    this.entries.set(key, entry);
    this.trim();
    void entry.value.then(value => {
      if (this.entries.get(key) !== entry) return;
      entry.bytes = this.sizeOf(value);
      this.bytes += entry.bytes;
      if (entry.bytes > this.cap) this.delete(key);
      this.trim();
    }, () => {
      if (this.entries.get(key) === entry) this.delete(key);
    });
    return entry.value;
  }

  private delete(key: string) {
    this.bytes -= this.entries.get(key)?.bytes ?? 0;
    this.entries.delete(key);
  }

  private trim() {
    while (this.bytes > this.cap || this.entries.size > 128) {
      const oldest = this.entries.keys().next().value;
      if (oldest === undefined) break;
      this.delete(oldest);
    }
  }

  clear() {
    this.entries.clear();
    this.bytes = 0;
  }
}

export class VoicePlayer {
  private files = new AudioCache<ArrayBuffer>(4 * 1024 ** 2, data => data.byteLength);
  private clips = new AudioCache<Clip>(16 * 1024 ** 2, ({ buffer }) => buffer.length * buffer.numberOfChannels * 4);
  private ctx?: BaseAudioContext;
  private playing = new Set<{ src: AudioBufferSourceNode; gain: GainNode; done: () => void }>();
  private generation = 0;
  started = 0;
  /** on: a cue is sounding; hushed: it is bedtime voice (music steps further back). */
  onSpeaking?: (on: boolean, hushed: boolean) => void;

  constructor(private readonly fetchClip = (url: string) => fetch(url).then((r) => {
    if (!r.ok) throw new Error(`${r.status} ${url}`);
    return r.arrayBuffer();
  })) {}

  private file(name: string) {
    return this.files.get(name, () => this.fetchClip(voiceUrl(name)));
  }

  private clip(ctx: BaseAudioContext, name: string) {
    if (this.ctx !== ctx) {
      this.ctx = ctx;
      this.clips.clear();
    }
    return this.clips.get(name, () => this.file(name).then(d => decode(ctx, d)).then(trimClip));
  }

  get speaking() {
    return this.playing.size > 0;
  }

  prefetch(ids: readonly string[], ctx?: BaseAudioContext) {
    for (const id of ids) {
      const f = voiceFile(id);
      if (!f) continue;
      (ctx ? this.clip(ctx, f) : this.file(f)).catch(() => {});
    }
  }

  stop() {
    this.generation++;
    for (const { src, gain, done } of this.playing) {
      src.onended = null;
      done();
      try {
        const t = gain.context.currentTime;
        gain.gain.cancelScheduledValues(t);
        gain.gain.setValueAtTime(gain.gain.value, t);
        gain.gain.linearRampToValueAtTime(0, t + 0.03);
        src.stop(t + 0.04);
        setTimeout(() => { src.disconnect(); gain.disconnect(); }, 50);
      } catch {
        /* already stopped */
      }
    }
    this.playing.clear();
    this.onSpeaking?.(false, false);
  }

  /** Plays a cue (clip ids and pauses). `lead` delays the first word (an effect plays first). Resolves true when it finished naturally. */
  async play(ctx: BaseAudioContext, bus: AudioNode, steps: readonly Step[], lead = 0): Promise<boolean> {
    this.stop();
    const gen = this.generation;
    const ids = steps.filter((s): s is string => typeof s === 'string');
    const files = ids.map(voiceFile);
    if (!ids.length || files.some((f) => !f)) return false;
    let clips: Clip[];
    try {
      clips = await Promise.all(files.map((f) => this.clip(ctx, f!)));
    } catch {
      return false;
    }
    if (gen !== this.generation || ctx.state !== 'running') return false;
    const durations: Record<string, number> = {};
    ids.forEach((id, i) => { durations[id] = clips[i].duration; });
    const start = ctx.currentTime + 0.01;
    const timeline = plan(steps, durations, lead);
    const ends: Promise<void>[] = [];
    timeline.forEach(({ at }, i) => {
      const c = clips[i];
      const gain = ctx.createGain();
      const src = ctx.createBufferSource();
      src.buffer = c.buffer;
      src.connect(gain).connect(bus);
      let done = () => {};
      ends.push(new Promise<void>((resolve) => { done = resolve; }));
      const entry = { src, gain, done: () => done() };
      this.playing.add(entry);
      src.onended = () => {
        this.playing.delete(entry);
        src.disconnect();
        gain.disconnect();
        if (!this.playing.size) this.onSpeaking?.(false, false);
        done();
      };
      src.start(start + at, c.offset, c.duration);
      this.started++;
    });
    this.onSpeaking?.(true, ids.some((id) => isHushed(line(id))));
    await Promise.all(ends);
    return gen === this.generation;
  }
}
