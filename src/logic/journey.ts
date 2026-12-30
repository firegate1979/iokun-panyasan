export const ZONES = ['plaza', 'forest', 'harbor', 'camp'] as const;
export type Zone = typeof ZONES[number];
export const ARRIVAL_GUEST = { forest: 'deer', harbor: 'seal', camp: 'wolf', plaza: 'bear' } as const;
export type Vehicle = 'train' | 'truck' | 'airship';
export const SHAPES = ['round', 'triangle', 'square', 'star', 'moon', 'flower'] as const;
export const TOPPINGS = ['strawberry', 'chocolate', 'cheese', 'melon', 'honey', 'berry', 'chestnut', 'celebration'] as const;
export const DOUGH_COLORS = ['gold', 'pink', 'green'] as const;
export type Bread = { shape: typeof SHAPES[number]; topping?: typeof TOPPINGS[number]; color?: typeof DOUGH_COLORS[number] };
export const plainBread: Bread = { shape: 'round' };
export const BASKET_SIZE = 4;
export const bakeOrder = (level: number, visit: number, toppings: readonly NonNullable<Bread['topping']>[] = TOPPINGS.slice(0, 4)): Bread => ({
  shape: SHAPES[level >= 3 ? visit % 3 : 0],
  topping: toppings[(visit + Math.floor(visit / 9)) % toppings.length],
  ...(level >= 4 ? { color: DOUGH_COLORS[(Math.floor(visit / 3) + 1) % 3] } : {}),
});
/** L2 topping, L3 + shape, L4 + dough colour (the plain dough is the golden one). Free baking below L2. */
export const orderMatched = (level: number, bread: Bread, order: Bread) => level < 2 || (bread.topping === order.topping &&
  (level < 3 || bread.shape === order.shape) && (level < 4 || (bread.color ?? 'gold') === order.color));

export type Journey =
  | { stage: 'yard' }
  | { stage: 'knead'; presses: number }
  | { stage: 'top'; bread: Bread }
  | { stage: 'oven'; bread: Bread }
  | { stage: 'baked'; bread: Bread }
  | { stage: 'load' | 'ready' | 'travel' | 'arrived'; vehicle: Vehicle; to: Zone; cargo?: Bread; signals: number; packed?: boolean; packMisses?: number };

export type JourneyAction =
  | { type: 'kitchen' | 'knead' | 'oven' | 'baked' | 'loaded' | 'depart' | 'arrived' | 'yard' | 'signal' }
  | { type: 'shape'; shape: Bread['shape'] }
  | { type: 'color'; color: NonNullable<Bread['color']> }
  | { type: 'topping'; topping: NonNullable<Bread['topping']> }
  | { type: 'board'; from: Zone; to?: Zone; vehicle: Vehicle; cargo?: Bread }
  | { type: 'pack'; misses: number };

export const destination = (from: Zone, vehicle: Vehicle): Zone => {
  const stop = ({ train: 'forest', truck: 'harbor', airship: 'camp' } as const)[vehicle];
  return from === stop ? 'plaza' : stop;
};

export function journey(state: Journey, action: JourneyAction): Journey {
  if (action.type === 'yard') return { stage: 'yard' };
  switch (state.stage) {
    case 'yard':
      if (action.type === 'kitchen') return { stage: 'knead', presses: 0 };
      if (action.type === 'board') return { stage: action.cargo ? 'load' : 'ready',
        vehicle: action.vehicle, to: action.to ?? destination(action.from, action.vehicle), cargo: action.cargo, signals: 0 };
      break;
    case 'knead':
      if (action.type === 'knead') return state.presses < 2 ? { ...state, presses: state.presses + 1 } : { stage: 'top', bread: plainBread };
      break;
    case 'top':
      if (action.type === 'shape') return { ...state, bread: { ...state.bread, shape: action.shape } };
      if (action.type === 'color') return { ...state, bread: { ...state.bread, color: action.color } };
      if (action.type === 'topping') return { ...state, bread: { ...state.bread, topping: action.topping } };
      if (action.type === 'oven') return { stage: 'oven', bread: state.bread };
      break;
    case 'oven':
      if (action.type === 'baked') return { ...state, stage: 'baked' };
      break;
    case 'load':
      if (action.type === 'loaded') return { ...state, stage: 'ready' };
      break;
    case 'ready':
      if (action.type === 'pack' && !state.packed) return { ...state, packed: true, packMisses: action.misses };
      if (action.type === 'depart') return { ...state, stage: 'travel' };
      break;
    case 'travel':
      if (action.type === 'signal') return { ...state, signals: state.signals + 1 };
      if (action.type === 'arrived') return { ...state, stage: 'arrived' };
      break;
  }
  return state;
}

export type MatchAxis = 'color' | 'shape' | 'size' | 'combo' | 'category';
export const MATCH_NAMES = {
  color: ['あか', 'あお', 'きいろ', 'みどり'],
  shape: ['まる', 'さんかく', 'しかく', 'ほし'],
  size: ['ちいさい', 'おおきい', 'まんなか'],
} as const;
/** L4 colour × shape: names of the three colours and three shapes that combine. */
export const COMBO_NAMES = { color: ['あかい', 'あおい', 'きいろい'], shape: ['まる', 'さんかく', 'しかく'] } as const;
export type ComboPiece = { shape: number; color: number };
export type MatchRound = { axis: MatchAxis; count: number; target: number; options?: ComboPiece[]; group?: { sample: string; items: string[] } };

/**
 * L1 colour 2 / size 2 · L2 shape 3 / colour 3 · L3 colour 4 / shape 4 / size 3 ·
 * L4 colour × shape and finding a different item from the same category.
 */
export function matchRound(level: number, round: number): MatchRound {
  const axes: MatchAxis[][] = [['color', 'size'], ['shape', 'color'], ['color', 'shape', 'size'], ['combo', 'color', 'combo', 'category']];
  const l = Math.max(1, Math.min(4, level));
  const choices = axes[l - 1];
  const axis = choices[round % choices.length];
  if (axis === 'category') {
    const turn = Math.floor(round / choices.length);
    const box = turn % SORT_BOXES.length;
    const item = Math.floor(turn / SORT_BOXES.length);
    const items = SORT_BOXES.map(({ items }, i) => items[(item + i + 1) % items.length]);
    const source = SORT_BOXES[box].items;
    return { axis, count: items.length, target: box, group: {
      sample: source[(item + box) % source.length], items,
    } };
  }
  if (axis === 'combo') {
    const s = round % 3, c = Math.floor(round / 3) % 3;
    const s2 = (s + 1 + (round % 2)) % 3, c2 = (c + 1 + (Math.floor(round / 2) % 2)) % 3;
    const set: ComboPiece[] = [{ shape: s, color: c }, { shape: s, color: c2 }, { shape: s2, color: c }, { shape: s2, color: c2 }];
    const turn = round % 4;
    const options = [...set.slice(turn), ...set.slice(0, turn)];
    return { axis, count: 4, target: options.indexOf(set[0]), options };
  }
  const count = axis === 'size' ? (l >= 3 ? 3 : 2) : axis === 'shape' ? (l >= 3 ? 4 : 3) : Math.min(4, l + 1);
  return { axis, count, target: (round + Math.floor(round / count)) % count };
}

export type WashMode = 'truck' | 'hands' | 'toys';
export type WashState = { phase: 'scrub' | 'rinse' | 'dry' | 'tidy' | 'done'; amount: number };
export const startWash = (mode: WashMode): WashState => ({ phase: mode === 'toys' ? 'tidy' : 'scrub', amount: 0 });
/** A completed wash action advances one phase. Tidying still counts individual toys. */
export function washStep(mode: WashMode, state: WashState, amount = 1, tidy = 3): WashState {
  if (state.phase === 'done' || amount <= 0) return state;
  if (state.phase === 'tidy' && state.amount + amount < tidy) return { ...state, amount: state.amount + amount };
  const phase = state.phase === 'scrub' ? 'rinse' : state.phase === 'rinse' && mode === 'hands' ? 'dry' : 'done';
  return { phase, amount: 0 };
}

/** おかたづけ boxes: animals, vehicles, food. Each thing is a catalog word, so its own name is spoken. */
export const SORT_BOXES = [
  { icon: '🐻', items: ['w_dog', 'w_cat', 'w_rabbit', 'w_pig', 'w_elephant'] },
  { icon: '🚗', items: ['w_bus', 'w_train', 'w_firetruck', 'w_plane', 'w_bike'] },
  { icon: '🍎', items: ['w_banana', 'w_bread', 'w_strawberry', 'w_grape', 'w_riceball'] },
] as const;
export type SortItem = { id: string; box: number };

/** L1–L2: three things into two boxes · L3: four or five into two · L4: five into three. */
export function sortRound(level: number, index: number, rng: () => number = Math.random): { boxes: number; items: SortItem[] } {
  const boxes = level >= 4 ? 3 : 2;
  const n = level >= 5 ? 6 : level === 4 ? 5 : level === 3 ? 4 + (index % 2) : 3;
  if (level >= 5 && index % 2 === 0) {
    // Two animal boxes share a kind. Two boxes share a colour. Either
    // cue alone leaves an ambiguous choice for some of the six items.
    const { items: animals } = SORT_BOXES[0];
    const { items: foods } = SORT_BOXES[2];
    const start = Math.floor(rng() * animals.length);
    const food = Math.floor(rng() * foods.length);
    return { boxes, items: [
      { id: animals[start], box: 0 },
      { id: animals[(start + 1) % animals.length], box: 1 },
      { id: foods[food], box: 2 },
      { id: animals[(start + 2) % animals.length], box: 1 },
      { id: foods[(food + 1) % foods.length], box: 2 },
      { id: animals[(start + 3) % animals.length], box: 0 },
    ] };
  }
  const pools = SORT_BOXES.slice(0, boxes).map((b, box) => b.items.map(id => ({ id, box })));
  const items = pools.map(pool => pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  const remaining = pools.flat();
  while (items.length < n) items.push(remaining.splice(Math.floor(rng() * remaining.length), 1)[0]);
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1)) % (i + 1);
    [items[i], items[j]] = [items[j], items[i]];
  }
  return { boxes, items };
}

/**
 * のりもの L3/L4: before leaving, the bread boxes whose marks (colour × shape) are drawn
 * on the cargo bed go on board. L3 two marks, L4 three, always with one box that stays.
 */
export function packRound(level: number, seed: number): { slots: ComboPiece[]; boxes: ComboPiece[] } {
  const n = level >= 4 ? 3 : 2;
  const all: ComboPiece[] = [];
  for (let shape = 0; shape < 3; shape++) for (let color = 0; color < 3; color++) all.push({ shape, color });
  const start = ((seed % 9) + 9) % 9;
  const picked = Array.from({ length: n + 1 }, (_, i) => all[(start + i * 4) % 9]);
  const slots = picked.slice(0, n);
  const turn = ((seed % (n + 1)) + n + 1) % (n + 1);
  return { slots, boxes: [...picked.slice(turn), ...picked.slice(0, turn)] };
}
export const samePiece = (a: ComboPiece, b: ComboPiece) => a.shape === b.shape && a.color === b.color;
