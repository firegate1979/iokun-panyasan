export const ZONES = ['plaza', 'forest', 'harbor', 'camp'] as const;
export type Zone = typeof ZONES[number];
export type Vehicle = 'train' | 'truck' | 'airship';
export const SHAPES = ['round', 'triangle', 'square', 'star', 'moon', 'flower'] as const;
export const TOPPINGS = ['strawberry', 'chocolate', 'cheese', 'melon', 'honey', 'berry', 'chestnut', 'celebration'] as const;
export const DOUGH_COLORS = ['gold', 'pink', 'green'] as const;
export type Bread = { shape: typeof SHAPES[number]; topping?: typeof TOPPINGS[number]; color?: typeof DOUGH_COLORS[number] };
export const plainBread: Bread = { shape: 'round' };
export const BASKET_SIZE = 4;
export const bakeOrder = (level: number, visit: number): Bread => ({
  shape: SHAPES[level >= 3 ? visit % 3 : 0],
  topping: TOPPINGS[visit % 4],
});

export type Journey =
  | { stage: 'yard' }
  | { stage: 'knead'; presses: number }
  | { stage: 'top'; bread: Bread }
  | { stage: 'oven'; bread: Bread }
  | { stage: 'baked'; bread: Bread }
  | { stage: 'load' | 'ready' | 'travel' | 'arrived'; vehicle: Vehicle; to: Zone; cargo?: Bread; signals: number };

export type JourneyAction =
  | { type: 'kitchen' | 'knead' | 'oven' | 'baked' | 'loaded' | 'depart' | 'arrived' | 'yard' | 'signal' }
  | { type: 'shape'; shape: Bread['shape'] }
  | { type: 'color'; color: NonNullable<Bread['color']> }
  | { type: 'topping'; topping: NonNullable<Bread['topping']> }
  | { type: 'board'; from: Zone; vehicle: Vehicle; cargo?: Bread };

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
        vehicle: action.vehicle, to: destination(action.from, action.vehicle), cargo: action.cargo, signals: 0 };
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
      if (action.type === 'depart') return { ...state, stage: 'travel' };
      break;
    case 'travel':
      if (action.type === 'signal') return { ...state, signals: state.signals + 1 };
      if (action.type === 'arrived') return { ...state, stage: 'arrived' };
      break;
  }
  return state;
}

export type MatchAxis = 'color' | 'shape' | 'size';
export const MATCH_NAMES = {
  color: ['あか', 'あお', 'きいろ', 'みどり'],
  shape: ['まる', 'さんかく', 'しかく'],
  size: ['ちいさい', 'おおきい', 'まんなか'],
} as const;
export function matchRound(level: number, round: number) {
  const axes: MatchAxis[][] = [['color', 'size'], ['shape', 'color'], ['color', 'shape'], ['size', 'color', 'shape']];
  const choices = axes[Math.max(0, Math.min(3, level - 1))];
  const axis = choices[round % choices.length];
  const count = axis === 'size' ? level >= 4 ? 3 : 2 : axis === 'shape' ? 3 : Math.min(4, level + 1);
  return { axis, count, target: (round + Math.floor(round / count)) % count };
}

export type WashMode = 'truck' | 'hands' | 'toys';
export type WashState = { phase: 'scrub' | 'rinse' | 'dry' | 'tidy' | 'done'; amount: number };
export const startWash = (mode: WashMode): WashState => ({ phase: mode === 'toys' ? 'tidy' : 'scrub', amount: 0 });
export function washStep(mode: WashMode, state: WashState, amount: number): WashState {
  if (state.phase === 'done' || amount <= 0) return state;
  const limits = { scrub: 8, rinse: 8, dry: 4, tidy: 3 };
  if (state.amount + amount < limits[state.phase]) return { ...state, amount: state.amount + amount };
  const phase = state.phase === 'scrub' ? 'rinse' : state.phase === 'rinse' && mode === 'hands' ? 'dry' : 'done';
  return { phase, amount: 0 };
}
