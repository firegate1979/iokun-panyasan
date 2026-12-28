import { wordsIn, type Word } from '../logic/catalog';
import type { ComboPiece } from '../logic/journey';
import type { Save } from '../logic/save';
import { TWO_WORD_PHRASES } from '../logic/word';
import { effectiveLevel } from '../logic/zpd';
import { forms, type Form, type TaskId } from './protocol';

export const picnicCues = {
  invite: 'gacha.celebration', ready: 'peek.watch', hide: 'peek.inai',
  match: 'match.start', praise: 'praise.yatta', finish: 'gacha.tap', open: 'gacha.open', party: 'gacha.parade',
} as const;
const categories = ['creature', 'vehicle', 'work'] as const;
const phraseIds = ['eat', 'car', 'bread'];
type WordTask = { id: 'wordPicture' | 'wordPhrase'; kind: 'word'; options: Word[]; phrase?: typeof TWO_WORD_PHRASES[number]; voice: string; answer: number };
type NumberTask = { id: 'breadPlate' | 'breadSign'; kind: 'number'; options: number[]; count: number; voice: string; answer: number };
type MatchTask = { id: 'matchOne' | 'matchPair' | 'matchShelf'; kind: 'match'; options: ComboPiece[]; sample: ComboPiece; answer: number };
type PeekTask = { id: 'peek1' | 'peek2'; kind: 'peek'; answer: number; target: 'bear' | 'rabbit' | 'elephant'; start: number; other: number };
export type Task = WordTask | NumberTask | MatchTask | PeekTask;

const rotate = <T,>(items: T[], index: number) => [...items.slice(index), ...items.slice(0, index)];
export function picnicTasks(save: Save, form: Form): Task[] {
  const f = forms.indexOf(form);
  const level = (k: keyof Save['zpd']) => effectiveLevel(k, save.zpd[k], save.settings.level);
  const words = [...wordsIn(categories[f])];
  const times = (w: Word) => save.stats?.words[w.id] ?? 0;
  const sorted = rotate(words, f).sort((a, b) => times(a) - times(b));
  const chosen = sorted[0];
  const cards = rotate(sorted.slice(0, 4), (f + 1) % 4);
  const phrase = TWO_WORD_PHRASES.find(p => p.id === phraseIds[f])!;
  const phraseCards = rotate(phrase.cards.map(({ label, pic }, i): Word =>
    ({ id: 'phrase-' + i, name: label, pic, cat: 'state', sound: '' })), (f + 2) % 4);
  const picture: WordTask = { id: 'wordPicture', kind: 'word', options: cards,
    answer: cards.indexOf(chosen), voice: 'word.' + chosen.id + '.ask1' };
  const wordsTasks: WordTask[] = level('word') >= 4 ? [{
    id: 'wordPhrase', kind: 'word', options: phraseCards, phrase,
    answer: phraseCards.findIndex(c => c.id === 'phrase-0'), voice: 'phrase.' + phrase.id + '.ask',
  }, picture] : [picture];
  const numbers = rotate([1, 2, 3], (f + 1) % 3);
  const sign = level('feed') >= 6;
  const count = sign ? f + 1 : f === 1 ? 3 : 2;
  const matchIds = ['matchOne', 'matchPair', 'matchShelf'] as const satisfies readonly TaskId[];
  const matchId = matchIds[level('match') >= 6 ? 2 : level('match') >= 4 ? 1 : 0];
  const sample = { color: f, shape: (f + 2) % 3 };
  const pickColor = (f + 1) % 3, pickShape = (sample.shape + 1) % 3;
  const options = matchId === 'matchOne' ? rotate([
    sample, { ...sample, color: pickColor }, { ...sample, color: (f + 2) % 3 },
  ], f) : rotate([sample, { ...sample, color: pickColor }, { ...sample, shape: pickShape },
    { color: pickColor, shape: pickShape }], f + 1);
  const swaps = level('peek') >= 4;
  const start = (f + 1) % 3;
  return [...wordsTasks, {
    id: sign ? 'breadSign' : 'breadPlate', kind: 'number', options: numbers, count,
    voice: 'feed.ask' + count, answer: numbers.indexOf(count),
  }, { id: matchId, kind: 'match', options, sample, answer: options.indexOf(sample) }, {
    id: swaps ? 'peek2' : 'peek1', kind: 'peek', start, answer: swaps ? f : start,
    other: (start + 1) % 3, target: (['bear', 'rabbit', 'elephant'] as const)[f],
  }];
}
