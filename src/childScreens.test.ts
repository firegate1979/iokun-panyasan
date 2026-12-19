// Child screens: no text, no kanji, no buzzer, no negative words.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { voiceSentences } from './audio/lines';
import { EFFECTS, Sound } from './audio/sound';
import { allCastNames } from './characters';

const KANJI = /[\u4E00-\u9FFF]/;
const KATAKANA = /[\u30A1-\u30FA\u30FD-\u30FF]/;
const childFiles = ['screens/WordGame.tsx', 'screens/FeedGame.tsx', 'screens/PeekGame.tsx', 'screens/Gacha.tsx', 'ui/Tap.tsx', 'ui/Friend.tsx', 'ui/art.tsx'];

describe('child screens', () => {
  it('labels on child screens are hiragana or symbols only', () => {
    const app = readFileSync(join(__dirname, 'App.tsx'), 'utf8');
    const labels = [...app.matchAll(/(?:label|aria-label)="([^"]+)"/g)].map((m) => m[1]);
    for (const f of childFiles) {
      const src = readFileSync(join(__dirname, f), 'utf8');
      labels.push(...[...src.matchAll(/(?:label|aria-label)="([^"]+)"/g)].map((m) => m[1]));
      // JSX text nodes: child components render no words at all
      // JSX text nodes between tags (e.g. <b>text</b>); child components render no words at all
      const jsxText = [...src.matchAll(/<\/?[a-zA-Z][^<>]*>([^<>{}]*[\u3040-\u30FF\u4E00-\u9FFF][^<>{}]*)<\/?[a-zA-Z]/g)].map((m) => m[1].trim()).filter(Boolean);
      expect(jsxText, f).toEqual([]);
    }
    expect(labels.length).toBeGreaterThan(8);
    for (const l of labels) {
      expect(KANJI.test(l), l).toBe(false);
      expect(KATAKANA.test(l), l).toBe(false);
    }
    for (const n of allCastNames()) expect(KANJI.test(n) || KATAKANA.test(n), n).toBe(false);
  });

  it('nothing spoken is negative (errorless): no ちがう / ざんねん / だめ / ぶー', () => {
    const all = voiceSentences().join('\n');
    for (const bad of ['ちがう', 'ちがい', 'ざんねん', 'だめ', 'ぶぶー', 'はずれ', 'まちがい', 'ばつ']) expect(all).not.toContain(bad);
  });

  it('there is no buzzer sound effect', () => {
    for (const e of EFFECTS) expect(e).not.toMatch(/^(buzz|buzzer|beep|wrong|error|fail|ng|no)$/i);
  });

  it('keeps the iPhone playback session (silent switch) while voice or music is on', () => {
    const session = { type: 'auto' };
    vi.stubGlobal('navigator', { audioSession: session });
    const s = new Sound();
    s.configure({ volume: 0.8, voice: true, music: false });
    expect(session.type).toBe('playback');
    s.configure({ volume: 0.8, voice: false, music: false });
    expect(session.type).toBe('ambient');
    vi.unstubAllGlobals();
  });
});
