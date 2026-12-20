// Append-only catalog. The first 40 positions and IDs never change once shipped
// (records and the parent view refer to them).

export type Category = 'animal' | 'vehicle' | 'food' | 'color' | 'feeling' | 'work' | 'produce' | 'life' | 'creature' | 'nature' | 'action' | 'state';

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

export const CATEGORIES: readonly Category[] = ['animal', 'vehicle', 'food', 'color', 'feeling', 'work', 'produce', 'life', 'creature', 'nature', 'action', 'state'];

export const CATEGORY_LABEL: Record<Category, string> = {
  animal: 'どうぶつ',
  vehicle: 'のりもの',
  food: 'たべもの',
  color: 'いろ',
  feeling: 'きもち・ようす',
  work: 'はたらくくるま',
  produce: 'くだもの・やさい',
  creature: 'きょうりゅう・いきもの',
  nature: 'しぜん・かたち',
  action: 'うごき',
  state: 'おおきさ・ようす',
  life: 'からだ・せいかつ',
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
  { id: 'w_dino', cat: 'animal', name: 'きょうりゅう', sound: 'がおー', pic: '🦕' },
  { id: 'w_whale', cat: 'animal', name: 'くじら', sound: 'ぷしゅー', pic: '🐋' },
  { id: 'w_truck', cat: 'vehicle', name: 'とらっく', sound: 'ぶろろん', pic: '🚚' },
  { id: 'w_steam', cat: 'vehicle', name: 'きしゃ', sound: 'ぽっぽー', pic: '🚂' },
  { id: 'w_cheese', cat: 'food', name: 'ちーず', sound: 'とろーり', pic: '🧀' },
  { id: 'w_chocolate', cat: 'food', name: 'ちょこれーと', sound: 'とろーり', pic: '🍫' },
  { id: 'w_purple', cat: 'color', name: 'むらさき', sound: 'ぶどうのいろ', pic: '#a978d6' },
  { id: 'w_brown', cat: 'color', name: 'ちゃいろ', sound: 'ぱんのいろ', pic: '#a46340' },
  { id: 'w_large', cat: 'feeling', name: 'おおきい', sound: 'おおきくのびて', pic: '🐘' },
  { id: 'w_small', cat: 'feeling', name: 'ちいさい', sound: 'ちいさくまるく', pic: '🐭' },
  { id: 'w_excavator', cat: 'work', name: 'しょべるかー', sound: 'ほりほり', pic: '🚜' },
  { id: 'w_police', cat: 'work', name: 'ぱとかー', sound: 'うーうー', pic: '🚓' },
  { id: 'w_ambulance', cat: 'work', name: 'きゅうきゅうしゃ', sound: 'ぴーぽー', pic: '🚑' },
  { id: 'w_bullet', cat: 'work', name: 'しんかんせん', sound: 'びゅーん', pic: '🚄' },
  { id: 'w_dump', cat: 'work', name: 'だんぷかー', sound: 'ざざー', pic: '🚚' },
  { id: 'w_mixer', cat: 'work', name: 'みきさーしゃ', sound: 'ぐるぐる', pic: '🚛' },
  { id: 'w_crane', cat: 'work', name: 'くれーんしゃ', sound: 'すーっ', pic: '🏗️' },
  { id: 'w_tractor', cat: 'work', name: 'とらくたー', sound: 'がたがた', pic: '🚜' },
  { id: 'w_garbage', cat: 'work', name: 'ごみしゅうしゅうしゃ', sound: 'ぎゅっ', pic: '🚛' },
  { id: 'w_forklift', cat: 'work', name: 'ふぉーくりふと', sound: 'すいーっ', pic: '🚜' },
  { id: 'w_melon', cat: 'produce', name: 'めろん', sound: 'あまーい', pic: '🍈' },
  { id: 'w_peach', cat: 'produce', name: 'もも', sound: 'いいにおい', pic: '🍑' },
  { id: 'w_pear', cat: 'produce', name: 'なし', sound: 'しゃくしゃく', pic: '🍐' },
  { id: 'w_orangefruit', cat: 'produce', name: 'みかん', sound: 'あまずっぱい', pic: '🍊' },
  { id: 'w_watermelon', cat: 'produce', name: 'すいか', sound: 'しゃりしゃり', pic: '🍉' },
  { id: 'w_carrot', cat: 'produce', name: 'にんじん', sound: 'ぽりぽり', pic: '🥕' },
  { id: 'w_tomato', cat: 'produce', name: 'とまと', sound: 'つやつや', pic: '🍅' },
  { id: 'w_corn', cat: 'produce', name: 'とうもろこし', sound: 'つぶつぶ', pic: '🌽' },
  { id: 'w_cucumber', cat: 'produce', name: 'きゅうり', sound: 'ぱりぱり', pic: '🥒' },
  { id: 'w_acorn', cat: 'produce', name: 'どんぐり', sound: 'ころころ', pic: '🌰' },
  { id: 'w_hand', cat: 'life', name: 'て', sound: 'ぱちぱち', pic: '✋' },
  { id: 'w_foot', cat: 'life', name: 'あし', sound: 'とことこ', pic: '🦶' },
  { id: 'w_eye', cat: 'life', name: 'め', sound: 'ぱちぱち', pic: '👀' },
  { id: 'w_nose', cat: 'life', name: 'はな', sound: 'くんくん', pic: '👃' },
  { id: 'w_ear', cat: 'life', name: 'みみ', sound: 'おとがきこえる', pic: '👂' },
  { id: 'w_eat', cat: 'life', name: 'たべる', sound: 'もぐもぐ', pic: '🥄' },
  { id: 'w_run', cat: 'life', name: 'はしる', sound: 'たったった', pic: '🏃' },
  { id: 'w_wash', cat: 'life', name: 'あらう', sound: 'ごしごし', pic: '🫧' },
  { id: 'w_wipe', cat: 'life', name: 'ふく', sound: 'きゅっきゅ', pic: '🧽' },
  { id: 'w_tidy', cat: 'life', name: 'かたづける', sound: 'ぽんぽん', pic: '🧺' },
  { id: 'w_trex', cat: 'creature', name: 'てぃらのさうるす', sound: 'てぃらのさうるす', pic: '🦖' },
  { id: 'w_trike', cat: 'creature', name: 'とりけらとぷす', sound: 'とりけらとぷす', pic: '🦕' },
  { id: 'w_stego', cat: 'creature', name: 'すてごさうるす', sound: 'すてごさうるす', pic: '🦕' },
  { id: 'w_ptera', cat: 'creature', name: 'ぷてらのどん', sound: 'ぷてらのどん', pic: '🪽' },
  { id: 'w_butterfly', cat: 'creature', name: 'ちょうちょ', sound: 'ちょうちょ', pic: '🦋' },
  { id: 'w_ladybug', cat: 'creature', name: 'てんとうむし', sound: 'てんとうむし', pic: '🐞' },
  { id: 'w_octopus', cat: 'creature', name: 'たこ', sound: 'たこ', pic: '🐙' },
  { id: 'w_crab', cat: 'creature', name: 'かに', sound: 'かに', pic: '🦀' },
  { id: 'w_dolphin', cat: 'creature', name: 'いるか', sound: 'いるか', pic: '🐬' },
  { id: 'w_turtle', cat: 'creature', name: 'かめ', sound: 'かめ', pic: '🐢' },
  { id: 'w_star', cat: 'nature', name: 'ほし', sound: 'ほし', pic: '⭐' },
  { id: 'w_moon', cat: 'nature', name: 'つき', sound: 'つき', pic: '🌙' },
  { id: 'w_rain', cat: 'nature', name: 'あめ', sound: 'あめ', pic: '🌧️' },
  { id: 'w_snow', cat: 'nature', name: 'ゆき', sound: 'ゆき', pic: '❄️' },
  { id: 'w_cloud', cat: 'nature', name: 'くも', sound: 'くも', pic: '☁️' },
  { id: 'w_rainbow', cat: 'nature', name: 'にじ', sound: 'にじ', pic: '🌈' },
  { id: 'w_mountain', cat: 'nature', name: 'やま', sound: 'やま', pic: '⛰️' },
  { id: 'w_circle', cat: 'nature', name: 'まる', sound: 'まる', pic: '🟠' },
  { id: 'w_triangle', cat: 'nature', name: 'さんかく', sound: 'さんかく', pic: '🔺' },
  { id: 'w_square', cat: 'nature', name: 'しかく', sound: 'しかく', pic: '🟦' },
  { id: 'w_jump', cat: 'action', name: 'とぶ', sound: 'とぶ', pic: '🐇' },
  { id: 'w_walk', cat: 'action', name: 'あるく', sound: 'あるく', pic: '🚶' },
  { id: 'w_sleep', cat: 'action', name: 'ねる', sound: 'ねる', pic: '🛌' },
  { id: 'w_drink', cat: 'action', name: 'のむ', sound: 'のむ', pic: '🥤' },
  { id: 'w_open', cat: 'action', name: 'あける', sound: 'あける', pic: '📦' },
  { id: 'w_close', cat: 'action', name: 'しめる', sound: 'しめる', pic: '🚪' },
  { id: 'w_spin', cat: 'action', name: 'まわる', sound: 'まわる', pic: '🎡' },
  { id: 'w_roll', cat: 'action', name: 'ころがる', sound: 'ころがる', pic: '⚽' },
  { id: 'w_push', cat: 'action', name: 'おす', sound: 'おす', pic: '🛒' },
  { id: 'w_pull', cat: 'action', name: 'ひく', sound: 'ひく', pic: '🛷' },
  { id: 'w_medium', cat: 'state', name: 'まんなか', sound: 'まんなか', pic: '🐕' },
  { id: 'w_long', cat: 'state', name: 'ながい', sound: 'ながい', pic: '🦒' },
  { id: 'w_short', cat: 'state', name: 'みじかい', sound: 'みじかい', pic: '📏' },
  { id: 'w_hot', cat: 'state', name: 'あつい', sound: 'あつい', pic: '♨️' },
  { id: 'w_cold', cat: 'state', name: 'つめたい', sound: 'つめたい', pic: '🧊' },
  { id: 'w_soft', cat: 'state', name: 'やわらかい', sound: 'やわらかい', pic: '🧸' },
  { id: 'w_hard', cat: 'state', name: 'かたい', sound: 'かたい', pic: '🪨' },
  { id: 'w_fast', cat: 'state', name: 'はやい', sound: 'はやい', pic: '🏎️' },
  { id: 'w_slow', cat: 'state', name: 'ゆっくり', sound: 'ゆっくり', pic: '🐌' },
  { id: 'w_bright', cat: 'state', name: 'あかるい', sound: 'あかるい', pic: '💡' },
];

export const LEGACY_WORDS = WORDS.slice(0, 40);
const byId = new Map(WORDS.map((w) => [w.id, w]));
export const wordById = (id: string): Word | undefined => byId.get(id);
export const wordsIn = (cat: Category): Word[] => WORDS.filter((w) => w.cat === cat);

/** Real-world follow-up suggested to the parent for a category. */
export const HOME_IDEA: Record<Category, (w: Word) => string> = {
  animal: (w) => `絵本やおさんぽで「${w.name}、どこかな？」と指さし遊び。鳴き声（${w.sound}）をまねっこしてみましょう。`,
  vehicle: (w) => `窓の外やおもちゃで「${w.name}、どれかな？」。見つけたら「${w.sound}」と一緒に言ってみましょう。`,
  food: (w) => `おやつのとき本物の${w.name}を指さして「これ、なあに？」。食べながら「${w.sound}」。`,
  color: (w) => `おうちで${w.name}いろのものを一緒にさがしてみましょう（服・おもちゃ・食べもの）。`,
  work: w => `おさんぽで「${w.name}」をさがしてみましょう。`,
  produce: w => `お店や食卓で「${w.name}」を見つけてみましょう。`,
  life: w => `おうちで「${w.name}」を指さしたり、まねしたりして遊びましょう。`,
  creature: w => `「${w.name}」を絵本やおもちゃで見つけてみましょう。`,
  nature: w => `「${w.name}」を絵本やおもちゃで見つけてみましょう。`,
  action: w => `「${w.name}」を絵本やおもちゃで見つけてみましょう。`,
  state: w => `「${w.name}」を絵本やおもちゃで見つけてみましょう。`,
  feeling: (w) => `絵本の表情を見て「${w.name}かな？」。大人が表情をまねして見せるだけで十分です。`,
};
