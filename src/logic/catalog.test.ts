import { describe, expect, it } from 'vitest';
import { CATEGORIES, WORDS, wordsIn } from './catalog';

const KANJI = /[\u4E00-\u9FFF]/;
const KATAKANA = /[\u30A1-\u30FA\u30FD-\u30FF]/; // allow the long vowel mark ー

describe('40-word catalog', () => {
  it('has exactly 5 categories x 8 words with fixed unique ids', () => {
    expect(WORDS).toHaveLength(40);
    for (const c of CATEGORIES) expect(wordsIn(c)).toHaveLength(8);
    expect(new Set(WORDS.map((w) => w.id)).size).toBe(40);
    expect(new Set(WORDS.map((w) => w.name)).size).toBe(40);
    for (const w of WORDS) expect(w.id).toMatch(/^w_[a-z]+$/);
  });
  it('names and sounds are hiragana only (child screens have no kanji)', () => {
    for (const w of WORDS) {
      expect(KANJI.test(w.name + w.sound), w.name).toBe(false);
      expect(KATAKANA.test(w.name + w.sound), w.name).toBe(false);
      expect(w.pic.length).toBeGreaterThan(0);
    }
  });
});
