// Who speaks which part. Every clip is recorded in advance on this machine with
// free local engines (AivisSpeech / VOICEVOX); the browser never synthesises speech.
// The credits shown in the parent screen and README are generated from this table.
import type { CastId } from '../characters';

export type Role = 'onee' | CastId | 'photo';
export type Engine = 'aivis' | 'voicevox';
export type Voice = { engine: Engine; speaker: string; style: string; styleId: number; credit: string };

/** おねえさん (guide): AivisSpeech 花音 (ACML 1.0). Friends: one VOICEVOX character each. */
export const CAST: Record<Exclude<Role, 'photo'>, Voice> = {
  onee: { engine: 'aivis', speaker: '花音', style: 'ノーマル', styleId: 1325133120, credit: 'AivisSpeech 花音' },
  bear: { engine: 'voicevox', speaker: 'あんこもん', style: 'ノーマル', styleId: 113, credit: 'VOICEVOX:あんこもん' },
  rabbit: { engine: 'voicevox', speaker: '春歌ナナ', style: 'ノーマル', styleId: 54, credit: 'VOICEVOX:春歌ナナ' },
  elephant: { engine: 'voicevox', speaker: '玄野武宏', style: 'ノーマル', styleId: 11, credit: 'VOICEVOX:玄野武宏' },
  chick: { engine: 'voicevox', speaker: '九州そら', style: 'あまあま', styleId: 15, credit: 'VOICEVOX:九州そら' },
  frog: { engine: 'voicevox', speaker: '満別花丸', style: 'ボーイ', styleId: 73, credit: 'VOICEVOX:満別花丸' },
  penguin: { engine: 'voicevox', speaker: '中国うさぎ', style: 'ノーマル', styleId: 61, credit: 'VOICEVOX:中国うさぎ' },
  fox: { engine: 'voicevox', speaker: '琴詠ニア', style: 'ノーマル', styleId: 74, credit: 'VOICEVOX:琴詠ニア' },
  pig: { engine: 'voicevox', speaker: 'ブイブイ・コバコ', style: 'ノーマル', styleId: 127, credit: 'VOICEVOX:ブイブイ・コバコ' },
  mouse: { engine: 'voicevox', speaker: '小夜/SAYO', style: 'ノーマル', styleId: 46, credit: 'VOICEVOX:小夜/SAYO' },
  lion: { engine: 'voicevox', speaker: '麒ヶ島宗麟', style: 'ノーマル', styleId: 53, credit: 'VOICEVOX:麒ヶ島宗麟' },
  robot: { engine: 'voicevox', speaker: 'ナースロボ＿タイプＴ', style: '楽々', styleId: 48, credit: 'VOICEVOX:ナースロボ＿タイプＴ' },
  airship: { engine: 'voicevox', speaker: 'WhiteCUL', style: 'たのしい', styleId: 24, credit: 'VOICEVOX:WhiteCUL' },
};

/** The family-photo friend has no voice of its own: おねえさん speaks for it. */
export const voiceOf = (role: Role): Voice => CAST[role === 'photo' ? 'onee' : role];

export const ENGINE_CREDITS = [
  { name: 'AivisSpeech', url: 'https://aivis-project.com/', note: '音声合成モデル「花音」（ACML 1.0）' },
  { name: 'VOICEVOX', url: 'https://voicevox.hiroshiba.jp/', note: '各キャラクターの利用規約に従いクレジットを表記' },
] as const;

/** One line per voice, in cast order, without duplicates. */
export function voiceCredits(): string[] {
  return [...new Set(Object.values(CAST).map((v) => v.credit))];
}
