import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { MPEGDecoder } from 'mpg123-decoder';
import { describe, expect, it } from 'vitest';
import { CHIBI, chibiIds } from '../characters';
import { WORDS } from '../logic/catalog';
import { PRIZES } from '../logic/gacha';
import { CAST, voiceCredits, voiceOf } from './cast';
import { BAA_HOLD, cues, pickFresh, resetPicks, type Step } from './lines';
import { CALLEES, GROUND, SCRIPT } from './script';
import { EFFECT_LEAD, gapBetween } from './timing';
import { plan, VoicePlayer } from './voice';
import { voiceManifest } from './voiceManifest';
import { SORT_BOXES } from '../logic/journey';
import { HARD_CATEGORIES, TWO_WORD_PHRASES } from '../logic/word';

const dir = join(__dirname, '../../public/voices');
const ids = new Set(SCRIPT.map((l) => l.id));

/** Every cue the app can build, over every word, friend and variant. */
function everyCue(): Step[][] {
  const out: Step[][] = [];
  const friends = [...GROUND, 'photo:blob:x'];
  for (let k = 0; k < 12; k++) {
    out.push(cues.welcome(), cues.morning(), [cues.praise()], cues.gachaStart(), cues.gachaOut(), [cues.book()]);
    for (const w of WORDS) out.push([cues.ask(w.id)], [cues.askAgain(w.id)], cues.correct(w.id), cues.bookDone(w.id), cues.named(w.id));
    for (const f of friends) {
      out.push(cues.feedStart(f, 1 + (k % 3), k % 2 === 0), cues.fed(f, k % 2 === 0), cues.baa(f), [cues.where(f)], cues.goodnight(f, k % 2 === 0));
      for (const n of [1, 2, 3]) out.push(cues.bite(f, n, n === 3));
      out.push(cues.other(f, friends[(k + 1) % friends.length]));
    }
    for (const id of [...chibiIds, 'robot', 'airship', 'photo'] as const) out.push(cues.greet(id));
  }
  out.push(cues.wordIntro(), cues.peekIntro(true), cues.inai(), cues.butterfly(), cues.gachaTurn(), cues.gachaOpen());
  out.push(cues.sunset(), cues.closing(), cues.napMorning(), cues.tuckIn(), cues.allAsleep(), cues.nextUp('bath'), cues.nextUp('meal'), cues.nextUp('bed'));
  for (const p of [...PRIZES, { type: 'parade' } as const]) out.push(cues.prize(p));
  for (const w of WORDS) for (const v of WORDS.slice(0, 3)) out.push(cues.teach(v.id, w.id));
  return out;
}

describe('script v1.1 (おねえさん + 12 なかま)', () => {
  it('every cue the app builds points at a scripted clip', () => {
    const missing = new Set<string>();
    for (const cue of everyCue()) for (const s of cue) if (typeof s === 'string' && !ids.has(s)) missing.add(s);
    expect([...missing]).toEqual([]);
  });

  it('ids are unique, every line has role + emotion + text, 400+ clips', () => {
    expect(ids.size).toBe(SCRIPT.length);
    expect(SCRIPT.length).toBeGreaterThan(400);
    for (const l of SCRIPT) {
      expect(l.show.length, l.id).toBeGreaterThan(0);
      expect(l.say.length, l.id).toBeGreaterThan(0);
      expect(voiceOf(l.role), l.id).toBeTruthy();
    }
  });

  it('each friend speaks with its own voice, おねえさん with hers', () => {
    const vv = Object.entries(CAST).filter(([r]) => r !== 'onee');
    expect(vv).toHaveLength(31);
    expect(new Set(vv.map(([, v]) => v.speaker)).size).toBe(31);
    for (const [, v] of vv) expect(v.engine).toBe('voicevox');
    expect(CAST.onee).toMatchObject({ engine: 'aivis', speaker: '花音' });
    for (const id of chibiIds) for (const k of ['greet1', 'hungry', 'eat1', 'full', 'baa', 'sleep']) expect(ids.has(`${id}.${k}`), `${id}.${k}`).toBe(true);
    for (const l of SCRIPT) if (l.id.startsWith('word.') || l.id.startsWith('praise.') || l.id.startsWith('io.')) expect(l.role, l.id).toBe('onee');
  });

  it('credits list every voice used, and no character whose terms exclude this app', () => {
    const credits = voiceCredits();
    expect(credits).toContain('AivisSpeech 花音');
    for (const [r, v] of Object.entries(CAST)) if (r !== 'onee') expect(credits).toContain(`VOICEVOX:${v.speaker}`);
    for (const bad of ['もち子', 'No.7', 'ユーレイちゃん', 'ぞん子', 'Voidoll']) expect(credits.join()).not.toContain(bad);
    const readme = readFileSync(join(__dirname, '../../README.md'), 'utf8');
    for (const c of credits) expect(readme, c).toContain(c);
  });

  it('calls the child "いおくん" (hiragana only) in 10–15 warm moments', () => {
    const io = SCRIPT.filter((l) => /いー?おくん/.test(l.say) || l.show.includes('いおくん'));
    expect(io.length).toBeGreaterThanOrEqual(10);
    expect(io.length).toBeLessThanOrEqual(15);
    for (const l of io) {
      expect(l.id.startsWith('io.'), l.id).toBe(true);
      expect(/^いー?おくん/.test(l.say), l.id).toBe(true);
      expect(l.show.startsWith('いおくん'), l.id).toBe(true);
    }
    expect(SCRIPT.filter((l) => l.id.startsWith('io.'))).toHaveLength(io.length);
  });

  it('praise has 8+ wordings (plus いおくん ones) and asks come in 3 wordings', () => {
    expect(SCRIPT.filter((l) => l.id.startsWith('praise.')).length).toBeGreaterThanOrEqual(8);
    for (const [i, w] of WORDS.entries()) {
      const asks = SCRIPT.filter(l => l.id.startsWith(`word.${w.id}.ask`));
      expect(new Set(asks.map(l => l.show)).size).toBe(i < 40 ? 3 : 1);
    }
  });

  it('random variants never repeat the previous one', () => {
    resetPicks();
    let prev = '';
    for (let i = 0; i < 200; i++) {
      const p = cues.praise();
      expect(p).not.toBe(prev);
      prev = p;
    }
    const seen = new Set(Array.from({ length: 200 }, () => cues.praise()));
    expect(seen.size).toBeGreaterThanOrEqual(10);
    expect(pickFresh('x', ['only'])).toBe('only');
    expect(pickFresh('x', ['only'])).toBe('only');
  });
});

describe('timing (間)', () => {
  const at = (id: string) => SCRIPT.find((l) => l.id === id)!;
  it('いなーい、いなーい…… holds 0.65–0.75 s before the friend\'s ばあっ！', () => {
    const g = gapBetween(at('peek.inai'), at('bear.baa'));
    expect(g).toBeGreaterThanOrEqual(0.65);
    expect(g).toBeLessThanOrEqual(0.75);
    expect(BAA_HOLD).toBeGreaterThanOrEqual(0.65);
    expect(BAA_HOLD).toBeLessThanOrEqual(0.75);
  });
  it('effects land first, the voice answers 0.1–0.6 s later', () => {
    for (const v of Object.values(EFFECT_LEAD)) expect(v).toBeGreaterThanOrEqual(0.1);
    for (const e of ['pop', 'boing', 'chomp', 'peek', 'sparkle'] as const) expect(EFFECT_LEAD[e]).toBeLessThanOrEqual(0.4);
  });
  it('lays a cue out with per-pair gaps and explicit pauses', () => {
    const d = { 'bear.eat1': 0.5, 'feed.count1': 0.6, 'feed.more1': 0.8 };
    const p = plan(['bear.eat1', 'feed.count1', 0.4, 'feed.more1'], d, 0.28);
    expect(p.map((x) => x.id)).toEqual(['bear.eat1', 'feed.count1', 'feed.more1']);
    expect(p[0].at).toBeCloseTo(0.28);
    expect(p[1].at).toBeCloseTo(0.28 + 0.5 + gapBetween(at('bear.eat1'), at('feed.count1')));
    expect(p[2].at).toBeCloseTo(p[1].at + 0.6 + 0.4);
    // speaker changes and bedtime breathe more than one speaker's run-on
    expect(gapBetween(at('goodnight.bear'), at('bear.sleep'))).toBeGreaterThan(gapBetween(at('found.sou'), at('word.w_dog.name')));
  });
});

describe('voice pack (pre-recorded, 44.1 kHz / 96 kbps MP3)', () => {
  it('every clip has a recording; no orphans', () => {
    const missing = SCRIPT.filter((l) => !voiceManifest[l.id]).map((l) => l.id);
    expect(missing).toEqual([]);
    expect(Object.keys(voiceManifest).filter((k) => !ids.has(k))).toEqual([]);
    const files = new Set(Object.values(voiceManifest));
    const onDisk = readdirSync(dir).filter((f) => f.endsWith('.mp3'));
    expect(onDisk.filter((f) => !files.has(f.replace('.mp3', '')))).toEqual([]);
    for (const f of files) expect(existsSync(join(dir, `${f}.mp3`)), f).toBe(true);
  });

  it('no clip is missing, empty, broken or silent; ばあっ！ is long enough to feel', async () => {
    const bad: string[] = [];
    for (const l of SCRIPT) {
      const file = join(dir, `${voiceManifest[l.id]}.mp3`);
      if (statSync(file).size < 2000) { bad.push(`${l.id}: too small`); continue; }
      const bytes = new Uint8Array(readFileSync(file));
      const decoder = new MPEGDecoder();
      await decoder.ready;
      const { channelData, samplesDecoded, sampleRate, errors } = decoder.decode(bytes);
      decoder.free();
      if (errors.length) bad.push(`${l.id}: ${errors.length} decode errors`);
      if (sampleRate !== 44100) bad.push(`${l.id}: ${sampleRate} Hz`);
      // MPEG-1 Layer III frame header of the first frame: bitrate index 7 = 96 kbps
      const sync = bytes.findIndex((b, i) => b === 0xff && (bytes[i + 1] & 0xe0) === 0xe0);
      const kbps = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320][bytes[sync + 2] >> 4];
      if (kbps !== 96) bad.push(`${l.id}: ${kbps} kbps`);
      const pcm = channelData[0];
      let sum = 0;
      let peak = 0;
      let first = -1;
      let last = -1;
      for (let i = 0; i < pcm.length; i++) {
        const a = Math.abs(pcm[i]);
        sum += pcm[i] * pcm[i];
        if (a > peak) peak = a;
        if (a > 0.008) { if (first < 0) first = i; last = i; }
      }
      const rms = Math.sqrt(sum / Math.max(1, pcm.length));
      const voiced = (last - first) / sampleRate;
      if (!(voiced > 0.25)) bad.push(`${l.id}: ${voiced}s`);
      if (!(rms > 0.02)) bad.push(`${l.id}: rms ${rms}`);
      if (!(peak > 0.15) || peak > 1.0) bad.push(`${l.id}: peak ${peak}`);
      if (l.emotion === 'burst' && l.role !== 'photo' && voiced < 0.6) bad.push(`${l.id}: ばあっ！ only ${voiced.toFixed(2)}s`);
    }
    expect(bad).toEqual([]);
  }, 240000);

  it('the browser speech synthesizer is never used', () => {
    const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? walk(join(d, e.name)) : e.name.endsWith('.ts') || e.name.endsWith('.tsx') ? [join(d, e.name)] : []);
    for (const f of walk(join(__dirname, '..')).filter((f) => !f.endsWith('.test.ts')))
      expect(readFileSync(f, 'utf8').includes('speechSynthesis'), f).toBe(false);
  });

  it('every callee has where / goodnight lines', () => {
    for (const c of CALLEES) for (const k of ['where1', 'where2', 'goodnight']) expect(ids.has(`${k}.${c}`), `${k}.${c}`).toBe(true);
    expect(Object.keys(CHIBI)).toHaveLength(30);
  });
});

describe('v2.1 harder rounds speak only with recorded おねえさん / なかま clips', () => {
  const recorded = (id: string) => ids.has(id) && !!voiceManifest[id] && existsSync(join(dir, `${voiceManifest[id]}.mp3`));
  it('every literal clip id in the child screens is scripted and has its MP3', () => {
    const files = ['App.tsx', 'screens/FeedGame.tsx', 'screens/Journey.tsx', 'screens/PeekGame.tsx', 'screens/WordGame.tsx', 'screens/Camp.tsx', 'screens/Gacha.tsx'];
    const re = /['"`]((?:feed|match|wash|bake|ride|peek|praise|io|intro|phrase|night|camp|gacha|welcome|morning|book|found|next)\.[a-z0-9-]+)['"`]/g;
    const used = new Set<string>();
    for (const f of files) for (const m of readFileSync(join(__dirname, '..', f), 'utf8').matchAll(re)) used.add(m[1]);
    expect(used.size).toBeGreaterThan(20);
    expect([...used].filter((id) => !recorded(id))).toEqual([]);
  });
  it('the built-up ids (counts, asks, friends, sorting things, look-alike words, prompts) all exist', () => {
    const built = [
      ...[1, 2, 3].flatMap((n) => [`feed.ask${n}`, `feed.count${n}`]),
      ...CALLEES.flatMap((c) => [`${c}.hungry`, `${c}.full`]),
      ...SORT_BOXES.flatMap((b) => b.items.flatMap((id) => [`word.${id}.name`, `word.${id}.that`])),
      ...WORDS.filter((w) => HARD_CATEGORIES.includes(w.cat)).flatMap((w) => [`word.${w.id}.ask1`, `word.${w.id}.name`, `word.${w.id}.that`, `word.${w.id}.here`]),
      ...TWO_WORD_PHRASES.flatMap((p) => ['ask', 'here', 'done'].map((k) => `phrase.${p.id}.${k}`)),
    ];
    expect(built.filter((id) => !recorded(id))).toEqual([]);
  });
});

describe('voice memory limits', () => {
  const ids = Object.keys(voiceManifest).slice(0, 5);
  const flush = () => new Promise(resolve => setTimeout(resolve, 0));

  it('evicts compressed audio in least-recently-used order at 4 MiB', async () => {
    let fetches = 0;
    const player = new VoicePlayer(async () => { fetches++; return new ArrayBuffer(1024 ** 2); });
    player.prefetch(ids.slice(0, 4));
    await flush();
    player.prefetch([ids[0], ids[4], ids[0]]);
    await flush();
    expect(fetches).toBe(5);
    player.prefetch([ids[1]]);
    await flush();
    expect(fetches).toBe(6);
  });

  it('evicts decoded audio at 16 MiB while retaining its compressed file', async () => {
    let fetches = 0;
    let decodes = 0;
    const player = new VoicePlayer(async () => { fetches++; return new ArrayBuffer(16); });
    const ctx = { decodeAudioData: async () => {
      decodes++;
      return { length: 1024 ** 2, numberOfChannels: 1, duration: 1, getChannelData: () => new Float32Array([0]) };
    } } as unknown as BaseAudioContext;
    player.prefetch(ids, ctx);
    await flush();
    player.prefetch([ids[4], ids[0]], ctx);
    await flush();
    expect(fetches).toBe(5);
    expect(decodes).toBe(6);
  });
});
