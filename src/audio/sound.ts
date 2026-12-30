// One Web Audio graph for the whole app: soft xylophone / acoustic BGM,
// squishy sound effects and the pre-recorded voice. Nothing here buzzes:
// a "miss" only gets a gentle wobble.
import type { Step } from './lines';
import { EFFECT_LEAD } from './timing';
import { VoicePlayer } from './voice';

export type Effect =
  | 'puni' | 'boing' | 'pop' | 'sparkle' | 'chomp' | 'crank' | 'roll' | 'open'
  | 'soft' | 'flutter' | 'whoosh' | 'chime' | 'land' | 'peek' | 'steam' | 'rail' | 'engine' | 'horn' | 'crossing' | 'propeller' | 'crackle';
export const EFFECTS: readonly Effect[] = ['puni', 'boing', 'pop', 'sparkle', 'chomp', 'crank', 'roll', 'open', 'soft', 'flutter', 'whoosh', 'chime', 'land', 'peek', 'steam', 'rail', 'engine', 'horn', 'crossing', 'propeller', 'crackle'];
export type Music = 'morning' | 'day' | 'evening' | 'off';
export type SoundSettings = { volume: number; voice: boolean; music: boolean };

type Graph = { ctx: AudioContext; master: GainNode; music: GainNode; sfx: GainNode; voice: GainNode; noise: AudioBuffer };

function makeContext(): AudioContext | undefined {
  const C = globalThis.AudioContext ?? (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  return C ? new C({ latencyHint: 'interactive' }) : undefined;
}

// --- small instruments --------------------------------------------------------
function env(g: GainNode, t: number, peak: number, attack: number, decay: number) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}

function tone(g: Graph, out: AudioNode, type: OscillatorType, f: number, t: number, peak: number, decay: number, glideTo?: number, attack = 0.005) {
  const o = g.ctx.createOscillator();
  const a = g.ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + decay * 0.8);
  env(a, t, peak, attack, decay);
  o.connect(a).connect(out);
  o.start(t);
  o.stop(t + attack + decay + 0.05);
}

function noise(g: Graph, out: AudioNode, t: number, peak: number, decay: number, filter: BiquadFilterType, freq: number, freqTo?: number) {
  const s = g.ctx.createBufferSource();
  s.buffer = g.noise;
  const f = g.ctx.createBiquadFilter();
  f.type = filter;
  f.frequency.setValueAtTime(freq, t);
  if (freqTo) f.frequency.exponentialRampToValueAtTime(freqTo, t + decay);
  const a = g.ctx.createGain();
  env(a, t, peak, 0.004, decay);
  s.connect(f).connect(a).connect(out);
  s.start(t, Math.random() * 0.5);
  s.stop(t + decay + 0.05);
}

/** Wooden bar: fundamental + quickly fading 4th partial. */
function marimba(g: Graph, out: AudioNode, f: number, t: number, v: number) {
  tone(g, out, 'sine', f, t, v, 0.55);
  tone(g, out, 'sine', f * 3.93, t, v * 0.22, 0.07);
}
/** Soft nylon-string pluck. */
function pluck(g: Graph, out: AudioNode, f: number, t: number, v: number) {
  const o = g.ctx.createOscillator();
  const lp = g.ctx.createBiquadFilter();
  const a = g.ctx.createGain();
  o.type = 'triangle';
  o.frequency.value = f;
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(2600, t);
  lp.frequency.exponentialRampToValueAtTime(500, t + 0.35);
  env(a, t, v, 0.004, 0.9);
  o.connect(lp).connect(a).connect(out);
  o.start(t);
  o.stop(t + 1);
}
/** Music-box bell for the night. */
function bell(g: Graph, out: AudioNode, f: number, t: number, v: number) {
  tone(g, out, 'sine', f, t, v, 1.1);
  tone(g, out, 'sine', f * 2.76, t, v * 0.18, 0.3);
}

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

const scores = {
  morning: {
    tempo: 106,
    chords: [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]],
    melody: [
      [76, 79, 0, 84, 81, 0, 79, 0], [72, 76, 0, 81, 79, 0, 76, 0],
      [77, 0, 76, 74, 72, 0, 69, 0], [74, 0, 79, 77, 74, 0, 72, 0],
    ],
  },
  day: {
    tempo: 88,
    chords: [[53, 57, 60], [50, 53, 57], [46, 50, 53], [48, 52, 55]],
    melody: [
      [72, 0, 69, 0, 72, 74, 72, 0], [69, 0, 65, 0, 67, 69, 0, 0],
      [70, 0, 69, 67, 65, 0, 67, 0], [67, 69, 67, 64, 65, 0, 0, 0],
    ],
  },
  evening: {
    tempo: 62,
    chords: [[55, 59, 62], [52, 55, 59], [48, 52, 55], [50, 54, 57]],
    melody: [
      [79, 0, 0, 0, 74, 0, 71, 0], [76, 0, 0, 0, 71, 0, 67, 0],
      [72, 0, 76, 0, 74, 0, 0, 0], [69, 0, 0, 0, 66, 0, 67, 0],
    ],
  },
};

/** Opening stays bright until the first finished activity. Bedtime takes priority. */
export function bakeryMusic(evening: boolean, rounds: number): Exclude<Music, 'off'> {
  return evening ? 'evening' : rounds > 0 ? 'day' : 'morning';
}

export class Sound {
  private g?: Graph;
  private unlocked = false;
  private hidden = false;
  private settings: SoundSettings = { volume: 0.8, voice: true, music: true };
  private music: Music = 'off';
  private timer?: ReturnType<typeof setInterval>;
  private step = 0;
  private nextAt = 0;
  readonly voice = new VoicePlayer();
  /** clip ids asked for (also before the first tap unlocked audio): test & diagnostics log */
  spoken: string[] = [];

  constructor() {
    this.voice.onSpeaking = (on, hushed) => this.duck(on, hushed);
  }

  get musicMode() {
    return this.music;
  }

  get context() {
    return this.g?.ctx;
  }

  private session() {
    const nav = globalThis.navigator as Navigator & { audioSession?: { type: string } };
    try {
      // 'playback' keeps voice and music audible with the iPhone silent switch on.
      if (nav?.audioSession) nav.audioSession.type = this.settings.voice || this.settings.music ? 'playback' : 'ambient';
    } catch {
      /* optional */
    }
  }

  private build(): Graph | undefined {
    if (this.g && this.g.ctx.state !== 'closed') return this.g;
    this.session();
    const ctx = makeContext();
    if (!ctx) return undefined;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    const master = ctx.createGain();
    master.connect(comp).connect(ctx.destination);
    const music = ctx.createGain();
    const sfx = ctx.createGain();
    const voice = ctx.createGain();
    music.connect(master);
    sfx.connect(master);
    voice.connect(master);
    const nb = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.g = { ctx, master, music, sfx, voice, noise: nb };
    this.mix();
    return this.g;
  }

  private nap = false;

  setNap(quiet: boolean) {
    this.nap = quiet;
    this.duck(this.voice.speaking);
  }

  private musicLevel() {
    return this.music === 'evening' ? 0.12 : this.nap ? 0.085 : 0.16;
  }

  private mix() {
    const g = this.g;
    if (!g) return;
    const v = this.settings.volume;
    const t = g.ctx.currentTime;
    g.master.gain.setTargetAtTime(this.hidden ? 0 : v, t, 0.02);
    this.duck(this.voice.speaking);
    g.sfx.gain.setTargetAtTime(0.5, t, 0.02);
    g.voice.gain.setTargetAtTime(this.settings.voice ? 1 : 0, t, 0.02);
  }

  /** Music steps back while someone speaks; much further back for the soft bedtime voice. */
  private duck(on: boolean, hushed = false) {
    const g = this.g;
    if (!g) return;
    const level = !this.settings.music || this.music === 'off' ? 0 : on ? (hushed ? 0.025 : 0.07) : this.musicLevel();
    g.music.gain.setTargetAtTime(level, g.ctx.currentTime, on ? 0.05 : 0.5);
  }

  configure(s: SoundSettings) {
    this.settings = { ...s };
    this.session();
    this.mix();
    if (!s.voice) this.voice.stop();
  }

  /** Call from a trusted pointer/tap event (iOS requires it). */
  unlock() {
    const g = this.build();
    if (!g) return;
    this.unlocked = true;
    if (g.ctx.state !== 'running') void g.ctx.resume().catch(() => {});
    this.startMusic();
  }

  get running() {
    return !!this.g && this.g.ctx.state === 'running' && this.unlocked;
  }

  setHidden(hidden: boolean) {
    this.hidden = hidden;
    if (!this.g) return;
    this.mix();
    if (hidden) {
      this.voice.stop();
      void this.g.ctx.suspend().catch(() => {});
    } else if (this.unlocked) void this.g.ctx.resume().catch(() => {});
  }

  /**
   * Play a cue of pre-recorded clips (ids and pauses). With an effect, the effect sounds
   * first and the voice answers it a beat later. Resolves when done (or skipped).
   */
  say(steps: readonly Step[], effect?: Effect): Promise<boolean> {
    if (effect) this.effect(effect);
    this.spoken.push(...steps.filter((s): s is string => typeof s === 'string'));
    if (this.spoken.length > 60) this.spoken.splice(0, this.spoken.length - 60);
    const g = this.g;
    if (!g || !this.settings.voice || !this.running) return Promise.resolve(false);
    return this.voice.play(g.ctx, g.voice, steps, effect ? EFFECT_LEAD[effect] : 0);
  }

  hush() {
    this.voice.stop();
  }

  prefetch(ids: readonly string[]) {
    this.voice.prefetch(ids, this.g?.ctx);
  }

  /** Haptic tick where the platform offers one (Android). iOS uses the switch control in <Tap>. */
  buzz(ms = 12) {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(ms);
    } catch {
      /* ignore */
    }
  }

  effect(name: Effect, pitch = 1) {
    const g = this.g;
    if (!g || !this.running) return;
    const t = g.ctx.currentTime + 0.005;
    const o = g.sfx;
    switch (name) {
      case 'propeller':
        for (let i = 0; i < 5; i++) noise(g, o, t + i * .09, .085, .11, 'lowpass', 520, 380);
        break;
      case 'crackle':
        for (let i = 0; i < 8; i++) noise(g, o, t + i * .12 + Math.random() * .05, .08, .035, 'bandpass', 950 + i * 115);
        break;
      case 'steam':
        for (const at of [t, t + .4]) {
          tone(g, o, 'sine', 321, at, .25, .3, 305);
          tone(g, o, 'triangle', 436, at, .16, .32, 424);
          tone(g, o, 'sine', 643, at, .07, .25, 622);
        }
        break;
      case 'rail':
        for (const at of [t, t + .11, t + .39, t + .50]) tone(g, o, 'triangle', 120, at, .32, .11, 54);
        break;
      case 'engine':
        tone(g, o, 'triangle', 65, t, .2, .68, 109);
        tone(g, o, 'triangle', 43, t, .2, 1.15, 72);
        break;
      case 'horn':
        tone(g, o, 'triangle', 248, t, .2, .22, 232);
        tone(g, o, 'sine', 307, t, .32, .23, 298);
        break;
      case 'crossing':
        for (const at of [t, t + .4, t + .8]) {
          tone(g, o, 'triangle', 1107, at, .25, .19, 1012);
          tone(g, o, 'sine', 1694, at, .09, .14, 1644);
        }
        break;
      case 'puni': // squish on press
        tone(g, o, 'sine', 520 * pitch, t, 0.5, 0.16, 300 * pitch);
        tone(g, o, 'triangle', 260 * pitch, t, 0.2, 0.1, 200 * pitch);
        break;
      case 'boing': // spring jump
        tone(g, o, 'sine', 280 * pitch, t, 0.45, 0.32, 820 * pitch);
        tone(g, o, 'sine', 560 * pitch, t + 0.02, 0.12, 0.25, 1300 * pitch);
        break;
      case 'pop':
        tone(g, o, 'sine', 700 * pitch, t, 0.5, 0.09, 1100 * pitch);
        noise(g, o, t, 0.12, 0.04, 'bandpass', 2400);
        break;
      case 'sparkle':
        [0, 4, 7, 12, 16].forEach((n, i) => bell(g, o, hz(84 + n) * pitch, t + i * 0.06, 0.16));
        break;
      case 'chomp':
        noise(g, o, t, 0.35, 0.07, 'lowpass', 1800);
        tone(g, o, 'sine', 180, t, 0.4, 0.09, 110);
        noise(g, o, t + 0.12, 0.25, 0.06, 'lowpass', 1500);
        break;
      case 'crank':
        for (let i = 0; i < 7; i++) noise(g, o, t + i * 0.085, 0.3, 0.03, 'bandpass', 1900 + i * 90);
        tone(g, o, 'triangle', 150, t, 0.2, 0.6, 120);
        break;
      case 'roll':
        tone(g, o, 'sine', 240, t, 0.45, 0.12, 160);
        for (let i = 0; i < 4; i++) noise(g, o, t + 0.12 + i * 0.07, 0.12, 0.05, 'lowpass', 900);
        tone(g, o, 'sine', 330, t + 0.42, 0.3, 0.12, 220);
        break;
      case 'open':
        tone(g, o, 'sine', 600, t, 0.5, 0.08, 1400);
        noise(g, o, t, 0.18, 0.05, 'highpass', 3000);
        [0, 4, 7, 12].forEach((n, i) => marimba(g, o, hz(79 + n), t + 0.08 + i * 0.07, 0.35));
        break;
      case 'soft': // gentle "hmm?" for a miss: never a buzzer
        tone(g, o, 'sine', 440, t, 0.22, 0.22, 392);
        tone(g, o, 'sine', 392, t + 0.13, 0.18, 0.3, 349);
        break;
      case 'flutter':
        for (let i = 0; i < 6; i++) tone(g, o, 'sine', 1500 + (i % 2) * 300, t + i * 0.05, 0.08, 0.05);
        break;
      case 'whoosh':
        noise(g, o, t, 0.25, 0.45, 'bandpass', 500, 1600);
        break;
      case 'chime':
        [12, 7, 4, 0].forEach((n, i) => bell(g, o, hz(72 + n), t + i * 0.22, 0.2));
        break;
      case 'land':
        tone(g, o, 'sine', 160, t, 0.35, 0.12, 90);
        break;
      case 'peek':
        [0, 5, 9].forEach((n, i) => marimba(g, o, hz(76 + n), t + i * 0.07, 0.35));
        break;
    }
  }

  /** All playable pitches belong to F major pentatonic. */
  band(instrument: 'drum' | 'bar' | 'bell' | 'horn', degree: number) {
    const g = this.g;
    if (!g || !this.running) return;
    const note = [65, 67, 69, 72, 74][degree];
    const t = g.ctx.currentTime + .005;
    if (instrument === 'drum') {
      tone(g, g.sfx, 'sine', hz(note - 24), t, .22, .24);
      noise(g, g.sfx, t, .08, .05, 'lowpass', 400);
    } else if (instrument === 'bar') marimba(g, g.sfx, hz(note), t, .22);
    else if (instrument === 'bell') bell(g, g.sfx, hz(note + 12), t, .15);
    else tone(g, g.sfx, 'triangle', hz(note - 12), t, .13, .29, undefined, .035);
  }

  setMusic(m: Music) {
    if (this.music === m) return;
    this.music = m;
    this.step = 0;
    this.nextAt = 0;
    this.mix();
    this.startMusic();
  }

  private startMusic() {
    clearInterval(this.timer);
    this.timer = undefined;
    if (this.music === 'off' || !this.g) return;
    this.timer = setInterval(() => this.tick(), 40);
  }

  private tick() {
    const g = this.g;
    if (!g || g.ctx.state !== 'running' || this.music === 'off' || !this.settings.music) return;
    const mode = this.music;
    const score = scores[mode];
    const eighth = 60 / score.tempo / 2;
    if (this.nextAt < g.ctx.currentTime - 0.2) this.nextAt = g.ctx.currentTime + 0.05;
    while (this.nextAt < g.ctx.currentTime + 0.25) {
      const bar = Math.floor(this.step / 8) % score.chords.length;
      const beat = this.step % 8;
      const chord = score.chords[bar];
      const m = score.melody[bar][beat];
      const t = this.nextAt;
      if (mode === 'evening') {
        if (beat % 2 === 0) bell(g, g.music, hz(chord[(beat / 2) % 3] + 24), t, 0.22);
        if (m && beat % 2 === 0) bell(g, g.music, hz(m + 12), t, 0.16);
        if (beat === 0) pluck(g, g.music, hz(chord[0] - 12), t, 0.3);
      } else if (mode === 'morning') {
        if (beat === 0 || beat === 4) marimba(g, g.music, hz(chord[beat === 0 ? 0 : 2] - 12), t, .24);
        if (m) {
          marimba(g, g.music, hz(m), t, .29);
          if (beat === 0) bell(g, g.music, hz(m), t, .08);
        }
      } else {
        // guitar: bass on 1, arpeggio on the off-beats
        if (beat === 0 || beat === 4) pluck(g, g.music, hz(chord[0] - 12), t, 0.42);
        if (beat % 2 === 1) pluck(g, g.music, hz(chord[(beat >> 1) % 3]), t, 0.22);
        if (m) marimba(g, g.music, hz(m), t, 0.36);
      }
      this.step++;
      this.nextAt += eighth;
    }
  }
}

export const sound = new Sound();
