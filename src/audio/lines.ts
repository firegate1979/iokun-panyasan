// Every sentence the app can speak. scripts/generate-voices.mjs records each one
// in advance (edge-tts ja-JP-NanamiNeural); the browser never synthesises speech.
import { allCastNames, CHIBI, chibiIds, PHOTO_NAME, ROBOT } from '../characters';
import { WORDS } from '../logic/catalog';
import { feedLines } from '../logic/feed';
import { PRIZES, prizeLine } from '../logic/gacha';
import { peekLines } from '../logic/peek';
import { wordLines } from '../logic/word';

export const greet = (name: string) => (name === PHOTO_NAME ? 'だいすきな なかまだよ！' : `${name}だよ！`);
export const goodnight = (name: string) => `${name}、おやすみー。とん とん。`;

export const LINES = {
  welcome: 'ぱんやさんに ようこそ！ すきな なかまを たっちしてね。',
  morning: 'おはよう！ ぱんやさん、かいてん！',
  intro: {
    word: 'ことばで あそぼう！',
    feed: 'ぱんを どうぞ、しよう！',
    peek: 'いない いない ばあ、で あそぼう！',
  },
  bookIntro: 'すきな かーどを たっちしてね。',
  praise: ['できたね！', 'ぴったんこ！', 'じょうず じょうず！', 'やったね！'],
  sessionDone: 'できたね！ ぱんが ぜんぶ なくなったよ。',
  gachaIntro: 'ごほうびの がちゃだよ！ おおきな はんどるを たっち！',
  gachaTurn: 'がちゃ、がちゃ、がちゃ。',
  gachaOut: 'ころん！ かぷせるが でてきたよ。たっちで ぱかっ！',
  gachaOpen: 'ぱかっ！',
  sunset: 'おそらが ゆうやけ。ぱんやさんも、おしまいの じかんだよ。',
  tuckIn: 'みんなを たっちして、ねんね させてあげよう。',
  allAsleep: 'みんな ねんね。きょうも ありがとう。また あしたね。おやすみなさーい。',
  nextUp: { bath: 'つぎは、おふろだよ。', meal: 'つぎは、ごはんだよ。', bed: 'つぎは、ねんねだよ。' },
} as const;

/** Friends who can be fed, hide, or be tucked in (the airship stays in the sky). */
export const groundNames = (): string[] => [...chibiIds.map((id) => CHIBI[id].name), ROBOT.name, PHOTO_NAME];

export function voiceSentences(): string[] {
  const out: string[] = [];
  const add = (...s: string[]) => out.push(...s);
  add(LINES.welcome, LINES.morning, ...Object.values(LINES.intro), LINES.bookIntro, ...LINES.praise);
  add(LINES.sessionDone, LINES.gachaIntro, LINES.gachaTurn, LINES.gachaOut, LINES.gachaOpen);
  add(LINES.sunset, LINES.tuckIn, LINES.allAsleep, ...Object.values(LINES.nextUp));
  for (const name of allCastNames()) add(greet(name));
  for (const w of WORDS) add(...Object.values(wordLines(w)));
  for (const name of groundNames()) add(feedLines.hungry(name), peekLines.where(name), peekLines.hello(name), goodnight(name));
  add(feedLines.ask(1), feedLines.ask(2), feedLines.ask(3), feedLines.count(1), feedLines.count(2), feedLines.count(3));
  add(feedLines.more, feedLines.full, feedLines.leftover);
  add(peekLines.watch, peekLines.inai, peekLines.baa, peekLines.found, peekLines.butterfly, peekLines.pyoko);
  for (const p of PRIZES) add(prizeLine(p));
  add(prizeLine({ type: 'parade' }));
  return [...new Set(out)];
}
