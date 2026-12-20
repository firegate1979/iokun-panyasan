// Cue book: which clips each moment plays, with random variants that never repeat
// the clip played last time for the same moment. Clip ids live in ./script.ts.
import type { CastId } from '../characters';
import type { Prize } from '../logic/gacha';
import { ASK_VARIANTS, line, SCRIPT, type Callee } from './script';

/** A playable step: a clip id, or a pause in seconds. */
export type Step = string | number;
export type Rng = () => number;

const lastPick = new Map<string, string>();

/** Random pick from `pool`, never the same as the previous pick for `key` (when there is a choice). */
export function pickFresh(key: string, pool: readonly string[], rng: Rng = Math.random): string {
  const prev = lastPick.get(key);
  const options = pool.length > 1 ? pool.filter((p) => p !== prev) : pool;
  const choice = options[Math.floor(rng() * options.length) % options.length];
  lastPick.set(key, choice);
  return choice;
}
export const resetPicks = () => lastPick.clear();

/** Pause (s) after いなーい、いなーい…… before the friend's ばあっ！ */
export const BAA_HOLD = 0.7;

export const PRAISE = ['praise.jouzu', 'praise.sugoi', 'praise.yatta', 'praise.dekita', 'praise.pittanko', 'praise.hanamaru', 'praise.yoku', 'praise.sasuga'] as const;
export const IO_PRAISE = ['io.sugoi', 'io.jouzu', 'io.yatta', 'io.hanamaru'] as const;
const FOUND = ['found.sou', 'found.waa', 'found.atta', 'found.sore'] as const;

/** Speaker key for a friend key ('bear', 'robot', 'photo:<url>'). */
export const calleeOf = (friend: string): Callee => (friend.startsWith('photo') ? 'photo' : friend as Callee);
/** Whose own voice answers for a friend (the photo friend borrows おねえさん's). */
const own = (friend: string) => calleeOf(friend);

export const cues = {
  welcome: (): Step[] => [pickFresh('welcome', ['io.welcome', 'welcome.hi']), 'welcome.shop', pickFresh('who', ['welcome.who', 'io.who']), 'welcome.touch'],
  morning: (): Step[] => [pickFresh('morning', ['io.morning', 'morning.hi']), 'morning.open'],
  greet: (id: CastId | 'photo'): Step[] => id === 'airship' ? [] : [pickFresh(`greet.${id}`, [`${id}.greet1`, `${id}.greet2`])],
  praise: (): string => pickFresh('praise', [...PRAISE, ...IO_PRAISE]),

  // ことば
  wordIntro: (): Step[] => ['intro.word'],
  ask: (wordId: string): string => pickFresh('ask', Array.from({ length: ASK_VARIANTS }, (_, i) => `word.${wordId}.ask${i + 1}`).filter(id => line(id) && (globalThis.navigator?.onLine !== false || id.endsWith('.ask1')))),
  /** Asking again (the child tapped the guide): always a different wording. */
  askAgain: (wordId: string): string => pickFresh('ask', Array.from({ length: ASK_VARIANTS }, (_, i) => `word.${wordId}.ask${i + 1}`).filter(id => line(id) && (globalThis.navigator?.onLine !== false || id.endsWith('.ask1')))),
  book: (): string => pickFresh('book', ['book.touch', 'book.which']),
  named: (wordId: string): Step[] => [`word.${wordId}.name`],
  correct: (wordId: string): Step[] => [pickFresh('found', [...FOUND]), `word.${wordId}.name`, cues.praise()],
  bookDone: (wordId: string): Step[] => [`word.${wordId}.name`, cues.praise()],
  teach: (touched: string, target: string): Step[] => [`word.${touched}.that`, `word.${target}.here`],

  // パンを どうぞ
  feedStart: (friend: string, need: number, first: boolean): Step[] => [...(first ? ['intro.feed'] : []), `${own(friend)}.hungry`, `feed.ask${need}`],
  bite: (friend: string, count: number, full: boolean): Step[] => {
    const who = own(friend);
    const eat: Step[] = who === 'photo' ? [] : [`${who}.eat${count % 2 ? 1 : 2}`];
    return [...eat, `feed.count${count}`, ...(full ? [] : [pickFresh('more', ['feed.more1', 'feed.more2'])])];
  },
  fed: (friend: string, leftover: boolean): Step[] =>
    [`${own(friend)}.full`, pickFresh('fed', [...PRAISE, 'io.kind', 'io.sugoi']), ...(leftover ? ['feed.leftover'] : [])],

  // いない いない ばあ
  peekIntro: (first: boolean): Step[] => (first ? ['intro.peek'] : []),
  where: (friend: string): string => pickFresh('where', [`where1.${calleeOf(friend)}`, `where2.${calleeOf(friend)}`]),
  inai: (): Step[] => ['peek.inai'],
  baa: (friend: string): Step[] => [`${own(friend)}.baa`, pickFresh('peekFound', ['peek.found1', 'peek.found2', 'io.found'])],
  other: (friend: string, target: string): Step[] => [calleeOf(friend) === 'photo' ? 'photo.hello' : `${friend}.hello`, `where1.${calleeOf(target)}`],
  butterfly: (): Step[] => ['peek.butterfly', 'peek.pyoko'],

  // ガチャ
  gachaStart: (): Step[] => [pickFresh('done', ['gacha.done', 'io.done']), 'gacha.intro', 'gacha.handle'],
  gachaTurn: (): Step[] => ['gacha.turn'],
  gachaOut: (): Step[] => ['gacha.out', pickFresh('open', ['io.open', 'gacha.tap'])],
  gachaOpen: (): Step[] => ['gacha.open'],
  prize: (p: Prize): Step[] => (p.type === 'friend' ? [`prize.${p.id}`, `${p.id}.greet1`] : p.type === 'deco' ? [`deco.${p.id}`] : ['gacha.parade', 'gacha.celebration']),

  // おやすみ
  sunset: (): Step[] => ['night.sunset'],
  closing: (): Step[] => ['night.closing'],
  napMorning: (): Step[] => ['morning.hi'],
  tuckIn: (): Step[] => ['night.tuck'],
  goodnight: (friend: string, last: boolean): Step[] => {
    const c = calleeOf(friend);
    return [`goodnight.${c}`, ...(c === 'photo' ? [] : [`${c}.sleep`]), ...(last ? ['io.night'] : [])];
  },
  allAsleep: (): Step[] => ['night.all', 'night.thanks', 'io.bye'],
  nextUp: (next: 'bath' | 'meal' | 'bed'): Step[] => [`next.${next}`],
};

/** Every clip id a cue can ask for (tests check each one exists in the script). */
export const scriptIds = (): string[] => SCRIPT.map((l) => l.id);
