// Fixed 40-word catalog: 5 categories x 8 words. IDs never change once shipped
// (records and the parent view refer to them).

export type Category = 'animal' | 'vehicle' | 'food' | 'color' | 'feeling';

export type Word = {
  id: string;
  cat: Category;
  /** hiragana name: aria-label and voice key */
  name: string;
  /** short sound or association spoken after the name */
  sound: string;
  /** picture: an emoji glyph, or a colour swatch for the colour category */
  pic: string;
};

export const CATEGORIES: readonly Category[] = ['animal', 'vehicle', 'food', 'color', 'feeling'];

export const CATEGORY_LABEL: Record<Category, string> = {
  animal: 'どうぶつ',
  vehicle: 'のりもの',
  food: 'たべもの',
  color: 'いろ',
  feeling: 'きもち',
};

export const WORDS: readonly Word[] = [
  { id: 'w_dog', cat: 'animal', name: 'いぬ', sound: 'わん わん', pic: '🐶' },
  { id: 'w_cat', cat: 'animal', name: 'ねこ', sound: 'にゃーお', pic: '🐱' },
  { id: 'w_elephant', cat: 'animal', name: 'ぞう', sound: 'ぱおーん', pic: '🐘' },
  { id: 'w_rabbit', cat: 'animal', name: 'うさぎ', sound: 'ぴょん ぴょん', pic: '🐰' },
  { id: 'w_cow', cat: 'animal', name: 'うし', sound: 'もー', pic: '🐮' },
  { id: 'w_pig', cat: 'animal', name: 'ぶた', sound: 'ぶひ ぶひ', pic: '🐷' },
  { id: 'w_frog', cat: 'animal', name: 'かえる', sound: 'けろ けろ', pic: '🐸' },
  { id: 'w_chick', cat: 'animal', name: 'ひよこ', sound: 'ぴよ ぴよ', pic: '🐤' },

  { id: 'w_car', cat: 'vehicle', name: 'くるま', sound: 'ぶっぶー', pic: '🚗' },
  { id: 'w_train', cat: 'vehicle', name: 'でんしゃ', sound: 'がたん ごとん', pic: '🚃' },
  { id: 'w_bus', cat: 'vehicle', name: 'ばす', sound: 'ぶろろーん', pic: '🚌' },
  { id: 'w_plane', cat: 'vehicle', name: 'ひこうき', sound: 'びゅーん', pic: '✈️' },
  { id: 'w_ship', cat: 'vehicle', name: 'ふね', sound: 'ぼー', pic: '🚢' },
  { id: 'w_bike', cat: 'vehicle', name: 'じてんしゃ', sound: 'ちりん ちりん', pic: '🚲' },
  { id: 'w_firetruck', cat: 'vehicle', name: 'しょうぼうしゃ', sound: 'うー うー', pic: '🚒' },
  { id: 'w_heli', cat: 'vehicle', name: 'へりこぷたー', sound: 'ぱた ぱた', pic: '🚁' },

  { id: 'w_apple', cat: 'food', name: 'りんご', sound: 'しゃく しゃく', pic: '🍎' },
  { id: 'w_banana', cat: 'food', name: 'ばなな', sound: 'あまーい', pic: '🍌' },
  { id: 'w_bread', cat: 'food', name: 'ぱん', sound: 'ふわ ふわ', pic: '🍞' },
  { id: 'w_grape', cat: 'food', name: 'ぶどう', sound: 'つぶ つぶ', pic: '🍇' },
  { id: 'w_strawberry', cat: 'food', name: 'いちご', sound: 'あまずっぱい', pic: '🍓' },
  { id: 'w_riceball', cat: 'food', name: 'おにぎり', sound: 'もぐ もぐ', pic: '🍙' },
  { id: 'w_milk', cat: 'food', name: 'ぎゅうにゅう', sound: 'ごく ごく', pic: '🥛' },
  { id: 'w_egg', cat: 'food', name: 'たまご', sound: 'ころ ころ', pic: '🥚' },

  { id: 'w_red', cat: 'color', name: 'あか', sound: 'いちごの いろ', pic: '#ef4b4b' },
  { id: 'w_blue', cat: 'color', name: 'あお', sound: 'おそらの いろ', pic: '#3d8bea' },
  { id: 'w_yellow', cat: 'color', name: 'きいろ', sound: 'ばななの いろ', pic: '#f6c31c' },
  { id: 'w_green', cat: 'color', name: 'みどり', sound: 'はっぱの いろ', pic: '#43b05c' },
  { id: 'w_white', cat: 'color', name: 'しろ', sound: 'くもの いろ', pic: '#ffffff' },
  { id: 'w_black', cat: 'color', name: 'くろ', sound: 'よるの いろ', pic: '#2b2b33' },
  { id: 'w_pink', cat: 'color', name: 'ぴんく', sound: 'ももの いろ', pic: '#ff8fb8' },
  { id: 'w_orange', cat: 'color', name: 'おれんじ', sound: 'みかんの いろ', pic: '#ff9a2e' },

  { id: 'w_happy', cat: 'feeling', name: 'うれしい', sound: 'にこ にこ', pic: '😄' },
  { id: 'w_sad', cat: 'feeling', name: 'かなしい', sound: 'えーん えーん', pic: '😢' },
  { id: 'w_angry', cat: 'feeling', name: 'ぷんぷん', sound: 'おこってるね', pic: '😠' },
  { id: 'w_surprised', cat: 'feeling', name: 'びっくり', sound: 'わっ', pic: '😲' },
  { id: 'w_sleepy', cat: 'feeling', name: 'ねむい', sound: 'うと うと', pic: '😪' },
  { id: 'w_yummy', cat: 'feeling', name: 'おいしい', sound: 'もぐ もぐ', pic: '😋' },
  { id: 'w_hurt', cat: 'feeling', name: 'いたい', sound: 'いたいの とんでけ', pic: '🤕' },
  { id: 'w_shy', cat: 'feeling', name: 'もじもじ', sound: 'てれ てれ', pic: '☺️' },
];

const byId = new Map(WORDS.map((w) => [w.id, w]));
export const wordById = (id: string): Word | undefined => byId.get(id);
export const wordsIn = (cat: Category): Word[] => WORDS.filter((w) => w.cat === cat);

/** Real-world follow-up suggested to the parent for a category. */
export const HOME_IDEA: Record<Category, (w: Word) => string> = {
  animal: (w) => `絵本やおさんぽで「${w.name}、どこかな？」と指さし遊び。鳴き声（${w.sound}）をまねっこしてみましょう。`,
  vehicle: (w) => `窓の外やおもちゃで「${w.name}、どれかな？」。見つけたら「${w.sound}」と一緒に言ってみましょう。`,
  food: (w) => `おやつのとき本物の${w.name}を指さして「これ、なあに？」。食べながら「${w.sound}」。`,
  color: (w) => `おうちで${w.name}いろのものを一緒にさがしてみましょう（服・おもちゃ・食べもの）。`,
  feeling: (w) => `絵本の表情を見て「${w.name}かな？」。大人が表情をまねして見せるだけで十分です。`,
};
