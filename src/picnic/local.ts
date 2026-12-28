import type { CloudSave } from '../cloud/client';
import { dayKey, KINDS, type Save } from '../logic/save';
import { remainingMs } from '../logic/playTime';
import { LEVEL_RANGE, type GameKind } from '../logic/zpd';
import { forms, type Observation, type Probe, type Report, type Telemetry } from './protocol';

const queueKey = 'io-picnic-v1';
type Local = { epoch: number; skipped?: string; last?: string; cycle?: number; probes: Probe[]; device?: string; ack?: number; telemetry?: Telemetry };
const blank = (epoch: number): Local => ({ epoch, probes: [] });
function read(): Local | undefined {
  try {
    const data = JSON.parse(localStorage.getItem(queueKey) ?? 'null') as Local | null;
    if (data && Number.isSafeInteger(data.epoch) && Array.isArray(data.probes)) return data;
  } catch { /* Storage can be disabled in a browser tab. */ }
}
function write(state: Local) {
  try { localStorage.setItem(queueKey, JSON.stringify(state)); return true; }
  catch { return false; }
}
const atEpoch = (epoch: number) => {
  const value = read();
  return value?.epoch === epoch ? value : blank(epoch);
};
export const picnicForm = (epoch: number) => forms[(atEpoch(epoch).cycle ?? 0) % forms.length];
export const skipPicnic = (epoch: number, day: string) => write({ ...atEpoch(epoch), skipped: day });

export function eligiblePicnic(save: Save, now: number, limited = remainingMs(save.playTime, save.settings.timeLimit)) {
  const minute = Math.floor(now / 60_000 + 9 * 60) % 1440;
  if (minute < 360 || minute >= 1170 || save.today.asleep || limited < 300_000 || save.pendingCapsule) return false;
  const rounds = [...save.history, save.today].reduce((sum, d) =>
    sum + KINDS.reduce((total, game) => total + (d.rounds?.[game] || d.plays[game]), 0), 0);
  if (Math.max(save.stats?.rounds ?? 0, rounds) < 10) return false;
  const state = atEpoch(save.cloudEpoch);
  const today = dayKey(new Date(now));
  return state.skipped !== today && (!state.last || Date.parse(today) - Date.parse(state.last) >= 14 * 86_400_000);
}

export function finishPicnic(epoch: number, probe: Probe) {
  const state = atEpoch(epoch);
  if (state.last === probe.day || state.probes.some(p => p.sessionId === probe.sessionId)) return false;
  if (probe.items.length) state.probes = [...state.probes.slice(-23), probe];
  state.last = probe.day;
  state.cycle = (state.cycle ?? 0) + 1;
  write(state);
  return true;
}

export function observeRound(epoch: number, kind: GameKind, level: number, independent?: boolean, observation?: Observation) {
  // L0 is free exploration. A round with automatic help is not a valid trial.
  if (independent === undefined || !Number.isInteger(level) || level < 1 || level > LEVEL_RANGE[kind].max) return;
  const state = atEpoch(epoch);
  const t: Telemetry = state.telemetry ?? { seq: 0, cells: {}, errors: {} };
  const key = kind + '.' + level;
  const row = t.cells[key] ?? { n: 0, ind: 0 };
  if (row.n < 1_000_000) t.cells[key] = { n: row.n + 1, ind: row.ind + Number(independent) };
  if (observation) {
    const error = t.errors[observation.key] ?? { n: 0, opp: 0 };
    if (error.opp < 1_000_000) t.errors[observation.key] = { n: error.n + Number(observation.hit), opp: error.opp + 1 };
  }
  t.seq = Math.max(t.seq + 1, Date.now());
  if (new TextEncoder().encode(JSON.stringify(t)).length <= 4096) write({ ...state, telemetry: t });
}

let flushing = false;
export async function flushPicnic(cloud: CloudSave) {
  if (flushing || !read()) return;
  flushing = true;
  try {
    for (let i = 0; i < 24; i++) {
      let sent: Report | undefined;
      const outcome = await cloud.sendPicnicReport(device => {
        const state = read();
        if (!state) return;
        if (state.device && state.device !== device) {
          // Once acknowledged, the old credential's cumulative sample belongs to that device.
          if (state.ack !== undefined) state.telemetry = undefined;
          delete state.ack;
        }
        const probe = state.probes[0];
        const telemetry = state.telemetry?.seq !== state.ack ? state.telemetry : undefined;
        if ((!probe && !telemetry) || !write({ ...state, device })) return;
        sent = { slot: 'io', resetEpoch: state.epoch, probe, telemetry };
        return sent;
      });
      if (!outcome || !sent) break;
      const state = read();
      if (!state || state.epoch !== sent.resetEpoch) break;
      if (outcome === 'superseded') {
        write(blank(state.epoch));
        break;
      }
      if (!write({ ...state, probes: state.probes.filter(p => p.sessionId !== sent!.probe?.sessionId),
        ack: sent.telemetry?.seq ?? state.ack })) break;
    }
  } finally { flushing = false; }
}
