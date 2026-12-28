/** Fixed Stage 2C task IDs and numerical observations. No stimuli or pictures are sent. */
export const forms = ['A', 'B', 'C'] as const;
export type Form = typeof forms[number];
export const anchors = {
  wordPicture: ['Gc', 27, 0.25], wordPhrase: ['Gc', 35, 0.25],
  breadPlate: ['Gq', 30, 0.33], breadSign: ['Gq', 47, 0.33],
  matchOne: ['Gv/Gf', 28, 0.33], matchPair: ['Gv/Gf', 38, 0.25], matchShelf: ['Gv/Gf', 46, 0.25],
  peek1: ['Gwm', 29, 0.33], peek2: ['Gwm', 35, 0.33],
} as const;
export type TaskId = keyof typeof anchors;
export const errors = ['extraTaps', 'twoWordPartial', 'preSwapTap', 'crossDimSlide'] as const;
export type Observation = { key: typeof errors[number]; hit: boolean };
export type Item = { id: string; domain: typeof anchors[TaskId][0]; anchorMonths: number; guess: number; ind: 0 | 1; firstMs?: number };
export type Probe = { sessionId: string; day: string; form: Form; motorMs: number | null; items: Item[] };
export type Telemetry = { seq: number; cells: Record<string, { n: number; ind: number }>; errors: Partial<Record<Observation['key'], { n: number; opp: number }>> };
export type Report = { slot: 'io'; resetEpoch: number; probe?: Probe; telemetry?: Telemetry };

export function result(form: Form, task: TaskId, correct: boolean, elapsed: number): Item {
  const [domain, anchorMonths, guess] = anchors[task];
  return { id: form + '.' + task, domain, anchorMonths, guess, ind: correct ? 1 : 0,
    ...(elapsed <= 120_000 ? { firstMs: Math.max(1, Math.round(elapsed)) } : {}) };
}

export function motorMedian(taps: readonly number[]) {
  const ordered = [...taps].sort((a, b) => a - b);
  const center = ordered.length / 2;
  const ms = Math.round(ordered.length % 2 ? ordered[Math.floor(center)] : (ordered[center - 1] + ordered[center]) / 2);
  return ms >= 150 && ms <= 5000 ? ms : null;
}

export const sharesOne = (sameA: boolean, sameB: boolean) => sameA !== sameB;
