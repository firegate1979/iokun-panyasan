// 台本 (v1.1): every clip the app can play. One clip = one role, one emotion.
//   show    hiragana label (internal / tests / spoken log; never rendered on child screens)
//   say     kanji-kana text sent to the engine
//   kana    optional reading + accent (AquesTalk-style kana) when the engine's guess is wrong
// scripts/generate-voices.mjs records each clip in advance; the browser never synthesises speech.
// Privacy: the child is only ever called "いおくん" (hiragana). No other personal data.
import { CHIBI, chibiIds, ROBOT, AIRSHIP, type CastId, type ChibiId } from '../characters';
import { PRIZES, DECO_NAME, type DecoId } from '../logic/gacha';
import { WORDS, type Word } from '../logic/catalog';
import type { Role } from './cast';

export type Emotion =
  | 'cheer' | 'warm' | 'ask' | 'guide' | 'found' | 'praise' | 'count' | 'suspense' | 'lullaby'
  | 'teach' | 'name' | 'hungry' | 'eat' | 'happy' | 'burst' | 'hello' | 'sleepy' | 'call';

export type Line = { id: string; show: string; say: string; kana?: string; role: Role; emotion: Emotion };

const L = (id: string, role: Role, emotion: Emotion, show: string, say = show, kana?: string): Line =>
  ({ id, role, emotion, show, say, ...(kana ? { kana } : {}) });

/** Friends that walk on the ground (can eat, hide and sleep). */
export const GROUND: readonly (ChibiId | 'robot')[] = [...chibiIds, 'robot'];
/** Every name おねえさん calls: the ground friends plus the family-photo friend. */
export type Callee = ChibiId | 'robot' | 'photo';
export const CALLEES: readonly Callee[] = [...GROUND, 'photo'];
export const calleeName = (c: Callee) => (c === 'photo' ? 'なかま' : c === 'robot' ? ROBOT.name : CHIBI[c].name);

// ------------------------------------------------------------------ friends' own voices
type Said = [show: string, say: string];
type FriendLines = { greet: [string, string, string?, string?]; hungry?: string; eat?: [Said, Said]; full?: string; hello?: Said };
const FRIEND: Partial<Record<CastId, FriendLines>> = {
  bear: { greet: ['はーい！ こむぎだよ！', 'いらっしゃいませー！', 'はーい！こむぎだよ！', 'いらっしゃいませー！'] },
  rabbit: { greet: ['みみだよ！ ぴょん ぴょん！', 'あそぼー！', 'みみだよ！ぴょん、ぴょん！'], eat: [['あーん、ぱくっ！', 'あーん、ぱくっ！'], ['あむっ！', 'あむっ！']] },
  elephant: { greet: ['ぱおーん！ ぱおだよ！', 'おはなで、こんにちは！', 'パオーン！ぱおだよ！', 'お鼻で、こんにちは！'] },
  chick: { greet: ['ぴよだよ！ ぴよ ぴよ！', 'ぴよっ！ あそぼ！', 'ぴよだよ！ピヨ、ピヨ！', 'ピヨッ！あそぼ！'], eat: [['ぱくっ！', 'ぱくっ！'], ['あむっ！', 'あむっ！']] },
  frog: { greet: ['けろだよ！ けろけろ！', 'ぴょんっ！', 'けろだよ！けろけろ！', 'ぴょんっ！'], hello: ['やっほう！', 'やっほう！'] },
  penguin: { greet: ['ぺんだよ！ よち よち！', 'ぺん、げんき！', 'ぺんだよ！よち、よち！', 'ぺん、元気！'], eat: [['あーむっ！', 'あーむっ！'], ['もぐもぐ！', 'もぐもぐ！']] },
  fox: { greet: ['こんだよ！ こん こん！', 'しっぽ、ふりふり！', 'こんだよ！コン、コン！', 'しっぽ、ふりふり！'] },
  pig: { greet: ['ぷうだよ！ ぶう ぶう！', 'くんくん、いい におい！', 'ぷうだよ！ブー、ブー！', 'くんくん、いい匂い！'] },
  mouse: { greet: ['ちゅうだよ！ ちゅう ちゅう！', 'ちいさいけど、げんき！', 'ちゅうだよ！チュー、チュー！', '小さいけど、元気！'], eat: [['あーん、ぱくっ！', 'あーん、ぱくっ！'], ['かりかり！', 'カリカリ！']] },
  lion: { greet: ['がおだよ！ がおーっ！', 'がお、つよいぞー！', 'がおだよ！ガオーッ！', 'がお、強いぞー！'], hello: ['やっほう！', 'やっほう！'] },
  robot: {
    greet: ['ごとごとだよ！ ぱんが やけたよ！', 'ぴぴっ！ ほかほか！', 'ごとごとだよ！パンが焼けたよ！', 'ピピッ！ほかほか！'],
    hungry: 'ぴぴっ、おなか ぺこぺこ！', eat: [['ぱくっ！', 'パクッ！'], ['かりかり！', 'カリカリ！']], full: 'ほかほか、まんたん！ ごちそうさま！',
  },
  airship: { greet: ['くるりごうだよー！', 'ぷかぷか、おそらの おさんぽ！', 'くるりごうだよー！', 'ぷかぷか、お空のお散歩！'] },
};

function friendLines(id: CastId): Line[] {
  const f: FriendLines = FRIEND[id] ?? { greet: [`${CHIBI[id as ChibiId].name}だよ！`, 'いっしょに あそぼう！'] };
  const [g1, g2, s1 = g1, s2 = g2] = f.greet;
  const out = [L(`${id}.greet1`, id, 'cheer', g1, s1), L(`${id}.greet2`, id, 'happy', g2, s2)];
  if (id === 'airship') return out;
  const robot = id === 'robot';
  out.push(
    L(`${id}.hungry`, id, 'hungry', f.hungry ?? 'おなか、ぺこぺこだよー。', robot ? 'ピピッ、おなか ぺこぺこ！' : 'おなか、ぺこぺこだよー。'),
    L(`${id}.eat1`, id, 'eat', ...(f.eat?.[0] ?? ['あーむっ！', 'あーむっ！', "ア'アムッ"]) as [string, string, string?]),
    L(`${id}.eat2`, id, 'eat', ...(f.eat?.[1] ?? ['もぐ もぐ！', 'もぐ、もぐ！'])),
    L(`${id}.full`, id, 'happy', f.full ?? 'おいしーい！ ごちそうさま！', robot ? 'ほかほか、満タン！ごちそうさま！' : 'おいしーい！ごちそうさま！',
      robot ? undefined : "オイシ'イイ、ゴチソオサマ'"),
    id === 'kitten' ? L('kitten.baa', id, 'burst', 'ばあーっ！', 'ばあーっ！', "バ'アアッ") :
      L(`${id}.baa`, id, 'burst', 'ばあっ！', 'ばあっ！', "バ'アッ"),
    L(`${id}.hello`, id, 'hello', ...(f.hello ?? ['やっほー！', 'やっほー！', "ヤッホ'オ"]) as [string, string, string?]),
    L(`${id}.sleep`, id, 'sleepy', 'むにゃ むにゃ…… おやすみ……', 'むにゃむにゃ……おやすみ……'),
  );
  return out;
}

// ------------------------------------------------------------------ ことば (40 words)
/** How おねえさん calls each word, and its sound / association. Hiragana show, kanji-kana say. */
const WORD_VOICE: Record<string, { call: string; callSay?: string; sound: string; soundSay?: string }> = {
  w_dog: { call: 'いぬさん', callSay: '犬さん', sound: 'わん、わん！', soundSay: 'ワン、ワン！' },
  w_cat: { call: 'ねこさん', callSay: '猫さん', sound: 'にゃーお！', soundSay: 'ニャーオ！' },
  w_elephant: { call: 'ぞうさん', callSay: 'ゾウさん', sound: 'ぱおーん！', soundSay: 'パオーン！' },
  w_rabbit: { call: 'うさぎさん', callSay: 'ウサギさん', sound: 'ぴょん、ぴょん！' },
  w_cow: { call: 'うしさん', callSay: '牛さん', sound: 'もー、もー！', soundSay: 'モー、モー！' },
  w_pig: { call: 'ぶたさん', callSay: '豚さん', sound: 'ぶひ、ぶひ！', soundSay: 'ブヒ、ブヒ！' },
  w_frog: { call: 'かえるさん', callSay: 'カエルさん', sound: 'けろ、けろ！', soundSay: 'ケロ、ケロ！' },
  w_chick: { call: 'ひよこさん', callSay: 'ヒヨコさん', sound: 'ぴよ、ぴよ！', soundSay: 'ピヨ、ピヨ！' },
  w_car: { call: 'くるま', callSay: '車', sound: 'ぶっぶー！', soundSay: 'ブッブー！' },
  w_train: { call: 'でんしゃ', callSay: '電車', sound: 'がたん、ごとん！', soundSay: 'ガタン、ゴトン！' },
  w_bus: { call: 'ばす', callSay: 'バス', sound: 'ぶろろーん！', soundSay: 'ブロローン！' },
  w_plane: { call: 'ひこうき', callSay: '飛行機', sound: 'びゅーん！', soundSay: 'ビューン！' },
  w_ship: { call: 'ふね', callSay: '船', sound: 'ぼー、ぼー！', soundSay: 'ボー、ボー！' },
  w_bike: { call: 'じてんしゃ', callSay: '自転車', sound: 'ちりん、ちりん！', soundSay: 'チリン、チリン！' },
  w_firetruck: { call: 'しょうぼうしゃ', callSay: '消防車', sound: 'うー、うー！', soundSay: 'ウー、ウー！' },
  w_heli: { call: 'へりこぷたー', callSay: 'ヘリコプター', sound: 'ぱた、ぱた、ぱた！', soundSay: 'パタ、パタ、パタ！' },
  w_apple: { call: 'りんご', callSay: 'リンゴ', sound: 'しゃく、しゃく！', soundSay: 'シャク、シャク！' },
  w_banana: { call: 'ばなな', callSay: 'バナナ', sound: 'あまーい！', soundSay: '甘ーい！' },
  w_bread: { call: 'ぱん', callSay: 'パン', sound: 'ふわ、ふわ！' },
  w_grape: { call: 'ぶどう', callSay: 'ぶどう', sound: 'つぶ、つぶ！' },
  w_strawberry: { call: 'いちご', callSay: 'イチゴ', sound: 'あまずっぱーい！', soundSay: '甘酸っぱーい！' },
  w_riceball: { call: 'おにぎり', sound: 'もぐ、もぐ！' },
  w_milk: { call: 'ぎゅうにゅう', callSay: '牛乳', sound: 'ごく、ごく！', soundSay: 'ゴク、ゴク！' },
  w_egg: { call: 'たまご', callSay: '卵', sound: 'ころ、ころ！', soundSay: 'コロ、コロ！' },
  w_red: { call: 'あか', callSay: '赤', sound: 'いちごの いろ！', soundSay: 'イチゴの色！' },
  w_blue: { call: 'あお', callSay: '青', sound: 'おそらの いろ！', soundSay: 'お空の色！' },
  w_yellow: { call: 'きいろ', callSay: '黄色', sound: 'ばななの いろ！', soundSay: 'バナナの色！' },
  w_green: { call: 'みどり', callSay: '緑', sound: 'はっぱの いろ！', soundSay: '葉っぱの色！' },
  w_white: { call: 'しろ', callSay: '白', sound: 'くもの いろ！', soundSay: '雲の色！' },
  w_black: { call: 'くろ', callSay: '黒', sound: 'よるの いろ！', soundSay: '夜の色！' },
  w_pink: { call: 'ぴんく', callSay: 'ピンク', sound: 'ももの いろ！', soundSay: '桃の色！' },
  w_orange: { call: 'おれんじ', callSay: 'オレンジ', sound: 'みかんの いろ！', soundSay: 'みかんの色！' },
  w_happy: { call: 'うれしい おかお', callSay: 'うれしいお顔', sound: 'にこ、にこ！', soundSay: 'ニコ、ニコ！' },
  w_sad: { call: 'かなしい おかお', callSay: '悲しいお顔', sound: 'えーん、えーん。', soundSay: 'えーん、えーん。' },
  w_angry: { call: 'ぷんぷん おかお', callSay: 'ぷんぷんお顔', sound: 'おこってるね。', soundSay: '怒ってるね。' },
  w_surprised: { call: 'びっくり おかお', callSay: 'びっくりお顔', sound: 'わっ！', soundSay: 'わあっ！' },
  w_sleepy: { call: 'ねむい おかお', callSay: '眠いお顔', sound: 'うと、うと……', soundSay: 'ウト、ウト……' },
  w_yummy: { call: 'おいしい おかお', callSay: 'おいしいお顔', sound: 'もぐ、もぐ！' },
  w_hurt: { call: 'いたい おかお', callSay: '痛いお顔', sound: 'いたいの、とんでけー！', soundSay: '痛いの、とんでけー！' },
  w_shy: { call: 'もじもじ おかお', callSay: 'もじもじお顔', sound: 'てれ、てれ。', soundSay: 'テレ、テレ。' },
};

export const ASK_VARIANTS = 3;

function wordLinesFor(w: Word): Line[] {
  const v = WORD_VOICE[w.id] ?? { call: w.name, sound: w.sound };
  const c = v.call;
  const cs = v.callSay ?? c;
  const ss = v.soundSay ?? v.sound;
  const id = `word.${w.id}`;
  return [
    L(`${id}.ask1`, 'onee', 'ask', `${c}、どーれかな？`, `${cs}、どーれかな？`),
    L(`${id}.ask2`, 'onee', 'ask', `${c}は、どこかな？`, `${cs}は、どこかな？`),
    L(`${id}.ask3`, 'onee', 'ask', `${c}、みつけられるかな？`, `${cs}、見つけられるかな？`),
    L(`${id}.name`, 'onee', 'name', `${c}！ ${v.sound}`, `${cs}！${ss}`),
    L(`${id}.that`, 'onee', 'teach', `あ、${c}だね。`, `あ、${cs}だね。`),
    L(`${id}.here`, 'onee', 'teach', `${c}は…… こっち！`, `${cs}は……こっち！`),
  ];
}

// ------------------------------------------------------------------ おねえさん
const N = (id: string, emotion: Emotion, show: string, say?: string, kana?: string) => L(id, 'onee', emotion, show, say, kana);

const ONEE: Line[] = [
  // ひろば
  N('welcome.hi', 'cheer', 'いらっしゃーい！', 'いらっしゃーい！'),
  N('welcome.shop', 'warm', 'ぱんやさんへ、ようこそ！', 'パン屋さんへ、ようこそ！'),
  N('welcome.who', 'ask', 'だれと、あそぶ？', '誰と、遊ぶ？'),
  N('welcome.touch', 'guide', 'すきな おともだちを、たっちしてね。', '好きなお友達を、タッチしてね。'),
  N('morning.hi', 'cheer', 'おはよう！', 'おはよう！'),
  N('morning.open', 'cheer', 'ぱんやさん、かいてーん！', 'パン屋さん、開店ー！'),
  // あそびの入口
  N('intro.word', 'cheer', 'ことばで、あそぼう！', '言葉で、遊ぼう！'),
  N('intro.feed', 'cheer', 'ぱんを どうぞ、しよう！', 'パンをどうぞ、しよう！'),
  N('intro.peek', 'cheer', 'いない いない ばあ、しよう！', 'いないいないばあ、しよう！'),
  N('book.touch', 'guide', 'すきな かーどを、たっちしてね。', '好きなカードを、タッチしてね。'),
  N('book.which', 'ask', 'どれに、しようかな？', 'どれに、しようかな？'),
  // みつけた！ (interjection before the word)
  N('found.sou', 'found', 'そう！', 'そう！'),
  N('found.waa', 'found', 'わあ！', 'わあ！'),
  N('found.atta', 'found', 'あったね！', 'あったね！'),
  N('found.sore', 'found', 'それ それ！', 'それ、それ！'),
  // ほめことば (8)
  N('praise.jouzu', 'praise', 'じょうず、じょうずー！', '上手、上手ー！'),
  N('praise.sugoi', 'praise', 'すごーい！', 'すごーい！'),
  N('praise.yatta', 'praise', 'やったね！', 'やったね！'),
  N('praise.dekita', 'praise', 'できたね！', 'できたね！'),
  N('praise.pittanko', 'praise', 'ぴったんこ！', 'ぴったんこ！'),
  N('praise.hanamaru', 'praise', 'はなまる！', '花丸！'),
  N('praise.yoku', 'praise', 'よく できました！', 'よくできました！'),
  N('praise.sasuga', 'praise', 'さすがー！', 'さすがー！'),
  // パンを どうぞ
  N('feed.ask1', 'guide', 'ぱんを ひとつ、どうぞ してね！', 'パンを一つ、どうぞしてね！'),
  N('feed.ask2', 'guide', 'ぱんを ふたつ、どうぞ してね！', 'パンを二つ、どうぞしてね！'),
  N('feed.ask3', 'guide', 'ぱんを みっつ、どうぞ してね！', 'パンを三つ、どうぞしてね！'),
  N('feed.count1', 'count', 'いーち！', 'いーち！'),
  N('feed.count2', 'count', 'にーい！', 'にーい！'),
  N('feed.count3', 'count', 'さーん！', 'さーんっ！', "サア'/ンッ'"),
  N('feed.more1', 'warm', 'もう ひとつ、どうぞ！', 'もう一つ、どうぞ！'),
  N('feed.more2', 'warm', 'つぎも、どうぞ！', '次も、どうぞ！'),
  N('feed.leftover', 'warm', 'のこりは、また こんどね。', '残りは、また今度ね。'),
  // いない いない ばあ
  N('peek.watch', 'warm', 'かくれるよー。みててね。', '隠れるよー。見ててね。'),
  N('peek.inai', 'suspense', 'いなーい、いなーい……', 'いなーい、いなーい……'),
  N('peek.found1', 'found', 'みーつけた！', 'みーつけた！'),
  N('peek.found2', 'found', 'いた いたー！', 'いた、いたー！'),
  N('peek.butterfly', 'teach', 'あれれ？ ちょうちょさん だったね。', 'あれれ？ちょうちょさんだったね。'),
  N('peek.pyoko', 'found', 'あ、おみみが ぴょこっ！', 'あ、お耳がぴょこっ！'),
  // ガチャ
  N('gacha.done', 'praise', 'できたね！ ぱんが、ぜんぶ なくなったよ。', 'できたね！パンが、全部なくなったよ。'),
  N('gacha.intro', 'cheer', 'ごほうびの、がちゃだよ！', 'ご褒美の、ガチャだよ！'),
  N('gacha.handle', 'guide', 'おおきな はんどるを、たっち！', '大きなハンドルを、タッチ！'),
  N('gacha.turn', 'warm', 'がちゃ、がちゃ、がちゃ。', 'がちゃ、がちゃ、がちゃ。'),
  N('gacha.out', 'found', 'ころん！ かぷせるが、でてきたよ。', 'ころん！カプセルが、出てきたよ。'),
  N('gacha.tap', 'guide', 'たっちで、ぱかっ！', 'タッチで、パカッ！'),
  N('gacha.open', 'cheer', 'ぱかっと、あいた！', 'ぱかっと、開いた！'),
  N('gacha.parade', 'cheer', 'みんなで、ぱれーど！', 'みんなで、パレード！'),
  // おやすみ
  N('night.sunset', 'lullaby', 'おそらが、ゆうやけ。', 'お空が、夕焼け。'),
  N('night.closing', 'lullaby', 'ぱんやさんも、おしまいの じかんだよ。', 'パン屋さんも、おしまいの時間だよ。'),
  N('night.tuck', 'lullaby', 'みんなを たっちして、ねんね させてあげよう。', 'みんなをタッチして、ねんねさせてあげよう。'),
  N('night.all', 'lullaby', 'みんな、ねんね。', 'みんな、ねんね。'),
  N('night.thanks', 'lullaby', 'きょうも、ありがとう。', '今日も、ありがとう。'),
  N('next.bath', 'warm', 'つぎは、おふろだよ。', '次は、お風呂だよ。'),
  N('next.meal', 'warm', 'つぎは、ごはんだよ。', '次は、ご飯だよ。'),
  N('next.bed', 'lullaby', 'つぎは、ねんねだよ。', '次は、ねんねだよ。'),
];

/**
 * 「いおくん」 calls: only where a name helps most (greeting, big praise, capsule, bedtime).
 * The engine text holds the い a little ("いーおくん"): said fast, "いおくん" blurs into "よく".
 */
const IOKUN: Line[] = [
  N('io.welcome', 'call', 'いおくん、いらっしゃーい！', 'いーおくん、いらっしゃーい！'),
  N('io.who', 'ask', 'いおくん、だれと あそぶ？', 'いーおくん、誰と遊ぶ？'),
  N('io.morning', 'call', 'いおくん、おはよう！', 'いーおくん、おはよう！'),
  N('io.sugoi', 'praise', 'いおくん、すごーい！', 'いーおくん、すごーい！'),
  N('io.jouzu', 'praise', 'いおくん、じょうずー！', 'いーおくん、上手ー！'),
  N('io.yatta', 'praise', 'いおくん、やったね！', 'いーおくん、やったね！'),
  N('io.hanamaru', 'praise', 'いおくん、はなまる！', 'いーおくん、花丸！'),
  N('io.kind', 'praise', 'いおくん、やさしいね！', 'いーおくん、優しいね！'),
  N('io.found', 'found', 'いおくん、みーつけたね！', 'いーおくん、みーつけたね！'),
  N('io.done', 'praise', 'いおくん、がんばったね！', 'いーおくん、頑張ったね！'),
  N('io.open', 'call', 'いおくん、あけてみて！', 'いーおくん、開けてみて！'),
  N('io.night', 'lullaby', 'いおくんも、おやすみー。', 'いーおくんも、おやすみー。'),
  N('io.bye', 'lullaby', 'いおくん、また あそぼうね。おやすみー。', 'いーおくん、また遊ぼうね。おやすみー。'),
];

/** Lines おねえさん says about each ground friend (and the photo friend). */
function calleeLines(c: Callee): Line[] {
  const n = calleeName(c);
  const say = c === 'photo' ? 'だいすきな なかま' : n;
  // calling for a hidden animal: "ぺんちゃん" (short names alone blur into other words)
  const call = c === 'photo' || c === 'robot' ? n : `${n}ちゃん`;
  const callSay = c === 'photo' || c === 'robot' ? say : `${n}ちゃん`;
  const out = [
    N(`where1.${c}`, 'ask', `${call}、どこかなー？`, `${callSay}、どこかなー？`),
    N(`where2.${c}`, 'ask', `${call}は、どーこだ？`, `${callSay}は、どーこだ？`),
    N(`goodnight.${c}`, 'lullaby', `${n}、おやすみー。 とん とん。`, `${say}、おやすみー。とん、とん。`),
  ];
  if (c === 'photo') {
    // the photo friend has no voice of its own
    out.push(
      L('photo.greet1', 'photo', 'cheer', 'だいすきな なかまだよ！', '大好きな仲間だよ！'),
      L('photo.greet2', 'photo', 'happy', 'なかまも、いっしょ！', '仲間も、一緒！'),
      L('photo.hungry', 'photo', 'hungry', 'なかまも、おなか ぺこぺこ だって。', '仲間も、お腹ぺこぺこだって。'),
      L('photo.full', 'photo', 'happy', 'おいしかったね！ ごちそうさま！', 'おいしかったね！ごちそうさま！'),
      L('photo.baa', 'photo', 'burst', 'ばあっ！', 'ばあっ！'),
      L('photo.hello', 'photo', 'found', 'なかまも、いたね！', '仲間も、いたね！'),
    );
  }
  return out;
}

const PRIZE_FRIENDS: readonly CastId[] = PRIZES.flatMap(p => p.type === 'friend' ? [p.id] : []);
const DECOS = Object.keys(DECO_NAME) as DecoId[];
const DECO_SAY: Partial<Record<DecoId, string>> = {
  croissant: 'クロワッサン', donut: 'ドーナツ', melonpan: 'メロンパン', baguette: 'バゲット', pretzel: 'プレッツェル', cupcake: 'カップケーキ',
};

const JOURNEY: Line[] = [
  N('ride.camp', 'warm', 'くるりごう、しゅっぱつ。おほしさまの きゃんぷへ！', 'くるり号、出発。お星さまのキャンプへ！'),
  N('ride.camp-arrive', 'found', 'おほしさまの したに、ついたよ。', 'お星さまの下に、着いたよ。'),
  N('night.train', 'lullaby', 'らんたんを ともして、おやすみごうで ねんねに いこう。', 'ランタンを灯して、おやすみ号でねんねに行こう。'),
  N('camp.band', 'warm', 'いっしょに、おとを ならそう。ぽん！', '一緒に、音を鳴らそう。ポン！'),
  N('yard.fire', 'warm', 'たきびが、ぱち ぱち。', '焚き火が、ぱちぱち。'),
  N('yard.lantern', 'warm', 'らんたん、ぽっと ひかったね。', 'ランタン、ぽっと光ったね。'),
  N('yard.star', 'found', 'ながれぼし、きらーん。', '流れ星、きらーん。'),
  N('feed.share', 'guide', 'ひとりに ひとつずつ、ぱんを どうぞ。', '一人にひとつずつ、パンをどうぞ。'),
  N('feed.share-done', 'praise', 'ひとつずつ、わけっこ できたね。', 'ひとつずつ、わけっこできたね。'),
  N('gacha.celebration', 'cheer', 'おいわいの ぱんを とどけよう！', 'お祝いのパンを届けよう！'),
  N('phrase.eat.ask', 'ask', 'たべてる こむぎ、どれかな？', '食べてる こむぎ、どれかな？'),
  N('phrase.eat.here', 'teach', 'たべてる こむぎ、こっちだよ。', '食べてる こむぎ、こっちだよ。'),
  N('phrase.eat.done', 'praise', 'たべてる こむぎ、みつけたね！', '食べてる こむぎ、見つけたね！'),
  N('phrase.bread.ask', 'ask', 'おおきい ぱん、どれかな？', '大きい パン、どれかな？'),
  N('phrase.bread.here', 'teach', 'おおきい ぱん、こっちだよ。', '大きい パン、こっちだよ。'),
  N('phrase.bread.done', 'praise', 'おおきい ぱん、みつけたね！', '大きい パン、見つけたね！'),
  N('phrase.apple.ask', 'ask', 'おおきい りんご、どれかな？', '大きい リンゴ、どれかな？'),
  N('phrase.apple.here', 'teach', 'おおきい りんご、こっちだよ。', '大きい リンゴ、こっちだよ。'),
  N('phrase.apple.done', 'praise', 'おおきい りんご、みつけたね！', '大きい リンゴ、見つけたね！'),
  N('phrase.car.ask', 'ask', 'あかい くるま、どれかな？', '赤い 車、どれかな？'),
  N('phrase.car.here', 'teach', 'あかい くるま、こっちだよ。', '赤い 車、こっちだよ。'),
  N('phrase.car.done', 'praise', 'あかい くるま、みつけたね！', '赤い 車、見つけたね！'),
  N('bake.knead', 'guide', 'きじを、ぷにぷにしてみよう。', '生地を、ぷにぷにしてみよう。'),
  N('bake.top', 'guide', 'かたちと、すきな ぐを えらんでね。', '形と、好きな具を選んでね。'),
  N('bake.done', 'cheer', 'ほかほか！ かごに いれて、とどけよう。', 'ほかほか！かごに入れて、届けよう。'),
  N('ride.load', 'guide', 'ぱんを、にもつだいに のせよう。', 'パンを、荷物台に載せよう。'),
  N('ride.forest', 'cheer', 'しゅっぱーつ！ もりの えきへ、いってらっしゃーい！', '出発！森の駅へ、いってらっしゃーい！'),
  N('ride.harbor', 'cheer', 'しゅっぱーつ！ うみべの みなとへ！', '出発！海辺の港へ！'),
  N('ride.plaza', 'warm', 'ぱんやさんへ、かえろう。', 'パン屋さんへ、帰ろう。'),
  N('ride.arrive', 'found', 'ついたよ！ なかまに ぱんを どうぞ。', '着いたよ！仲間にパンをどうぞ。'),
  N('ride.visit', 'found', 'ついたよ！ なかまが まっていたね。', '着いたよ！仲間が待っていたね。'),
  N('match.start', 'ask', 'おなじのは、どれかな？'),
  N('match.help', 'teach', 'おなじのは……こっち！'),
  N('match.done', 'praise', 'ぴったんこ！ おなじだね。'),
  N('wash.start', 'guide', 'ごしごし。こすって あわあわに しよう。'),
  N('wash.rinse', 'guide', 'しゃわあで、じゃあー。', 'シャワーで、じゃあー。'),
  N('wash.dry', 'guide', 'たおるで、ふきふき。', 'タオルで、拭き拭き。'),
  N('wash.tidy', 'guide', 'おもちゃを、はこへ ぽん！', 'おもちゃを、箱へポン！'),
  N('wash.done', 'praise', 'ぴっかぴか！ ありがとう。'),
  N('yard.fountain', 'found', 'おみずが、ばしゃばしゃ。'),
  N('yard.windmill', 'found', 'かざぐるまが、くるくる。'),
  N('yard.crossing', 'found', 'ふみきり、かんかん。'),
  N('yard.stump', 'found', 'きりかぶから、ばあ！'),
  N('yard.slide', 'found', 'どんぐりが、ころころ。'),
  N('yard.picnic', 'warm', 'しーとで、ぴくにっく。'),
  N('yard.lighthouse', 'found', 'とうだいが、ぴかー。'),
  N('yard.crane', 'found', 'くれーんが、がしゃん。'),
  N('yard.sandcastle', 'found', 'すなで、おしろが できたね。'),
  N('yard.shower', 'found', 'おみずが、じゃー。'),
  N('yard.wave', 'warm', 'なみが、ちゃぷちゃぷ。'),
];

const legacyFriends = new Set<string>([...chibiIds.slice(0, 10), 'robot', 'airship', 'photo']);
export function expansionVoice(l: Line) {
  if (l.role !== 'onee') return !legacyFriends.has(l.role);
  const [type, key] = l.id.split('.');
  if (type === 'word') return !WORD_VOICE[key];
  if (type === 'deco') return !DECO_SAY[key as DecoId];
  if (['where1', 'where2', 'goodnight', 'prize'].includes(type)) return !legacyFriends.has(key);
  return JOURNEY.some(row => row.id === l.id);
}

export const SCRIPT: readonly Line[] = (() => {
  const all: Line[] = [...ONEE, ...IOKUN, ...JOURNEY];
  for (const c of CALLEES) all.push(...calleeLines(c));
  for (const id of PRIZE_FRIENDS) {
    const n = id === 'robot' ? ROBOT.name : CHIBI[id as ChibiId].name;
    all.push(N(`prize.${id}`, 'cheer', `ぽん！ ${n}が、ひろばに やってきた！`, `ポン！${n}が、広場にやってきた！`));
  }
  for (const d of DECOS) all.push(N(`deco.${d}`, 'cheer', `${DECO_NAME[d]}の、かざりが ついたよ！`, `${DECO_SAY[d] ?? DECO_NAME[d]}の、飾りがついたよ！`));
  for (const w of WORDS) all.push(...wordLinesFor(w).filter(l => WORD_VOICE[w.id] || !/ask[23]$/.test(l.id)));
  for (const id of [...chibiIds, 'robot'] as CastId[]) all.push(...friendLines(id));
  return all;
})();

const byId = new Map(SCRIPT.map((l) => [l.id, l]));
export const line = (id: string): Line | undefined => byId.get(id);
export const AIRSHIP_NAME = AIRSHIP.name;
