// @ts-nocheck
// Worker io validators bundled from mojikazu-kaiser afc1099 (currently deployed family-woff).
// Entry exports the validators and io card/story functions; the unrelated viewer is stubbed.
// workers/family-woff/src/v2/io-catalog.ts
var ioCatalog = [
  ["w_dog", "animal", "\u3044\u306C", "\u{1F436}"],
  ["w_cat", "animal", "\u306D\u3053", "\u{1F431}"],
  ["w_elephant", "animal", "\u305E\u3046", "\u{1F418}"],
  ["w_rabbit", "animal", "\u3046\u3055\u304E", "\u{1F430}"],
  ["w_cow", "animal", "\u3046\u3057", "\u{1F42E}"],
  ["w_pig", "animal", "\u3076\u305F", "\u{1F437}"],
  ["w_frog", "animal", "\u304B\u3048\u308B", "\u{1F438}"],
  ["w_chick", "animal", "\u3072\u3088\u3053", "\u{1F424}"],
  ["w_car", "vehicle", "\u304F\u308B\u307E", "\u{1F697}"],
  ["w_train", "vehicle", "\u3067\u3093\u3057\u3083", "\u{1F683}"],
  ["w_bus", "vehicle", "\u3070\u3059", "\u{1F68C}"],
  ["w_plane", "vehicle", "\u3072\u3053\u3046\u304D", "\u2708\uFE0F"],
  ["w_ship", "vehicle", "\u3075\u306D", "\u{1F6A2}"],
  ["w_bike", "vehicle", "\u3058\u3066\u3093\u3057\u3083", "\u{1F6B2}"],
  ["w_firetruck", "vehicle", "\u3057\u3087\u3046\u307C\u3046\u3057\u3083", "\u{1F692}"],
  ["w_heli", "vehicle", "\u3078\u308A\u3053\u3077\u305F\u30FC", "\u{1F681}"],
  ["w_apple", "food", "\u308A\u3093\u3054", "\u{1F34E}"],
  ["w_banana", "food", "\u3070\u306A\u306A", "\u{1F34C}"],
  ["w_bread", "food", "\u3071\u3093", "\u{1F35E}"],
  ["w_grape", "food", "\u3076\u3069\u3046", "\u{1F347}"],
  ["w_strawberry", "food", "\u3044\u3061\u3054", "\u{1F353}"],
  ["w_riceball", "food", "\u304A\u306B\u304E\u308A", "\u{1F359}"],
  ["w_milk", "food", "\u304E\u3085\u3046\u306B\u3085\u3046", "\u{1F95B}"],
  ["w_egg", "food", "\u305F\u307E\u3054", "\u{1F95A}"],
  ["w_red", "color", "\u3042\u304B", "#ef4b4b"],
  ["w_blue", "color", "\u3042\u304A", "#3d8bea"],
  ["w_yellow", "color", "\u304D\u3044\u308D", "#f6c31c"],
  ["w_green", "color", "\u307F\u3069\u308A", "#43b05c"],
  ["w_white", "color", "\u3057\u308D", "#ffffff"],
  ["w_black", "color", "\u304F\u308D", "#2b2b33"],
  ["w_pink", "color", "\u3074\u3093\u304F", "#ff8fb8"],
  ["w_orange", "color", "\u304A\u308C\u3093\u3058", "#ff9a2e"],
  ["w_happy", "feeling", "\u3046\u308C\u3057\u3044", "\u{1F604}"],
  ["w_sad", "feeling", "\u304B\u306A\u3057\u3044", "\u{1F622}"],
  ["w_angry", "feeling", "\u3077\u3093\u3077\u3093", "\u{1F620}"],
  ["w_surprised", "feeling", "\u3073\u3063\u304F\u308A", "\u{1F632}"],
  ["w_sleepy", "feeling", "\u306D\u3080\u3044", "\u{1F62A}"],
  ["w_yummy", "feeling", "\u304A\u3044\u3057\u3044", "\u{1F60B}"],
  ["w_hurt", "feeling", "\u3044\u305F\u3044", "\u{1F915}"],
  ["w_shy", "feeling", "\u3082\u3058\u3082\u3058", "\u263A\uFE0F"],
  ["w_dino", "animal", "\u304D\u3087\u3046\u308A\u3085\u3046", "\u{1F995}"],
  ["w_whale", "animal", "\u304F\u3058\u3089", "\u{1F40B}"],
  ["w_truck", "vehicle", "\u3068\u3089\u3063\u304F", "\u{1F69A}"],
  ["w_steam", "vehicle", "\u304D\u3057\u3083", "\u{1F682}"],
  ["w_cheese", "food", "\u3061\u30FC\u305A", "\u{1F9C0}"],
  ["w_chocolate", "food", "\u3061\u3087\u3053\u308C\u30FC\u3068", "\u{1F36B}"],
  ["w_purple", "color", "\u3080\u3089\u3055\u304D", "#a978d6"],
  ["w_brown", "color", "\u3061\u3083\u3044\u308D", "#a46340"],
  ["w_large", "feeling", "\u304A\u304A\u304D\u3044", "\u{1F418}"],
  ["w_small", "feeling", "\u3061\u3044\u3055\u3044", "\u{1F42D}"],
  ["w_excavator", "work", "\u3057\u3087\u3079\u308B\u304B\u30FC", "\u{1F69C}"],
  ["w_police", "work", "\u3071\u3068\u304B\u30FC", "\u{1F693}"],
  ["w_ambulance", "work", "\u304D\u3085\u3046\u304D\u3085\u3046\u3057\u3083", "\u{1F691}"],
  ["w_bullet", "work", "\u3057\u3093\u304B\u3093\u305B\u3093", "\u{1F684}"],
  ["w_dump", "work", "\u3060\u3093\u3077\u304B\u30FC", "\u{1F69A}"],
  ["w_mixer", "work", "\u307F\u304D\u3055\u30FC\u3057\u3083", "\u{1F69B}"],
  ["w_crane", "work", "\u304F\u308C\u30FC\u3093\u3057\u3083", "\u{1F3D7}\uFE0F"],
  ["w_tractor", "work", "\u3068\u3089\u304F\u305F\u30FC", "\u{1F69C}"],
  ["w_garbage", "work", "\u3054\u307F\u3057\u3085\u3046\u3057\u3085\u3046\u3057\u3083", "\u{1F69B}"],
  ["w_forklift", "work", "\u3075\u3049\u30FC\u304F\u308A\u3075\u3068", "\u{1F69C}"],
  ["w_melon", "produce", "\u3081\u308D\u3093", "\u{1F348}"],
  ["w_peach", "produce", "\u3082\u3082", "\u{1F351}"],
  ["w_pear", "produce", "\u306A\u3057", "\u{1F350}"],
  ["w_orangefruit", "produce", "\u307F\u304B\u3093", "\u{1F34A}"],
  ["w_watermelon", "produce", "\u3059\u3044\u304B", "\u{1F349}"],
  ["w_carrot", "produce", "\u306B\u3093\u3058\u3093", "\u{1F955}"],
  ["w_tomato", "produce", "\u3068\u307E\u3068", "\u{1F345}"],
  ["w_corn", "produce", "\u3068\u3046\u3082\u308D\u3053\u3057", "\u{1F33D}"],
  ["w_cucumber", "produce", "\u304D\u3085\u3046\u308A", "\u{1F952}"],
  ["w_acorn", "produce", "\u3069\u3093\u3050\u308A", "\u{1F330}"],
  ["w_hand", "life", "\u3066", "\u270B"],
  ["w_foot", "life", "\u3042\u3057", "\u{1F9B6}"],
  ["w_eye", "life", "\u3081", "\u{1F440}"],
  ["w_nose", "life", "\u306F\u306A", "\u{1F443}"],
  ["w_ear", "life", "\u307F\u307F", "\u{1F442}"],
  ["w_eat", "life", "\u305F\u3079\u308B", "\u{1F944}"],
  ["w_run", "life", "\u306F\u3057\u308B", "\u{1F3C3}"],
  ["w_wash", "life", "\u3042\u3089\u3046", "\u{1FAE7}"],
  ["w_wipe", "life", "\u3075\u304F", "\u{1F9FD}"],
  ["w_tidy", "life", "\u304B\u305F\u3065\u3051\u308B", "\u{1F9FA}"],
  ["w_trex", "creature", "\u3066\u3043\u3089\u306E\u3055\u3046\u308B\u3059", "\u{1F996}"],
  ["w_trike", "creature", "\u3068\u308A\u3051\u3089\u3068\u3077\u3059", "\u{1F995}"],
  ["w_stego", "creature", "\u3059\u3066\u3054\u3055\u3046\u308B\u3059", "\u{1F995}"],
  ["w_ptera", "creature", "\u3077\u3066\u3089\u306E\u3069\u3093", "\u{1FABD}"],
  ["w_butterfly", "creature", "\u3061\u3087\u3046\u3061\u3087", "\u{1F98B}"],
  ["w_ladybug", "creature", "\u3066\u3093\u3068\u3046\u3080\u3057", "\u{1F41E}"],
  ["w_octopus", "creature", "\u305F\u3053", "\u{1F419}"],
  ["w_crab", "creature", "\u304B\u306B", "\u{1F980}"],
  ["w_dolphin", "creature", "\u3044\u308B\u304B", "\u{1F42C}"],
  ["w_turtle", "creature", "\u304B\u3081", "\u{1F422}"],
  ["w_star", "nature", "\u307B\u3057", "\u2B50"],
  ["w_moon", "nature", "\u3064\u304D", "\u{1F319}"],
  ["w_rain", "nature", "\u3042\u3081", "\u{1F327}\uFE0F"],
  ["w_snow", "nature", "\u3086\u304D", "\u2744\uFE0F"],
  ["w_cloud", "nature", "\u304F\u3082", "\u2601\uFE0F"],
  ["w_rainbow", "nature", "\u306B\u3058", "\u{1F308}"],
  ["w_mountain", "nature", "\u3084\u307E", "\u26F0\uFE0F"],
  ["w_circle", "nature", "\u307E\u308B", "\u{1F7E0}"],
  ["w_triangle", "nature", "\u3055\u3093\u304B\u304F", "\u{1F53A}"],
  ["w_square", "nature", "\u3057\u304B\u304F", "\u{1F7E6}"],
  ["w_jump", "action", "\u3068\u3076", "\u{1F407}"],
  ["w_walk", "action", "\u3042\u308B\u304F", "\u{1F6B6}"],
  ["w_sleep", "action", "\u306D\u308B", "\u{1F6CC}"],
  ["w_drink", "action", "\u306E\u3080", "\u{1F964}"],
  ["w_open", "action", "\u3042\u3051\u308B", "\u{1F4E6}"],
  ["w_close", "action", "\u3057\u3081\u308B", "\u{1F6AA}"],
  ["w_spin", "action", "\u307E\u308F\u308B", "\u{1F3A1}"],
  ["w_roll", "action", "\u3053\u308D\u304C\u308B", "\u26BD"],
  ["w_push", "action", "\u304A\u3059", "\u{1F6D2}"],
  ["w_pull", "action", "\u3072\u304F", "\u{1F6F7}"],
  ["w_medium", "state", "\u307E\u3093\u306A\u304B", "\u{1F415}"],
  ["w_long", "state", "\u306A\u304C\u3044", "\u{1F992}"],
  ["w_short", "state", "\u307F\u3058\u304B\u3044", "\u{1F4CF}"],
  ["w_hot", "state", "\u3042\u3064\u3044", "\u2668\uFE0F"],
  ["w_cold", "state", "\u3064\u3081\u305F\u3044", "\u{1F9CA}"],
  ["w_soft", "state", "\u3084\u308F\u3089\u304B\u3044", "\u{1F9F8}"],
  ["w_hard", "state", "\u304B\u305F\u3044", "\u{1FAA8}"],
  ["w_fast", "state", "\u306F\u3084\u3044", "\u{1F3CE}\uFE0F"],
  ["w_slow", "state", "\u3086\u3063\u304F\u308A", "\u{1F40C}"],
  ["w_bright", "state", "\u3042\u304B\u308B\u3044", "\u{1F4A1}"]
];
var ioGameLabels = {
  word: "\u3053\u3068\u3070\u30BF\u30C3\u30C1",
  feed: "\u30D1\u30F3\u3069\u3046\u305E",
  peek: "\u3044\u306A\u3044\u3044\u306A\u3044\u3070\u3042",
  match: "\u3074\u3063\u305F\u3093\u3053",
  wash: "\u3054\u3057\u3054\u3057",
  bake: "\u30D1\u30F3\u3065\u304F\u308A",
  ride: "\u306E\u308A\u3082\u306E\u914D\u9054"
};
var ioCategoryLabels = {
  animal: "\u3069\u3046\u3076\u3064",
  vehicle: "\u306E\u308A\u3082\u306E",
  food: "\u305F\u3079\u3082\u306E",
  color: "\u3044\u308D",
  feeling: "\u304D\u3082\u3061\u30FB\u3088\u3046\u3059",
  work: "\u306F\u305F\u3089\u304F\u304F\u308B\u307E",
  produce: "\u304F\u3060\u3082\u306E\u30FB\u3084\u3055\u3044",
  life: "\u304B\u3089\u3060\u30FB\u305B\u3044\u304B\u3064",
  creature: "\u304D\u3087\u3046\u308A\u3085\u3046\u30FB\u3044\u304D\u3082\u306E",
  nature: "\u3057\u305C\u3093",
  action: "\u3046\u3054\u304D",
  state: "\u3088\u3046\u3059"
};
var ioHomeIdeas = {
  animal: "\u7D75\u672C\u3084\u304A\u3055\u3093\u307D\u3067\u3001\u898B\u3064\u3051\u305F\u52D5\u7269\u306E\u9CF4\u304D\u58F0\u3092\u307E\u306D\u3057\u3066\u307F\u307E\u3057\u3087\u3046\u3002",
  vehicle: "\u304A\u3082\u3061\u3083\u306E\u4E57\u308A\u7269\u3092\u8D70\u3089\u305B\u306A\u304C\u3089\u3001\u97F3\u3092\u307E\u306D\u3057\u3066\u307F\u307E\u3057\u3087\u3046\u3002",
  food: "\u304A\u3084\u3064\u3092\u6307\u3055\u3057\u3066\u300C\u3053\u308C\u306F\u306A\u3042\u306B\uFF1F\u300D\u3068\u805E\u3044\u3066\u307F\u307E\u3057\u3087\u3046\u3002",
  color: "\u304A\u3046\u3061\u306B\u3042\u308B\u540C\u3058\u8272\u306E\u3082\u306E\u3092\u4E00\u7DD2\u306B\u3055\u304C\u3057\u3066\u307F\u307E\u3057\u3087\u3046\u3002",
  feeling: "\u7D75\u672C\u306E\u9854\u3092\u898B\u3066\u3001\u8868\u60C5\u3092\u307E\u306D\u3063\u3053\u3057\u3066\u307F\u307E\u3057\u3087\u3046\u3002",
  work: "\u304A\u3055\u3093\u307D\u3067\u3001\u306F\u305F\u3089\u304F\u8ECA\u3092\u4E00\u7DD2\u306B\u3055\u304C\u3057\u3066\u307F\u307E\u3057\u3087\u3046\u3002",
  produce: "\u98DF\u5353\u3067\u3001\u91CE\u83DC\u3084\u304F\u3060\u3082\u306E\u306E\u540D\u524D\u3092\u4E00\u7DD2\u306B\u8A00\u3063\u3066\u307F\u307E\u3057\u3087\u3046\u3002",
  life: "\u624B\u3092\u6D17\u3046\u3068\u304D\u300C\u3054\u3057\u3054\u3057\u300D\u3068\u58F0\u306B\u51FA\u3057\u3066\u307F\u307E\u3057\u3087\u3046\u3002",
  creature: "\u7D75\u672C\u3067\u898B\u3064\u3051\u305F\u751F\u304D\u3082\u306E\u306E\u52D5\u304D\u3092\u307E\u306D\u3057\u3066\u307F\u307E\u3057\u3087\u3046\u3002",
  nature: "\u304A\u3055\u3093\u307D\u3067\u898B\u3064\u3051\u305F\u3082\u306E\u3092\u4E00\u3064\u3001\u6307\u3055\u3057\u3066\u540D\u524D\u3092\u8A00\u3063\u3066\u307F\u307E\u3057\u3087\u3046\u3002",
  action: "\u300C\u306F\u3057\u308B\u300D\u300C\u3068\u307E\u308B\u300D\u3092\u58F0\u306B\u51FA\u3057\u3066\u3001\u4E00\u7DD2\u306B\u52D5\u3044\u3066\u307F\u307E\u3057\u3087\u3046\u3002",
  state: "\u5927\u304D\u3044\u3082\u306E\u3068\u5C0F\u3055\u3044\u3082\u306E\u3092\u4E00\u3064\u305A\u3064\u898B\u3064\u3051\u3066\u307F\u307E\u3057\u3087\u3046\u3002"
};

// workers/family-woff/src/v2/io-schema.ts
var IO_VIEW_MAX_BYTES = 16 * 1024;
var IO_DOC_V2_MAX_BYTES = 48 * 1024;
var ioOldGames = ["word", "feed", "peek"];
var ioGames = [...ioOldGames, "match", "wash", "bake", "ride"];
var ioDestinations = { forest: "\u68EE\u306E\u3048\u304D", harbor: "\u3046\u307F\u3079\u306E\u307F\u306A\u3068", camp: "\u307B\u3057\u305E\u3089\u30AD\u30E3\u30F3\u30D7" };
var ioTrips = Object.keys(ioDestinations);
var ioVisits = ["plaza", ...ioTrips];
var IO_WORD_IDS = ioCatalog.slice(0, 40).map((w) => w[0]);
var oldIds = new Set(IO_WORD_IDS);
var knownIds = new Set(ioCatalog.map((w) => w[0]));
var wordId = (k) => knownIds.has(k) || /^w_[a-z][a-z0-9_]{0,30}$/.test(k);
var ioObject = (v) => !!v && typeof v === "object" && !Array.isArray(v);
var ioInt = (v, max = 1e7) => typeof v === "number" && Number.isSafeInteger(v) && v >= 0 && v <= max;
var day = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
function ioExact(v, keys, optional = []) {
  return keys.every((k) => Object.hasOwn(v, k)) && Object.keys(v).every((k) => keys.includes(k) || optional.includes(k));
}
function ioCounts(v, keys, max = 1e7, optional = []) {
  return ioObject(v) && ioExact(v, keys, optional) && Object.values(v).every((n) => ioInt(n, max));
}
function isIoView(v) {
  if (!ioObject(v) || !ioExact(v, ["version", "asOf", "opened", "words", "feed", "levels", "kinds", "days"]) || v.version !== 1 && v.version !== 2 || !day(v.asOf) || !ioInt(v.opened, 99999)) return false;
  const games = v.version === 2 ? ioGames : ioOldGames;
  if (!ioObject(v.words) || Object.keys(v.words).length > (v.version === 2 ? 120 : 40) || !Object.entries(v.words).every(([k, n]) => (v.version === 2 ? wordId(k) : oldIds.has(k)) && ioInt(n))) return false;
  if (!ioCounts(v.feed, ["1", "2", "3", "4"]) || !ioCounts(v.levels, games, 4) || !ioCounts(v.kinds, games)) return false;
  if (!Array.isArray(v.days) || v.days.length > (v.version === 2 ? 15 : 14)) return false;
  let previous = "";
  for (const d of v.days) {
    if (!ioObject(d) || !day(d.day) || d.day <= previous || d.day > v.asOf || !ioInt(d.sessions) || !ioInt(d.words, v.version === 2 ? 120 : 40) || typeof d.asleep !== "boolean") return false;
    const common = ["day", "sessions", "words", "asleep"];
    if (v.version === 2) {
      if (!ioExact(d, [...common, "dom", "visits", "minutes"]) || !ioCounts(d.dom, ioGames) || !ioCounts(d.visits, ["plaza", "forest", "harbor"], 1e7, ["camp"]) || !ioInt(d.minutes, 1440)) return false;
    } else if (!ioExact(d, [...common, ...ioOldGames]) || !ioOldGames.every((k) => ioInt(d[k]))) return false;
    previous = d.day;
  }
  return new TextEncoder().encode(JSON.stringify(v)).byteLength <= IO_VIEW_MAX_BYTES;
}
var fields = ["v", "epoch", "opened", "zpd", "recentWords", "settings", "days", "stats"];
var progressFields = ["day", "sessions", "asleep", "plays", "words", "counts", "found", "rounds", "prizes", "rep", "ff"];
var sums = ["1", "2", "3", "4"];
var limits = { word: [0, 3], feed: [1, 4], peek: [0, 3], match: [1, 4], wash: [0, 4], bake: [0, 4], ride: [0, 4] };
var wordList = (v, cap) => Array.isArray(v) && v.length <= cap && new Set(v).size === v.length && v.every((k) => typeof k === "string" && wordId(k));
function isIoDoc2(v) {
  if (!ioObject(v) || v.v !== 2 || !ioExact(v, [...fields, "legacyBase", "v2Opened"]) || !ioInt(v.epoch, Number.MAX_SAFE_INTEGER) || !ioInt(v.opened, 99999) || !ioInt(v.legacyBase, 99999) || !ioInt(v.v2Opened, 63) || !wordList(v.recentWords, 30)) return false;
  if (!ioObject(v.settings) || !ioExact(v.settings, ["sessionsPerDay", "level", "nextUp"]) || ![0, 1, 2, 3, 5].includes(v.settings.sessionsPerDay) || !["auto", 0, 1, 2, 3].includes(v.settings.level) || !["none", "bath", "meal", "bed"].includes(v.settings.nextUp)) return false;
  if (!ioObject(v.zpd) || !ioExact(v.zpd, ioGames) || !ioGames.every((k) => {
    const z = v.zpd[k], [min, max] = limits[k];
    return ioObject(z) && ioExact(z, ["level", "hist"]) && ioInt(z.level, max) && z.level >= min && Array.isArray(z.hist) && z.hist.length <= 8 && z.hist.every((h) => ioObject(h) && ioExact(h, ["day", "firstTry"]) && day(h.day) && typeof h.firstTry === "boolean");
  })) return false;
  const s = v.stats;
  if (!ioObject(s) || !ioExact(s, ["words", "kinds", "feed", "rounds", "repeats"]) || !ioObject(s.words) || Object.keys(s.words).length > 120 || !Object.entries(s.words).every(([k, n]) => wordId(k) && ioInt(n)) || !ioCounts(s.kinds, ioGames) || !ioCounts(s.feed, sums) || !ioInt(s.rounds, 7e7) || !ioInt(s.repeats)) return false;
  return ioObject(v.days) && Object.keys(v.days).length <= 15 && Object.entries(v.days).every(([k, d]) => day(k) && ioObject(d) && d.day === k && ioExact(d, [...progressFields, "visits", "trips", "usedSec", "grant", "lockGen"]) && typeof d.asleep === "boolean" && ["sessions", "found", "prizes", "rep", "grant"].every((key) => ioInt(d[key])) && (d.lockGen === -1 || ioInt(d.lockGen)) && ioInt(d.usedSec, 86400) && ioCounts(d.visits, ["plaza", "forest", "harbor"], 1e7, ["camp"]) && ioCounts(d.trips, ["forest", "harbor"], 1e7, ["camp"]) && ioCounts(d.plays, ioGames) && ioCounts(d.rounds, ioGames) && ioCounts(d.ff, sums) && wordList(d.words, 120) && Array.isArray(d.counts) && d.counts.length <= 50 && d.counts.every((n) => ioInt(n, 4) && n > 0));
}

// src/learning/kanaDictionary.ts
var rows = [
  ["\u3042", "\u{1F41C}", "\u3042\u308A", ["\u3042", "\u308A"]],
  ["\u3044", "\u{1FAA8}", "\u3044\u3057", ["\u3044", "\u3057"]],
  ["\u3046", "\u{1F30A}", "\u3046\u307F", ["\u3046", "\u307F"]],
  ["\u3048", "\u{1F990}", "\u3048\u3073", ["\u3048", "\u3073"]],
  ["\u304A", "\u{1F479}", "\u304A\u306B", ["\u304A", "\u306B"]],
  ["\u304B", "\u{1F980}", "\u304B\u306B", ["\u304B", "\u306B"]],
  ["\u304D", "\u{1F98A}", "\u304D\u3064\u306D", ["\u304D", "\u3064", "\u306D"]],
  ["\u304F", "\u{1F43B}", "\u304F\u307E", ["\u304F", "\u307E"]],
  ["\u3051", "\u{1F41B}", "\u3051\u3080\u3057", ["\u3051", "\u3080", "\u3057"]],
  ["\u3053", "\u{1F428}", "\u3053\u3042\u3089", ["\u3053", "\u3042", "\u3089"]],
  ["\u3055", "\u{1F41F}", "\u3055\u304B\u306A", ["\u3055", "\u304B", "\u306A"]],
  ["\u3057", "\u{1F98C}", "\u3057\u304B", ["\u3057", "\u304B"]],
  ["\u3059", "\u{1F363}", "\u3059\u3057", ["\u3059", "\u3057"]],
  ["\u305B", "\u{1FAB2}", "\u305B\u307F", ["\u305B", "\u307F"]],
  ["\u305D", "\u{1F324}\uFE0F", "\u305D\u3089", ["\u305D", "\u3089"]],
  ["\u305F", "\u{1F419}", "\u305F\u3053", ["\u305F", "\u3053"]],
  ["\u3061", "\u{1F5FA}\uFE0F", "\u3061\u305A", ["\u3061", "\u305A"]],
  ["\u3064", "\u{1F319}", "\u3064\u304D", ["\u3064", "\u304D"]],
  ["\u3066", "\u{1F48C}", "\u3066\u304C\u307F", ["\u3066", "\u304C", "\u307F"]],
  ["\u3068", "\u{1F426}", "\u3068\u308A", ["\u3068", "\u308A"]],
  ["\u306A", "\u{1F346}", "\u306A\u3059", ["\u306A", "\u3059"]],
  ["\u306B", "\u{1F308}", "\u306B\u3058", ["\u306B", "\u3058"]],
  ["\u306C", "\u{1F9F5}", "\u306C\u306E", ["\u306C", "\u306E"]],
  ["\u306D", "\u{1F431}", "\u306D\u3053", ["\u306D", "\u3053"]],
  ["\u306E", "\u{1F359}", "\u306E\u308A", ["\u306E", "\u308A"]],
  ["\u306F", "\u{1F337}", "\u306F\u306A", ["\u306F", "\u306A"]],
  ["\u3072", "\u{1F424}", "\u3072\u3088\u3053", ["\u3072", "\u3088", "\u3053"]],
  ["\u3075", "\u{1F6A2}", "\u3075\u306D", ["\u3075", "\u306D"]],
  ["\u3078", "\u{1F681}", "\u3078\u308A", ["\u3078", "\u308A"]],
  ["\u307B", "\u2B50", "\u307B\u3057", ["\u307B", "\u3057"]],
  ["\u307E", "\u{1FADB}", "\u307E\u3081", ["\u307E", "\u3081"]],
  ["\u307F", "\u{1F34A}", "\u307F\u304B\u3093", ["\u307F", "\u304B", "\u3093"]],
  ["\u3080", "\u{1F41E}", "\u3080\u3057", ["\u3080", "\u3057"]],
  ["\u3081", "\u{1F453}", "\u3081\u304C\u306D", ["\u3081", "\u304C", "\u306D"]],
  ["\u3082", "\u{1F351}", "\u3082\u3082", ["\u3082", "\u3082"]],
  ["\u3084", "\u26F0\uFE0F", "\u3084\u307E", ["\u3084", "\u307E"]],
  ["\u3086", "\u26C4", "\u3086\u304D", ["\u3086", "\u304D"]],
  ["\u3088", "\u{1F303}", "\u3088\u308B", ["\u3088", "\u308B"]],
  ["\u3089", "\u{1F42A}", "\u3089\u304F\u3060", ["\u3089", "\u304F", "\u3060"]],
  ["\u308A", "\u{1F34E}", "\u308A\u3093\u3054", ["\u308A", "\u3093", "\u3054"]],
  ["\u308B", "\u{1F3E0}", "\u308B\u3059", ["\u308B", "\u3059"]],
  ["\u308C", "\u{1F34B}", "\u308C\u3082\u3093", ["\u308C", "\u3082", "\u3093"]],
  ["\u308D", "\u{1FACF}", "\u308D\u3070", ["\u308D", "\u3070"]],
  ["\u308F", "\u{1F40A}", "\u308F\u306B", ["\u308F", "\u306B"]],
  ["\u3092", "\u{1F388}", "\u3075\u3046\u305B\u3093\u3092", ["\u3075", "\u3046", "\u305B", "\u3093", "\u3092"], 4],
  ["\u3093", "\u{1F35E}", "\u3071\u3093", ["\u3071", "\u3093"], 1]
];
var kanaLetters = rows.map((row) => row[0]);
var isKanaLetter = (value) => kanaLetters.some((letter) => letter === value);
var kanaMoraVoice = (mora) => `\u300C${mora}\u300D\uFF01`;
function entry([letter, picture, word, morae, position]) {
  const target = position ?? 0;
  const linked = target === 0 ? `${word}\u306E\u300C${letter}\u300D\u3060\u306D\uFF01` : `${word}\u306E \u3055\u3044\u3054\u306F\u300C${letter}\u300D\u3060\u306D\uFF01`;
  return { letter, picture, word, morae, target, voice: {
    word: word + "\u3002",
    morae: morae.map(kanaMoraVoice),
    tile: kanaMoraVoice(letter) + " " + linked,
    correction: `\u305D\u308C\u306F\u300C${letter}\u300D\u3002 ${linked}`,
    here: `\u300C${letter}\u300D\u306F \u3053\u3063\u3061\uFF01`
  } };
}
var kanaDictionary = Object.fromEntries(rows.map((row) => [row[0], entry(row)]));

// src/learning/foundationReport.ts
function readFoundationDay(value) {
  if (!value || typeof value !== "object") return;
  const raw = value;
  const numbers = (v, max) => Array.isArray(v) && v.length <= max && new Set(v).size === v.length && v.every((n) => Number.isInteger(n) && n >= 1 && n <= max);
  if (Object.keys(raw).length !== 5 || typeof raw.events !== "number" || !Number.isSafeInteger(raw.events) || raw.events < 1 || raw.events > 999999 || !numbers(raw.fills, 9) || !numbers(raw.independent, 9) || !numbers(raw.numerals, 20) || !Array.isArray(raw.letters) || raw.letters.length > 46 || new Set(raw.letters).size !== raw.letters.length || !raw.letters.every(isKanaLetter)) return;
  return { events: raw.events, fills: raw.fills, independent: raw.independent, numerals: raw.numerals, letters: raw.letters };
}

// stub:viewer
var themeInfo = {};

// workers/family-woff/src/v2/report.ts
var obj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
var int = (v, max = 999999) => typeof v === "number" && Number.isSafeInteger(v) && v >= 0 && v <= max;
var dayPattern = /^\d{4}-\d{2}-\d{2}$/;
function only(o, required, optional = []) {
  const keys = Object.keys(o);
  return required.every((k) => Object.hasOwn(o, k)) && keys.every((k) => required.includes(k) || optional.includes(k));
}
var ops = ["mul", "div", "add", "sub"];
var ioCats = ["animal", "vehicle", "food", "color", "feeling"];
var skillKinds = new Set(Object.keys(themeInfo));
var markKinds = /* @__PURE__ */ new Set(["independent", "transfer", "stable", "world", "gate"]);
function pair(v) {
  return Array.isArray(v) && v.length === 2 && int(v[0]) && int(v[1]) && v[1] <= v[0];
}
function fact(v, extra = 0) {
  return Array.isArray(v) && v.length === 3 + extra && ops.includes(v[0]) && int(v[1], 999) && int(v[2], 999) && (extra === 0 || int(v[3], 9999) && v[3] > 0);
}
function smallList(v, max, test) {
  return Array.isArray(v) && v.length <= max && v.every(test) && new Set(v.map((x) => JSON.stringify(x))).size === v.length;
}
function readCard(slot, v) {
  if (!obj(v) || v.v !== 1 && !(slot === "io" && v.v === 2) || typeof v.day !== "string" || !dayPattern.test(v.day) || !int(v.events)) return null;
  if (slot === "kake") {
    if (!only(v, ["v", "day", "events", "ind", "ops", "dan", "clears", "strong", "weak"]) || !int(v.ind) || v.ind > v.events || !obj(v.ops) || !Object.entries(v.ops).every(([k, p]) => ops.includes(k) && pair(p)) || !int(v.dan, 19) || !smallList(v.clears, 19, (x) => int(x, 19) && x > 0) || !smallList(v.strong, 4, (x) => fact(x)) || !smallList(v.weak, 4, (x) => fact(x, 1))) return null;
    return v;
  }
  if (slot === "ao" || slot === "riku") {
    if (!only(v, ["v", "day", "events", "plays", "i", "t", "s", "u", "p", "strong", "weak", "marks"], ["foundation"]) || "foundation" in v && !readFoundationDay(v.foundation) || !["plays", "i", "t", "s", "u", "p"].every((k) => int(v[k])) || !smallList(v.strong, 3, (x) => typeof x === "string" && skillKinds.has(x)) || !smallList(v.weak, 3, (x) => typeof x === "string" && skillKinds.has(x)) || !smallList(v.marks, 4, (x) => typeof x === "string" && markKinds.has(x))) return null;
    return v;
  }
  if (v.v === 2) {
    if (!ioExact(v, ["v", "day", "events", "dom", "words", "cats", "trips", "share", "prizes", "top", "minutes"]) || !ioCounts(v.dom, ioGames, 999999) || !int(v.words, 120) || !obj(v.cats) || !ioCounts(v.cats, [], 120, Object.keys(ioCategoryLabels)) || !ioCounts(v.trips, ["forest", "harbor", "camp"], 999999) || !int(v.share) || !int(v.prizes) || !smallList(v.top, 2, (x) => int(x, 119)) || !int(v.minutes, 1440)) return null;
    return v;
  }
  if (!only(v, ["v", "day", "events", "sessions", "word", "feed", "peek", "words", "cats", "feedMax", "feedSmooth", "prizes", "found", "repeats"]) || !["sessions", "word", "feed", "peek", "prizes", "found", "repeats"].every((k) => int(v[k])) || !int(v.words, 40) || !int(v.feedMax, 4) || !int(v.feedSmooth, 4) || !obj(v.cats) || !Object.entries(v.cats).every(([k, n]) => ioCats.includes(k) && int(n))) return null;
  return v;
}
function makeIoCard2(doc, day2) {
  const d = doc.days[day2];
  if (!d) return null;
  const dom = Object.fromEntries(ioGames.map((k) => [k, Math.min(999999, d.rounds[k])]));
  const events = Math.min(999999, Object.values(dom).reduce((a, b) => a + b, 0));
  if (!events) return null;
  const cats = {};
  const top = [];
  for (const id of d.words) {
    const index = ioCatalog.findIndex((w) => w[0] === id);
    if (index < 0) continue;
    const cat = ioCatalog[index][1];
    cats[cat] = (cats[cat] ?? 0) + 1;
    top.push(index);
  }
  return {
    v: 2,
    day: day2,
    events,
    dom,
    words: d.words.length,
    cats,
    trips: Object.fromEntries(ioTrips.map((k) => [k, Math.min(999999, d.trips?.[k] ?? 0)])),
    share: d.counts.reduce((a, b) => a + b, 0),
    prizes: Math.min(999999, d.prizes),
    top: top.slice(-2),
    minutes: Math.floor((d.usedSec ?? 0) / 60)
  };
}
function ioToday(c) {
  const delivered = ioTrips.filter((k) => c.trips[k]).map((k) => ioDestinations[k]);
  const games = ["match", "word", "wash", "feed", "peek"].filter((k) => c.dom[k]).map((k) => ioGameLabels[k]);
  const story = [
    c.dom.bake ? "\u{1F950} \u30D1\u30F3\u3092\u713C\u3044\u3066" : "",
    delivered.length ? "\u{1F682} " + delivered.join("\u30FB") + "\u3078\u5C4A\u3051\u3066" : c.dom.ride ? "\u{1F682} \u306E\u308A\u3082\u306E\u3067\u51FA\u304B\u3051\u3066" : "",
    games.length ? games.join("\u30FB") + "\u3067\u904A\u3073\u307E\u3057\u305F" : "\u3054\u3063\u3053\u904A\u3073\u3092\u697D\u3057\u307F\u307E\u3057\u305F"
  ].filter(Boolean).join(" \u2192 ");
  const categories = Object.entries(c.cats).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).map(([k]) => k);
  const fresh = Object.keys(ioCategoryLabels).find((k) => !c.cats[k]);
  return { story, idea: ioHomeIdeas[categories[0] ?? fresh ?? "animal"], categories: categories.map((k) => ({ label: ioCategoryLabels[k], words: c.cats[k] })) };
}
export {
  IO_DOC_V2_MAX_BYTES,
  IO_VIEW_MAX_BYTES,
  ioToday,
  isIoDoc2,
  isIoView,
  makeIoCard2,
  readCard
};
