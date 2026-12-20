// 見える カプセル: the next prize is always visible in the window. No odds, no
// rarity, no duplicates, no currency. The order is fixed.
import type { CastId } from '../characters';

export type DecoId = keyof typeof DECO_NAME;
export type Prize = { type: 'friend'; id: CastId } | { type: 'deco'; id: DecoId } | { type: 'parade' };

export const DECO_NAME = {
  croissant: 'くろわっさん',
  donut: 'どーなつ',
  melonpan: 'めろんぱん',
  baguette: 'ばげっと',
  pretzel: 'ぷれっつぇる',
  cupcake: 'かっぷけーき',
  'fountain': 'ふんすい',
  'windmill': 'かざぐるま',
  'slide': 'すべりだい',
  'picnic': 'ぴくにっく',
  'lighthouse': 'とうだい',
  'sandcastle': 'すなのおしろ',
  'round-pan': 'まるぱん',
  'triangle-pan': 'さんかくぱん',
  'square-pan': 'しかくぱん',
  'strawberry': 'いちご',
  'chocolate': 'ちょこ',
  'cheese': 'ちーず',
  'melon': 'めろん',
  'train-flag': 'きしゃのはた',
  'truck-flag': 'とらっくのはた',
  'gold-wheel': 'きんのしゃりん',
  'flower-rack': 'はなのかご',
};

export const LEGACY_PRIZE_COUNT = 11;
export const PRIZES: readonly Prize[] = [
  { type: 'friend', id: 'penguin' },
  { type: 'friend', id: 'fox' },
  { type: 'deco', id: 'croissant' },
  { type: 'friend', id: 'pig' },
  { type: 'friend', id: 'mouse' },
  { type: 'deco', id: 'donut' },
  { type: 'friend', id: 'lion' },
  { type: 'deco', id: 'melonpan' },
  { type: 'deco', id: 'baguette' },
  { type: 'deco', id: 'pretzel' },
  { type: 'deco', id: 'cupcake' },
  { type: 'friend', id: 'sheep' },
  { type: 'deco', id: 'fountain' },
  { type: 'deco', id: 'round-pan' },
  { type: 'friend', id: 'kitten' },
  { type: 'deco', id: 'train-flag' },
  { type: 'deco', id: 'slide' },
  { type: 'friend', id: 'squirrel' },
  { type: 'deco', id: 'strawberry' },
  { type: 'deco', id: 'windmill' },
  { type: 'friend', id: 'raccoon' },
  { type: 'deco', id: 'triangle-pan' },
  { type: 'deco', id: 'chocolate' },
  { type: 'friend', id: 'owl' },
  { type: 'deco', id: 'picnic' },
  { type: 'deco', id: 'truck-flag' },
  { type: 'friend', id: 'giraffe' },
  { type: 'deco', id: 'cheese' },
  { type: 'deco', id: 'lighthouse' },
  { type: 'friend', id: 'hippo' },
  { type: 'deco', id: 'square-pan' },
  { type: 'deco', id: 'gold-wheel' },
  { type: 'deco', id: 'sandcastle' },
  { type: 'friend', id: 'hedgehog' },
  { type: 'deco', id: 'melon' },
  { type: 'deco', id: 'flower-rack' },
];

/** What the capsule window shows (and what will come out) after `opened` capsules. */
export const prizeAt = (opened: number): Prize => PRIZES[opened] ?? { type: 'parade' };


export function friendsUnlocked(opened: number): CastId[] {
  return PRIZES.slice(0, opened).flatMap((p) => (p.type === 'friend' ? [p.id] : []));
}
export function decosUnlocked(opened: number): DecoId[] {
  return PRIZES.slice(0, opened).flatMap((p) => (p.type === 'deco' ? [p.id] : []));
}
