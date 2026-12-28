// Child screens: no text, no kanji, no buzzer, no negative words.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { SCRIPT } from './audio/script';
import { EFFECTS, Sound } from './audio/sound';
import { allCastNames } from './characters';

const KANJI = /[\u4E00-\u9FFF]/;
const KATAKANA = /[\u30A1-\u30FA\u30FD-\u30FF]/;
const childFiles = ['App.tsx', 'screens/WordGame.tsx', 'screens/FeedGame.tsx', 'screens/PeekGame.tsx', 'screens/Gacha.tsx', 'screens/Journey.tsx', 'screens/OlderSteps.tsx', 'screens/Camp.tsx', 'ui/Tap.tsx', 'ui/Friend.tsx', 'ui/art.tsx'];

describe('child screens', () => {
  it('labels on child screens are hiragana or symbols only', () => {
    const app = readFileSync(join(__dirname, 'App.tsx'), 'utf8');
    const labels = [...app.matchAll(/(?:label|aria-label)="([^"]+)"/g)].map((m) => m[1]);
    for (const f of childFiles) {
      const src = readFileSync(join(__dirname, f), 'utf8');
      labels.push(...[...src.matchAll(/(?:label|aria-label)="([^"]+)"/g)].map((m) => m[1]));
      expect(src, f).not.toMatch(/<a\b|href\s*=/);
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
    const all = SCRIPT.map((l) => `${l.show}\n${l.say}`).join('\n');
    for (const bad of ['ちがう', 'ちがい', '違', 'ざんねん', '残念', 'だめ', 'ダメ', 'ぶぶー', 'はずれ', 'まちがい', '間違', 'ばつ']) expect(all).not.toContain(bad);
  });

  it('the script keeps a hiragana label for every clip (kanji / katakana only in the engine text)', () => {
    for (const l of SCRIPT) {
      expect(KANJI.test(l.show), l.show).toBe(false);
      expect(KATAKANA.test(l.show), l.show).toBe(false);
    }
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
