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

export const chibiIds = ['bear', 'rabbit', 'elephant', 'chick', 'frog', 'penguin', 'fox', 'pig', 'mouse', 'lion', 'sheep', 'kitten', 'squirrel', 'raccoon', 'owl', 'giraffe', 'hippo', 'hedgehog', 'deer', 'seal', 'redpanda', 'mole', 'dog', 'whale', 'otter', 'bee', 'sparrow', 'bat', 'wolf', 'goat'] as const;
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
  sheep: { id: 'sheep', name: 'もこ', kind: 'ひつじ', body: 0xfff4e4, belly: 0xf6ddc2, ear: 'flap', muzzle: true, scarf: 0x81d7bc, quirk: 'waddle' },
  kitten: { id: 'kitten', name: 'にゃむ', kind: 'ねこ', body: 0xb7a4d9, belly: 0xf0e4fb, ear: 'point', muzzle: true, scarf: 0x81d7bc, quirk: 'tailwag' },
  squirrel: { id: 'squirrel', name: 'くるみ', kind: 'りす', body: 0xca7646, belly: 0xffe1af, ear: 'round', muzzle: true, scarf: 0x81d7bc, quirk: 'scurry' },
  raccoon: { id: 'raccoon', name: 'のんの', kind: 'たぬき', body: 0x9c7968, belly: 0xcfaf91, ear: 'round', muzzle: true, scarf: 0x81d7bc, quirk: 'sniff' },
  owl: { id: 'owl', name: 'ほー', kind: 'ふくろう', body: 0xbd8963, belly: 0xfff0c1, ear: 'tuft', beak: true, scarf: 0x81d7bc, quirk: 'flap' },
  giraffe: { id: 'giraffe', name: 'のっぽ', kind: 'きりん', body: 0xedaf45, belly: 0xffe094, ear: 'long', muzzle: true, scarf: 0x81d7bc, quirk: 'tray' },
  hippo: { id: 'hippo', name: 'ぽて', kind: 'かば', body: 0xad9abd, belly: 0xe1cbec, ear: 'round', snout: true, scarf: 0x81d7bc, quirk: 'bigjump' },
  hedgehog: { id: 'hedgehog', name: 'ちく', kind: 'はりねずみ', body: 0x957968, belly: 0xffe0b4, ear: 'tuft', muzzle: true, scarf: 0x81d7bc, quirk: 'scurry' },
  deer: { id: 'deer', name: 'こはく', kind: 'しか', body: 0xbb784b, belly: 0xfde2bb, ear: 'long', muzzle: true, scarf: 0x81d7bc, quirk: 'hop2' },
  seal: { id: 'seal', name: 'しずく', kind: 'あざらし', body: 0xadc6d8, belly: 0xe4f4fb, ear: 'none', wing: true, scarf: 0x81d7bc, quirk: 'waddle' },
  redpanda: { id: 'redpanda', name: 'くるくる', kind: 'れっさーぱんだ', body: 0xd68650, belly: 0xf9d5ab, ear: 'round', muzzle: true, tail: 2, scarf: 0xffc76f, quirk: 'tailwag' },
  mole: { id: 'mole', name: 'ほりり', kind: 'もぐら', body: 0x8a7483, belly: 0xe2c4b6, ear: 'round', muzzle: true, snout: true, scarf: 0x8fdbca, quirk: 'sniff' },
  dog: { id: 'dog', name: 'れすきゅー', kind: 'いぬ', body: 0xd79867, belly: 0xfff1c8, ear: 'flap', muzzle: true, tail: 2, scarf: 0xff9e97, quirk: 'tailwag' },
  whale: { id: 'whale', name: 'ざぶん', kind: 'くじら', body: 0x6097cc, belly: 0xd5f3ff, ear: 'none', wing: true, scarf: 0xb8a0ec, quirk: 'waddle' },
  otter: { id: 'otter', name: 'ちゅるり', kind: 'かわうそ', body: 0xa87552, belly: 0xf4d5a5, ear: 'round', muzzle: true, tail: 2, scarf: 0xffc76f, quirk: 'scurry' },
  bee: { id: 'bee', name: 'ぶんぶん', kind: 'はち', body: 0xf8c349, belly: 0xfff0a7, ear: 'tuft', wing: true, scarf: 0x8fdbca, quirk: 'flap' },
  sparrow: { id: 'sparrow', name: 'ちゅん', kind: 'すずめ', body: 0xac774f, belly: 0xfff0d7, ear: 'none', wing: true, beak: true, scarf: 0xff9e97, quirk: 'flap' },
  bat: { id: 'bat', name: 'きらり', kind: 'こうもり', body: 0x887db7, belly: 0xe5c6ee, ear: 'big', wing: true, scarf: 0xb8a0ec, quirk: 'flap' },
  wolf: { id: 'wolf', name: 'るな', kind: 'おおかみ', body: 0x8796bb, belly: 0xe4e9ff, ear: 'point', muzzle: true, tail: 2, scarf: 0xffc76f, quirk: 'hop2' },
  goat: { id: 'goat', name: 'めえ', kind: 'やぎ', body: 0xe5d6bf, belly: 0xfff0dc, ear: 'long', muzzle: true, tail: 2, scarf: 0x8fdbca, quirk: 'chest' },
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
