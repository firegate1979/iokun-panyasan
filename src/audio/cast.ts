// Who speaks which part. Every clip is recorded in advance on this machine with
// free local engines (AivisSpeech / VOICEVOX); the browser never synthesises speech.
// The credits shown in the parent screen and README are generated from this table.
import type { CastId } from '../characters';

export type Role = 'onee' | CastId | 'photo';
export type Engine = 'aivis' | 'voicevox';
export type Voice = { engine: Engine; speaker: string; style: string; styleId: number; credit: string };

/** おねえさん (guide): AivisSpeech 花音 (ACML 1.0). Friends: one VOICEVOX character each. */
export const CAST: Record<Exclude<Role, 'photo' | 'airship'>, Voice> = {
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
  sheep: { engine: 'voicevox', speaker: '四国めたん', style: 'ノーマル', styleId: 2, credit: 'VOICEVOX:四国めたん' },
  kitten: { engine: 'voicevox', speaker: '冥鳴ひまり', style: 'ノーマル', styleId: 14, credit: 'VOICEVOX:冥鳴ひまり' },
  squirrel: { engine: 'voicevox', speaker: 'ずんだもん', style: 'ノーマル', styleId: 3, credit: 'VOICEVOX:ずんだもん' },
  raccoon: { engine: 'voicevox', speaker: '春日部つむぎ', style: 'ノーマル', styleId: 8, credit: 'VOICEVOX:春日部つむぎ' },
  owl: { engine: 'voicevox', speaker: '剣崎雌雄', style: 'ノーマル', styleId: 21, credit: 'VOICEVOX:剣崎雌雄' },
  giraffe: { engine: 'voicevox', speaker: 'ちび式じい', style: 'ノーマル', styleId: 42, credit: 'VOICEVOX:ちび式じい' },
  hippo: { engine: 'voicevox', speaker: '猫使アル', style: 'ノーマル', styleId: 55, credit: 'VOICEVOX:猫使アル' },
  hedgehog: { engine: 'voicevox', speaker: '猫使ビィ', style: 'ノーマル', styleId: 58, credit: 'VOICEVOX:猫使ビィ' },
  deer: { engine: 'voicevox', speaker: '雨晴はう', style: 'ノーマル', styleId: 10, credit: 'VOICEVOX:雨晴はう' },
  seal: { engine: 'voicevox', speaker: 'あいえるたん', style: 'ノーマル', styleId: 68, credit: 'VOICEVOX:あいえるたん' },
  redpanda: { engine: 'voicevox', speaker: '白上虎太郎', style: 'ふつう', styleId: 12, credit: 'VOICEVOX:白上虎太郎' },
  mole: { engine: 'voicevox', speaker: '後鬼', style: 'ぬいぐるみver.', styleId: 28, credit: 'VOICEVOX:後鬼' },
  dog: { engine: 'voicevox', speaker: '青山龍星', style: 'ノーマル', styleId: 13, credit: 'VOICEVOX:青山龍星' },
  whale: { engine: 'voicevox', speaker: '雀松朱司', style: 'ノーマル', styleId: 52, credit: 'VOICEVOX:雀松朱司' },
  otter: { engine: 'voicevox', speaker: 'WhiteCUL', style: 'ノーマル', styleId: 23, credit: 'VOICEVOX:WhiteCUL' },
  bee: { engine: 'voicevox', speaker: '櫻歌ミコ', style: 'ノーマル', styleId: 43, credit: 'VOICEVOX:櫻歌ミコ' },
  sparrow: { engine: 'voicevox', speaker: '栗田まろん', style: 'ノーマル', styleId: 67, credit: 'VOICEVOX:栗田まろん' },
  bat: { engine: 'voicevox', speaker: '波音リツ', style: 'ノーマル', styleId: 9, credit: 'VOICEVOX:波音リツ' },
  wolf: { engine: 'voicevox', speaker: '夜語トバリ', style: 'ノーマル', styleId: 118, credit: 'VOICEVOX:夜語トバリ' },
  goat: { engine: 'voicevox', speaker: '†聖騎士 紅桜†', style: 'ノーマル', styleId: 51, credit: 'VOICEVOX:†聖騎士 紅桜†' },
  robot: { engine: 'voicevox', speaker: 'ナースロボ＿タイプＴ', style: '楽々', styleId: 48, credit: 'VOICEVOX:ナースロボ＿タイプＴ' },
};

/** The family-photo friend has no voice of its own: おねえさん speaks for it. */
export const voiceOf = (role: Role): Voice => CAST[role === 'photo' || role === 'airship' ? 'onee' : role];

export const ENGINE_CREDITS = [
  { name: 'AivisSpeech', url: 'https://aivis-project.com/', note: '音声合成モデル「花音」（ACML 1.0）' },
  { name: 'VOICEVOX', url: 'https://voicevox.hiroshiba.jp/', note: '各キャラクターの利用規約に従いクレジットを表記' },
] as const;

/** One line per voice, in cast order, without duplicates. */
export function voiceCredits(): string[] {
  return [...new Set(Object.values(CAST).map((v) => v.credit))];
}
