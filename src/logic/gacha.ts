// 見える カプセル: the next prize is always visible in the window. No odds, no
// rarity, no duplicates, no currency. The order is fixed.
import { castName, type CastId } from '../characters';

export type DecoId = 'croissant' | 'donut' | 'melonpan' | 'baguette' | 'pretzel' | 'cupcake';
export type Prize = { type: 'friend'; id: CastId } | { type: 'deco'; id: DecoId } | { type: 'parade' };

export const DECO_NAME: Record<DecoId, string> = {
  croissant: 'くろわっさん',
  donut: 'どーなつ',
  melonpan: 'めろんぱん',
  baguette: 'ばげっと',
  pretzel: 'ぷれっつぇる',
  cupcake: 'かっぷけーき',
};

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
];

/** What the capsule window shows (and what will come out) after `opened` capsules. */
export const prizeAt = (opened: number): Prize => PRIZES[opened] ?? { type: 'parade' };

export function prizeLine(p: Prize): string {
  if (p.type === 'friend') return `ぽん！ ${castName(p.id)}が ひろばに やってきた！`;
  if (p.type === 'deco') return `${DECO_NAME[p.id]}の かざりが ついたよ！`;
  return 'みんなで ぱれーど！';
}

export function friendsUnlocked(opened: number): CastId[] {
  return PRIZES.slice(0, opened).flatMap((p) => (p.type === 'friend' ? [p.id] : []));
}
export function decosUnlocked(opened: number): DecoId[] {
  return PRIZES.slice(0, opened).flatMap((p) => (p.type === 'deco' ? [p.id] : []));
}
