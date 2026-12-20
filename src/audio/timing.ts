// Timing between clips and effects: the "間" that makes a script sound performed
// instead of read out. Pure functions so the rules are unit-tested.
import type { Effect } from './sound';
import type { Line } from './script';

/** Silence (s) between two clips that follow each other in one cue. */
export function gapBetween(a: Line | undefined, b: Line | undefined): number {
  if (!a || !b) return 0.18;
  if (a.emotion === 'suspense' && b.emotion === 'burst') return 0.7; // いなーい、いなーい…… (溜め) ばあっ！
  if (a.emotion === 'suspense') return 0.5;
  if (b.emotion === 'lullaby' || b.emotion === 'sleepy' || a.emotion === 'lullaby' || a.emotion === 'sleepy') return 0.55;
  if (a.emotion === 'burst') return 0.3; // ばあっ！ → みーつけた！
  if (a.emotion === 'found') return 0.12; // そう！ いぬさん！ (one breath)
  if (a.emotion === 'eat' && b.emotion === 'count') return 0.12; // あーむっ！ いーち！ (掛け合い)
  if (a.emotion === 'count') return 0.35;
  if (a.emotion === 'ask') return 0.45;
  if (a.role !== b.role) return 0.25; // a new speaker takes a breath
  if (b.emotion === 'praise') return 0.25;
  return 0.18;
}

/**
 * Effect first, then the voice: seconds from the effect's start to the first word.
 * Roughly the effect's main hit plus 0.1–0.25 s, so the two answer each other instead of overlapping.
 */
export const EFFECT_LEAD: Record<Effect, number> = {
  puni: 0.2, boing: 0.3, pop: 0.2, sparkle: 0.35, chomp: 0.28, crank: 0.4, roll: 0.6, open: 0.35,
  steam: .55, rail: .35, engine: .48, horn: .22, crossing: .55, propeller: .28, crackle: .25,
  soft: 0.45, flutter: 0.4, whoosh: 0.45, chime: 1.0, land: 0.2, peek: 0.15,
};

/** Clips that make the background music step further back (bedtime voice is soft). */
export const isHushed = (l: Line | undefined) => !!l && (l.emotion === 'lullaby' || l.emotion === 'sleepy');
