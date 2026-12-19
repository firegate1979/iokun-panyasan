// ことばタッチ「どれかな？」: errorless round logic.
import { CATEGORIES, WORDS, wordsIn, type Word } from './catalog';

export type Rng = () => number;

export type WordRound = {
  level: number;
  /** L0 has no target: every touch simply names the card. */
  target?: Word;
  cards: Word[];
};

export type WordPlay = {
  round: WordRound;
  misses: number;
  done: boolean;
  /** cards that are dimmed (only after two misses, never the target) */
  faded: string[];
  /** set once the target has been revealed after a miss */
  hinted: boolean;
  /** L0: words touched so far this round */
  touched: string[];
};

export type WordTouch =
  | { kind: 'name'; word: Word } // L0 picture book
  | { kind: 'correct'; word: Word; firstTry: boolean }
  | { kind: 'teach'; touched: Word; target: Word } // "それは X だね。Y は こっち！"
  | { kind: 'ignored' };

export const L0_TOUCHES = 4;

function pick<T>(items: readonly T[], rng: Rng): T {
  return items[Math.floor(rng() * items.length) % items.length];
}

export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Pick the least recently asked word so the 40 words rotate evenly. */
export function nextTarget(recent: readonly string[], rng: Rng, pool: readonly Word[] = WORDS): Word {
  const fresh = pool.filter((w) => !recent.includes(w.id));
  if (fresh.length) return pick(fresh, rng);
  let best = pool[0];
  let bestAt = Infinity;
  for (const w of pool) {
    const at = recent.lastIndexOf(w.id);
    if (at < bestAt) {
      bestAt = at;
      best = w;
    }
  }
  return best;
}

export function makeWordRound(level: number, recent: readonly string[], rng: Rng): WordRound {
  if (level <= 0) {
    const cat = pick(CATEGORIES, rng);
    return { level: 0, cards: shuffle(wordsIn(cat), rng).slice(0, 4) };
  }
  const target = nextTarget(recent, rng);
  const n = level === 1 ? 2 : 3;
  let distractors: Word[];
  if (level >= 3) {
    // Same category: finer discrimination (りんご / ばなな / ぶどう).
    distractors = shuffle(wordsIn(target.cat).filter((w) => w.id !== target.id), rng).slice(0, n - 1);
  } else {
    // Different categories: the easiest contrast.
    const cats = shuffle(CATEGORIES.filter((c) => c !== target.cat), rng).slice(0, n - 1);
    distractors = cats.map((c) => pick(wordsIn(c), rng));
  }
  return { level, target, cards: shuffle([target, ...distractors], rng) };
}

export const startWord = (round: WordRound): WordPlay => ({ round, misses: 0, done: false, faded: [], hinted: false, touched: [] });

export function touchWord(play: WordPlay, wordId: string): [WordPlay, WordTouch] {
  const word = play.round.cards.find((w) => w.id === wordId);
  if (!word || play.done || play.faded.includes(wordId)) return [play, { kind: 'ignored' }];
  const { target } = play.round;
  if (!target) {
    const touched = play.touched.includes(wordId) ? play.touched : [...play.touched, wordId];
    const done = touched.length >= Math.min(L0_TOUCHES, play.round.cards.length);
    return [{ ...play, touched, done }, { kind: 'name', word }];
  }
  if (word.id === target.id) return [{ ...play, done: true }, { kind: 'correct', word, firstTry: play.misses === 0 }];
  const misses = play.misses + 1;
  // After two misses everything but the target fades: the round always ends in success.
  const faded = misses >= 2 ? play.round.cards.filter((w) => w.id !== target.id).map((w) => w.id) : play.faded;
  return [{ ...play, misses, faded, hinted: true }, { kind: 'teach', touched: word, target }];
}

export const wordLines = (w: Word) => ({
  ask: `${w.name}、どれかな？`,
  name: `${w.name}！ ${w.sound}`,
  thatIs: `それは ${w.name} だね。`,
  here: `${w.name}は、こっち！`,
});
