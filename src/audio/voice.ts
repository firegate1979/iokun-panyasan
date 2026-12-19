// Pre-recorded neural voice clips (never the browser text-to-speech), played through Web Audio.
import { voiceManifest } from './voiceManifest';

const base = (import.meta as ImportMeta & { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './';
export const voiceUrl = (id: string) => `${base}voices/${id}.mp3`;
export const voiceId = (sentence: string): string | undefined => voiceManifest[sentence];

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

export class VoicePlayer {
  private files = new Map<string, Promise<ArrayBuffer>>();
  private clips = new Map<string, Promise<Clip>>();
  private ctx?: BaseAudioContext;
  private playing = new Set<{ src: AudioBufferSourceNode; gain: GainNode; done: () => void }>();
  private generation = 0;
  started = 0;
  onSpeaking?: (on: boolean) => void;

  constructor(private readonly fetchClip = (url: string) => fetch(url).then((r) => {
    if (!r.ok) throw new Error(`${r.status} ${url}`);
    return r.arrayBuffer();
  })) {}

  private file(id: string) {
    let f = this.files.get(id);
    if (!f) {
      f = this.fetchClip(voiceUrl(id));
      this.files.set(id, f);
      f.catch(() => this.files.delete(id));
    }
    return f;
  }

  private clip(ctx: BaseAudioContext, id: string) {
    if (this.ctx !== ctx) {
      this.ctx = ctx;
      this.clips.clear();
    }
    let c = this.clips.get(id);
    if (!c) {
      c = this.file(id).then((d) => decode(ctx, d)).then(trimClip);
      this.clips.set(id, c);
      c.catch(() => this.clips.delete(id));
    }
    return c;
  }

  prefetch(sentences: readonly string[], ctx?: BaseAudioContext) {
    for (const s of sentences) {
      const id = voiceId(s);
      if (!id) continue;
      (ctx ? this.clip(ctx, id) : this.file(id)).catch(() => {});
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
      } catch {
        /* already stopped */
      }
    }
    this.playing.clear();
    this.onSpeaking?.(false);
  }

  /** Plays sentences back to back. Resolves true when all finished naturally. */
  async play(ctx: BaseAudioContext, bus: AudioNode, sentences: readonly string[]): Promise<boolean> {
    this.stop();
    const gen = this.generation;
    const ids = sentences.map(voiceId);
    if (!ids.length || ids.some((i) => !i)) return false;
    let clips: Clip[];
    try {
      clips = await Promise.all(ids.map((i) => this.clip(ctx, i!)));
    } catch {
      return false;
    }
    if (gen !== this.generation || ctx.state !== 'running') return false;
    let at = ctx.currentTime + 0.01;
    const ends: Promise<void>[] = [];
    for (const c of clips) {
      const gain = ctx.createGain();
      const src = ctx.createBufferSource();
      src.buffer = c.buffer;
      src.connect(gain).connect(bus);
      let done = () => {};
      ends.push(new Promise<void>((resolve) => { done = resolve; }));
      const entry = { src, gain, done: () => done() };
      this.playing.add(entry);
      {
        src.onended = () => {
          this.playing.delete(entry);
          src.disconnect();
          gain.disconnect();
          if (!this.playing.size) this.onSpeaking?.(false);
          done();
        };
      }
      src.start(at, c.offset, c.duration);
      this.started++;
      at += c.duration + 0.12;
    }
    this.onSpeaking?.(true);
    await Promise.all(ends);
    return gen === this.generation;
  }
}
