// Original "animal bakery" cast. Every character is built from the same small
// recipe: the 3D plaza (src/three) and the 2D faces (src/ui/faces.tsx) read it.

export type EarKind = 'round' | 'long' | 'flap' | 'point' | 'big' | 'tuft' | 'none';

export type ChibiSpec = {
  id: ChibiId;
  name: string; // hiragana name, also the voice key
  kind: string; // hiragana species
  body: number;
  belly: number;
  ear: EarKind;
  muzzle?: boolean;
  snout?: boolean;
  beak?: boolean;
  trunk?: boolean;
  topEyes?: boolean;
  wing?: boolean;
  hat?: boolean;
  mane?: number;
  face?: number;
  tail?: 0 | 1 | 2;
  scarf?: number;
  size?: number;
  /** signature motion used when idle */
  quirk: 'tray' | 'hop2' | 'trunk' | 'flap' | 'bigjump' | 'waddle' | 'tailwag' | 'sniff' | 'scurry' | 'chest';
};

export const chibiIds = ['bear', 'rabbit', 'elephant', 'chick', 'frog', 'penguin', 'fox', 'pig', 'mouse', 'lion'] as const;
export type ChibiId = (typeof chibiIds)[number];
export type CastId = ChibiId | 'robot' | 'airship';

export const CHIBI: Record<ChibiId, ChibiSpec> = {
  bear: { id: 'bear', name: 'こむぎ', kind: 'くま', body: 0xcf9560, belly: 0xf6dfc2, ear: 'round', muzzle: true, hat: true, scarf: 0xff7f6a, quirk: 'tray' },
  rabbit: { id: 'rabbit', name: 'みみ', kind: 'うさぎ', body: 0xfffaf5, belly: 0xffe3e8, ear: 'long', scarf: 0xff8fa0, quirk: 'hop2' },
  elephant: { id: 'elephant', name: 'ぱお', kind: 'ぞう', body: 0xb9d0ec, belly: 0xdde9f7, ear: 'flap', trunk: true, scarf: 0xffd66b, size: 1.08, quirk: 'trunk' },
  chick: { id: 'chick', name: 'ぴよ', kind: 'ひよこ', body: 0xffd94d, belly: 0xfff0a8, ear: 'tuft', beak: true, wing: true, size: 0.76, quirk: 'flap' },
  frog: { id: 'frog', name: 'けろ', kind: 'かえる', body: 0x79cc6a, belly: 0xd9f2b8, ear: 'none', topEyes: true, scarf: 0xffd66b, size: 0.86, quirk: 'bigjump' },
  penguin: { id: 'penguin', name: 'ぺん', kind: 'ぺんぎん', body: 0x44557a, belly: 0xffffff, ear: 'none', beak: true, wing: true, face: 0xffffff, scarf: 0xff7f6a, size: 0.9, quirk: 'waddle' },
  fox: { id: 'fox', name: 'こん', kind: 'きつね', body: 0xf08a3c, belly: 0xfff3e2, ear: 'point', muzzle: true, tail: 2, scarf: 0x49b267, quirk: 'tailwag' },
  pig: { id: 'pig', name: 'ぷう', kind: 'ぶた', body: 0xffb9c4, belly: 0xffd9df, ear: 'point', snout: true, scarf: 0x3d8bea, size: 0.95, quirk: 'sniff' },
  mouse: { id: 'mouse', name: 'ちゅう', kind: 'ねずみ', body: 0xbfc3d6, belly: 0xeceef6, ear: 'big', muzzle: true, tail: 1, scarf: 0xf2b90f, size: 0.72, quirk: 'scurry' },
  lion: { id: 'lion', name: 'がお', kind: 'らいおん', body: 0xf4c15a, belly: 0xfff0c4, ear: 'round', muzzle: true, mane: 0xc9772f, tail: 1, size: 1.05, quirk: 'chest' },
};

export const ROBOT = { id: 'robot' as const, name: 'ごとごと', kind: 'おーぶんろぼ' };
export const AIRSHIP = { id: 'airship' as const, name: 'くるりごう', kind: 'ひこうせん' };
/** Spoken name for a family photo friend. The parent's own nickname is never voiced or synced. */
export const PHOTO_NAME = 'なかま';

export function castName(id: CastId | 'photo'): string {
  if (id === 'robot') return ROBOT.name;
  if (id === 'airship') return AIRSHIP.name;
  if (id === 'photo') return PHOTO_NAME;
  return CHIBI[id].name;
}

/** Friends who live in the plaza from the very first launch. */
export const STARTERS: readonly CastId[] = ['bear', 'rabbit', 'elephant', 'chick', 'frog', 'robot'];

export const allCastNames = (): string[] => [...chibiIds.map((id) => CHIBI[id].name), ROBOT.name, AIRSHIP.name, PHOTO_NAME];
