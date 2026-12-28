import { TWO_WORD_PHRASES } from '../logic/word';
import { LEGACY_WORDS, WORDS } from '../logic/catalog';
import { voiceManifest } from './voiceManifest';
import { SORT_BOXES } from '../logic/journey';

export const VOICE_CACHE = 'iokun-voice-packs-v2';
const samples = new Set(LEGACY_WORDS.filter((_, i) => i % 8 < 2).map(w => w.id));
const stepCues = new Set([
  'match.start', 'match.help', 'match.done', 'wash.tidy', 'wash.done', 'praise.pittanko',
  ...['large', 'small', 'long', 'short'].map(id => `word.w_${id}.ask1`),
  ...[...SORT_BOXES.flatMap(box => box.items), 'w_strawberry', 'w_chocolate', 'w_cheese', 'w_melon']
    .map(id => `word.${id}.name`),
]);
export function voicePack(clip: string) {
  if (stepCues.has(clip)) return 'core';
  if (clip.startsWith('word.w_')) {
    const id = clip.split('.')[1];
    if (samples.has(id)) return 'core';
    const word = WORDS.find(w => w.id === id);
    return word ? `words-${word.cat}` : 'core';
  }
  if (/^(ride\.camp|yard\.(fire|lantern|star)|camp\.|phrase\.)/.test(clip)) return 'camp';
  if (/^(ride\.forest|yard\.(crossing|stump|slide|picnic)|match\.)/.test(clip)) return 'forest';
  if (/^(ride\.harbor|yard\.(lighthouse|crane|sandcastle|shower|wave)|wash\.)/.test(clip)) return 'harbor';
  if (/^(io\.|intro\.|night\.|next\.|gacha\.|bake\.|ride\.|bear\.|rabbit\.|elephant\.|feed\.)/.test(clip)) return 'core';
  if (/^goodnight\.(bear|rabbit|elephant|chick|frog|robot)$/.test(clip) || clip === 'word.book') return 'core';
  const prefix = clip.split('.')[0];
  return `voices-${prefix.charCodeAt(0) % 6}`;
}

export const voicePacks: Record<string, string[]> = {};
for (const [clip, file] of Object.entries(voiceManifest)) {
  const pack = voicePack(clip);
  const entries = voicePacks[pack] ??= [];
  if (!entries.includes(file)) entries.push(file);
}

export function prefetchVoicePack(pack: string) {
  if (typeof navigator === 'undefined' || !navigator.serviceWorker) return;
  void navigator.serviceWorker.ready.then(reg => (navigator.serviceWorker.controller ?? reg.active)?.postMessage({ type: 'IO_VOICE_PACK', pack })).catch(() => {});
}

export function queueVoicePacks() {
  prefetchVoicePack('all');
}

export const coreWords = WORDS.filter(w => samples.has(w.id));
const clipFileName = (clip: string) => voiceManifest[clip] ? `${voiceManifest[clip]}.mp3` : '';

async function installedVoiceFiles() {
  const cache = await caches.open(VOICE_CACHE);
  return new Set([...voicePacks.core.map(file => `${file}.mp3`),
    ...(await cache.keys()).map(req => new URL(req.url).pathname.split('/').at(-1))]);
}

export async function offlineWordContent() {
  const saved = await installedVoiceFiles();
  const words = WORDS.filter(w => samples.has(w.id) || ['ask1', 'name', 'that', 'here'].every(phase =>
    saved.has(clipFileName(`word.${w.id}.${phase}`))));
  const phrases = new Set(TWO_WORD_PHRASES.filter(p => ['ask','here','done'].every(phase =>
    saved.has(clipFileName(`phrase.${p.id}.${phase}`)))).map(p => p.id));
  return {words, phrases};
}

export async function offlinePackStatus() {
  const saved = await installedVoiceFiles();
  const packs = Object.entries(voicePacks).filter(([id]) => id !== 'core');
  return { ready: packs.filter(([, files]) => files.every(file => saved.has(`${file}.mp3`))).length, total: packs.length };
}
