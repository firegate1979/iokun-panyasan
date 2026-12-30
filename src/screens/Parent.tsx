// 保護者ゲートの奥: 見守り記録・なかま写真スロット・設定。大人向け画面（漢字可）。
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { offlinePackStatus, queueVoicePacks } from '../audio/packs';
import { ENGINE_CREDITS, voiceCredits } from '../audio/cast';
import { CATEGORY_LABEL, HOME_IDEA, wordById, WORDS } from '../logic/catalog';
import { COUNT_WORDS } from '../logic/feed';
import { fluent, struggling, warmingUp } from '../logic/course';
import { PRIZES } from '../logic/gacha';
import { KINDS, prizeProgress, type Crowd, type NextUp, type Save, type Settings } from '../logic/save';
import { MINUTE, remainingMs, type TimeLimit } from '../logic/playTime';
import { effectiveLevel, LEVEL_RANGE, type GameKind } from '../logic/zpd';
import { SLOT_COUNT } from '../photo/photoStore';

export type PhotoSlot = { slot: number; url: string };

const KIND_LABEL = { word: 'ことばタッチ', feed: 'パンをどうぞ', peek: 'いないいないばあ', match: 'ぴったんこ', wash: 'ごしごし', bake: 'パンづくり', ride: 'のりもの配達' } as const;
/** What each step plays, for the parents' level panel. */
const LEVEL_HINT: Record<GameKind, readonly string[]> = {
  word: ['絵本', '2択', '3択', '同じ仲間4択', '2語文・見分け4択', '2つのおつかい'],
  feed: ['', 'ひとつ', 'ふたつ（余分から）', 'みっつ・お皿えらび', 'わけっこ（1こ/2こずつ）', '5枠のパンケース', '数字の絵とパンの数'],
  peek: ['布1枚', '2か所', '3か所', '2人から指名', '入れかわりを目で追う', '2回の入れかわり'],
  match: ['', '2択', '3択', '4択・大中小', '色×かたち・なかま分け', '大きさ順・長さ比べ', '棚のおなじ場所'],
  wash: ['洗車', '洗う・2箱', '洗う・2箱', '4〜5個を2箱', '5個を3箱', '6個を色と種類で仕分け'],
  bake: ['自由', '自由', '具の注文', 'かたち＋具', '生地＋かたち＋具', '2人の注文を覚えて焼く'],
  ride: ['出発', '汽笛・ふみきり', '汽笛・ふみきり', '荷物2つを積む', '荷物3つを積む', '3車両をお手本どおり連結'],
};
export type LevelPreset = 'auto' | 'step' | 'big';

function Choice<T extends string | number>({ value, options, onChange, name }: {
  value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void; name: string;
}) {
  return (
    <div className="choice" role="radiogroup" aria-label={name}>
      {options.map(([v, label]) => (
        <button key={String(v)} type="button" role="radio" aria-checked={v === value} className={v === value ? 'on' : ''}
          onClick={() => onChange(v)} data-choice={`${name}:${v}`}>{label}</button>
      ))}
    </div>
  );
}

export function homeIdea(save: Save): string {
  if (save.today.rounds?.wash) return '手を洗うときに「ごしごし、あわあわ、じゃー」と、手の動きに合わせて声をかけてみましょう。';
  const last = save.today.words.length ? wordById(save.today.words[save.today.words.length - 1]) : undefined;
  if (last) return HOME_IDEA[last.cat](last);
  if (save.today.plays.feed) return 'おやつを「ひとつ どうぞ」「ふたつ どうぞ」と一つずつ手渡しして、「いち、に」と一緒に数えてみましょう。';
  if (save.today.plays.peek) return 'タオルやハンカチで「いないいない…ばあ！」。おもちゃを布の下に隠して「どこかな？」も喜びます。';
  return 'おさんぽ中に見つけたものを指さして、名前を言ってあげるだけで十分なことばあそびになります。';
}

function PlayBalance({ save, enabled, onChange }: { save: Save; enabled: boolean; onChange: (enabled: boolean) => void }) {
  const since = new Date(`${save.today.day}T00:00:00Z`);
  since.setUTCDate(since.getUTCDate() - 6);
  const cutoff = since.toISOString().slice(0, 10);
  const week = [...save.history.filter(d => d.day >= cutoff && d.day < save.today.day), save.today];
  const rows = KINDS.map(kind => {
    const today = save.today.rounds?.[kind] ?? 0;
    const total = week.reduce((sum, day) => sum + (day.rounds?.[kind] ?? 0), 0);
    const tag = enabled && warmingUp(save, kind) ? 'やさしめ中'
      : !total ? 'ごぶさた' : struggling(save, kind) ? 'のびしろ' : fluent(save, kind) ? 'とくい' : undefined;
    return { kind, today, total, tag };
  });
  const max = Math.max(1, ...rows.map(row => row.total));
  return <section className="p-card" aria-label="7つのあそびバランス" data-testid="play-balance">
    <h2>7つのあそびバランス</h2>
    <label className="p-work-switch">
      <span><b>おしごとセット</b><small>7つのあそびを まんべんなく</small></span>
      <input type="checkbox" role="switch" checked={enabled} onChange={e => onChange(e.target.checked)} data-testid="work-sets" />
      <b aria-hidden="true">{enabled ? 'ON' : 'OFF'}</b>
    </label>
    <div className="p-balance-legend" aria-hidden="true"><span>きょう</span><span>直近7日</span></div>
    <ul className="p-balance-list">
      {rows.map(({ kind, today, total, tag }) => <li key={kind}>
        <div className="p-balance-name">
          <b>{KIND_LABEL[kind]}</b><span>Lv.{effectiveLevel(kind, save.zpd[kind], save.settings.level)}</span>
          {tag && <span className="chip">{tag}</span>}
        </div>
        {([['きょう', today], ['直近7日', total]] as const).map(([label, value]) =>
          <div className="p-balance-bar" key={label} aria-label={`${label} ${value}問`}>
            <span aria-hidden="true"><i style={{ width: `${100 * value / max}%` }} /></span>
            <small aria-hidden="true">{value}問</small>
          </div>)}
      </li>)}
    </ul>
  </section>;
}

const parentTabs = [
  ['records', 'きょう・きろく'],
  ['play', 'あそび・むずかしさ'],
  ['settings', 'おと・クラウド・写真'],
] as const;

function CollectionProgress({ save }: { save: Save }) {
  const opened = prizeProgress(save);
  const entries = Object.values(save.vocabulary ?? {});
  const touched = new Set([...Object.keys(save.stats?.words ?? {}), ...Object.keys(save.vocabulary ?? {})]).size;
  return <section className="p-card p-collection" aria-label="累計の記録">
    <h2>累計の記録</h2>
    <div className="p-totals">
      <div className="p-total">
        <span>カプセル</span><b data-testid="capsule-progress">{opened} / {PRIZES.length}</b>
        <progress aria-label="累計カプセル" value={opened} max={PRIZES.length} />
      </div>
      <div className="p-total"><span>特製パン</span><b data-testid="special-bread-count">{save.specialBreads?.count ?? 0} 個</b></div>
    </div>
    <h3>ことばの育ち</h3>
    <dl className="p-totals p-word-totals" data-testid="vocabulary-progress">
      <div className="p-total"><dt>触れた語</dt><dd>{touched} 語</dd></div>
      <div className="p-total"><dt>手助けでできた語</dt><dd>{entries.filter(w => w.supported).length} 語</dd></div>
      <div className="p-total"><dt>日をあけて定着した語</dt><dd>{entries.filter(w => w.retained).length} 語</dd></div>
    </dl>
    <p className="mut sm">この端末の記録です。同じ語が複数の項目に入ることがあります。</p>
  </section>;
}

export function Parent({ save, photos, onSettings, onWake, onExtra, onSleep, migrated, onClose, onAddPhoto, onRemovePhoto, onClearPhotos, photoError, cloud, onLevel, onPreset, workSets, onWorkSets }: {
  save: Save; photos: PhotoSlot[]; cloud?: ReactNode;
  workSets: boolean; onWorkSets: (enabled: boolean) => void;
  onSettings: (s: Partial<Settings>) => void; onWake: () => void; onExtra: () => void; onSleep: () => void; migrated: boolean; onClose: () => void;
  onAddPhoto: (file: File) => void; onRemovePhoto: (slot: number) => void; onClearPhotos: () => void; photoError?: string;
  onLevel?: (kind: GameKind, level: number) => void; onPreset?: (preset: LevelPreset) => void;
}) {
  const s = save.settings;
  const t = save.today;
  const file = useRef<HTMLInputElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const tabButtons = useRef<(HTMLButtonElement | null)[]>([]);
  const [tab, setTab] = useState<(typeof parentTabs)[number][0]>('records');
  const selectTab = (next: typeof tab) => {
    setTab(next);
    root.current?.scrollTo(0, 0);
  };
  const [confirmClear, setConfirmClear] = useState(false);
  const [packs, setPacks] = useState<{ready: number; total: number}>();
  useEffect(() => {
    if (!('caches' in window) || !('serviceWorker' in navigator)) return;
    let active = true;
    const read = () => void offlinePackStatus().then(status => { if (active) setPacks(status); }).catch(() => {});
    read();
    const timer = setInterval(read, 2000);
    return () => { active = false; clearInterval(timer); };
  }, []);
  const words = t.words.map((id) => wordById(id)).filter(Boolean);
  const counts = useMemo(() => [...new Set(t.counts)].sort(), [t.counts]);
  const label = s.nickname.trim() || 'いお';
  const minutesLeft = Math.ceil(remainingMs(save.playTime, s.timeLimit) / MINUTE);

  return (
    <div ref={root} className="parent screen" data-adult="" role="dialog" aria-label="保護者メニュー" data-testid="parent">
      <header className="p-head">
        <div>
          <p className="p-kicker">保護者メニュー　<span data-testid="app-version">v3.1.1</span></p>
          <h1><span data-testid="nickname">{label}</span> くんの きょう</h1>
        </div>
        <button type="button" className="p-close" onClick={onClose} data-testid="parent-close">とじる</button>
      </header>
      <div className="p-tabs" role="tablist" aria-label="保護者メニュー">
        {parentTabs.map(([id, name], i) => <button key={id} type="button" role="tab"
          ref={button => { tabButtons.current[i] = button; }}
          id={`parent-tab-${id}`} data-testid={`parent-tab-${id}`} aria-controls={`parent-panel-${id}`}
          aria-selected={tab === id} tabIndex={tab === id ? 0 : -1} onClick={() => selectTab(id)}
          onKeyDown={e => {
            const last = parentTabs.length - 1;
            const next = e.key === 'Home' ? 0 : e.key === 'End' ? last : e.key === 'ArrowLeft' ? (i + last) % parentTabs.length
              : e.key === 'ArrowRight' ? (i + 1) % parentTabs.length : undefined;
            if (next === undefined) return;
            e.preventDefault();
            selectTab(parentTabs[next][0]);
            tabButtons.current[next]?.focus();
          }}>{name}</button>)}
      </div>

      <div role="tabpanel" id="parent-panel-play" aria-labelledby="parent-tab-play" hidden={tab !== 'play'}>
        <section className="p-card" aria-label="あそぶ時間" data-testid="parent-timer">
          <h2>あそぶ時間</h2>
          {migrated && <p className="chip" data-testid="timer-migration">カプセルの回数から、あそぶ時間の設定に変わりました。</p>}
          <Choice<TimeLimit> name="time" value={s.timeLimit} options={[[10, '10ぷん'], [20, '20ぷん'], [30, '30ぷん'], [0, 'きめない']]} onChange={(v) => onSettings({ timeLimit: v })} />
          <p className="mut sm">{t.asleep ? 'おやすみ中' : s.timeLimit ? `あと 約${minutesLeft}分` : '時間の上限なし'}。子ども画面を表示している時間を数えます。</p>
          <div className="p-actions">
            <button type="button" className="p-main" onClick={onExtra} disabled={s.timeLimit === 0} data-testid="extra-time">＋5ふん</button>
            <button type="button" className="p-sub" onClick={onSleep} disabled={t.asleep} data-testid="sleep-now">いますぐ おやすみ</button>
            <button type="button" className="p-sub" onClick={onWake} data-testid="wake">おこす</button>
          </div>
        </section>

        <PlayBalance save={save} enabled={workSets} onChange={onWorkSets} />
        <section className="p-card p-levels" aria-label="あそびの段階" data-testid="parent-levels">
          <h2>あそびの段階</h2>
          <div className="p-presets">
            <button type="button" className={s.level === 'auto' ? 'on' : ''} aria-pressed={s.level === 'auto'} onClick={() => (onPreset ? onPreset('auto') : onSettings({ level: 'auto' }))} data-testid="level-auto">じどう（おすすめ）</button>
            <button type="button" onClick={() => onPreset?.('step')} data-testid="level-step">🚀 ステップアップ<small>Lv.2〜</small></button>
            <button type="button" onClick={() => onPreset?.('big')} data-testid="level-big">🌟 おにいちゃん<small>Lv.3〜4</small></button>
          </div>
          {s.level !== 'auto' && <p className="chip" data-testid="level-fixed">いまは全部を L{s.level} に固定しています。「じどう」か ＋／− で自動にもどります。</p>}
          <ul className="p-level-list">
            {(Object.keys(KIND_LABEL) as GameKind[]).map((k) => {
              const lv = effectiveLevel(k, save.zpd[k], s.level);
              const { min, max } = LEVEL_RANGE[k];
              return <li key={k} data-testid={`level-row-${k}`} data-level={lv}>
                <span className="p-level-name">{KIND_LABEL[k]}<small>{LEVEL_HINT[k][lv]}</small></span>
                <button type="button" className="p-step" aria-label={`${KIND_LABEL[k]}を1段下げる`} disabled={lv <= min} onClick={() => onLevel?.(k, lv - 1)} data-testid={`level-down-${k}`}>−</button>
                <b className="p-level-value" data-testid={`level-${k}`}>Lv.{lv}</b>
                <button type="button" className="p-step" aria-label={`${KIND_LABEL[k]}を1段上げる`} disabled={lv >= max} onClick={() => onLevel?.(k, lv + 1)} data-testid={`level-up-${k}`}>＋</button>
              </li>;
            })}
          </ul>
          <small className="mut">じどう：迷わずにできた回が4回つづくか、5回中4回になると、その日のうちでも1段上がります。手伝いが5回中4回になったら1段下がります。＋／−やまとめボタンで変えても「じどう」のまま、そこから続きます。</small>
        </section>
      </div>

      <div role="tabpanel" id="parent-panel-records" aria-labelledby="parent-tab-records" hidden={tab !== 'records'}>
        <CollectionProgress save={save} />
        {migrated && <p className="p-card sm" data-testid="timer-migration-summary">あそぶ時間の設定は「あそび・むずかしさ」で確認できます。</p>}
        <section className="p-card" aria-label="きょうの見守り">
          <h2>きょうの見守り</h2>
          <div className="p-stats">
            {(Object.keys(KIND_LABEL) as (keyof typeof KIND_LABEL)[]).map((k) => (
              <div key={k} className="p-stat"><b>{t.rounds?.[k] ?? 0}<small>問</small></b><span>{KIND_LABEL[k]}</span></div>
            ))}
            <div className="p-stat"><b>{t.prizes ?? 0}</b><span>カプセル</span></div>
          </div>
          <p className="p-row"><b>ふれたことば</b>{words.length ? words.map((w) => <span key={w!.id} className="chip">{w!.name}<small>{CATEGORY_LABEL[w!.cat]}</small></span>) : <span className="mut">まだありません</span>}</p>
          <p className="p-row"><b>かず</b>{counts.length ? counts.map((n) => <span key={n} className="chip">{n === 5 ? 'いつつ' : COUNT_WORDS[n - 1]} どうぞ</span>) : <span className="mut">まだありません</span>}</p>
          <p className="p-row"><b>みつけた</b><span className="chip">{t.found} かい</span></p>
          <div className="p-idea"><b>おうちで試すこと</b><p data-testid="home-idea">{homeIdea(save)}</p></div>
          <p className="mut sm">進み具合とあそびの記録はこの端末に保存します。家族クラウドに連携すると、あそびの回数と選び方の集計が家族専用サーバーに届きます。詳しい記録は保護者専用の「まなびの車窓」で確認できます。写真は端末内だけに保存します。</p>
          {save.history.length > 0 && (
            <details className="p-hist"><summary>これまで（{save.history.length}日）</summary>
              <ul>{[...save.history].reverse().map((d) => (
                <li key={d.day}>{d.day}：{KINDS.map(k => `${KIND_LABEL[k]} ${d.rounds?.[k] ?? 0}問`).join('・')}</li>
              ))}</ul>
            </details>
          )}
        </section>

      </div>

      <div role="tabpanel" id="parent-panel-settings" aria-labelledby="parent-tab-settings" hidden={tab !== 'settings'}>
        {cloud}

        <section className="p-card" aria-label="なかま写真スロット" data-testid="photo-slots">
          <h2>なかま写真スロット（{photos.length}/{SLOT_COUNT}）</h2>
          <p className="sm">ご家庭で撮った写真や、自作のイラストを登録すると、ひろばに「写真スタンド」として登場し、あそびの丸いバッジにもなります。</p>
          <ul className="sm p-notes">
            <li>写真は正方形に切り抜いて縮小・再保存し、位置情報などの付帯情報（EXIF）を消してから、この端末の IndexedDB にだけ保存します。</li>
            <li>写真は外部への送信・家族クラウドへの同期・バックアップ書き出しを一切しません。端末を替えたら、その端末で登録し直してください。</li>
            <li>画面の写真やスクリーンショットを SNS などに載せると家庭内の利用を超えてしまうので、控えてください。使ってよいか迷う素材は登録しないでください。</li>
          </ul>
          <div className="slots">
            {Array.from({ length: SLOT_COUNT }, (_, i) => {
              const p = photos.find((x) => x.slot === i);
              return (
                <div key={i} className={`slot${p ? ' filled' : ''}`} data-slot={i}>
                  {p ? (
                    <>
                      <img src={p.url} alt={`写真 ${i + 1}`} />
                      <button type="button" className="slot-del" onClick={() => onRemovePhoto(i)} data-testid={`slot-del-${i}`}>けす</button>
                    </>
                  ) : <span className="slot-empty">{i + 1}</span>}
                </div>
              );
            })}
          </div>
          <input ref={file} type="file" accept="image/*" hidden data-testid="photo-input"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) onAddPhoto(f); e.target.value = ''; }} />
          <div className="p-actions">
            <button type="button" className="p-main" disabled={photos.length >= SLOT_COUNT} onClick={() => file.current?.click()} data-testid="photo-add">写真をえらぶ</button>
            {photos.length > 0 && (confirmClear
              ? <button type="button" className="p-danger" onClick={() => { setConfirmClear(false); onClearPhotos(); }} data-testid="photo-clear-yes">本当にすべて消す</button>
              : <button type="button" className="p-sub" onClick={() => setConfirmClear(true)} data-testid="photo-clear">すべて消去</button>)}
          </div>
          {photoError && <p className="p-err" role="alert">{photoError}</p>}
        </section>

        <section className="p-card" aria-label="設定">
          <h2>設定</h2>
          <label className="p-field">保護者画面の呼び名
            <input type="text" maxLength={12} value={s.nickname} onChange={(e) => onSettings({ nickname: e.target.value })} data-testid="nickname-input" />
            <small className="mut">この端末の中だけに保存します（声で読み上げたり送信したりはしません）。</small>
          </label>
          <label className="p-field">音量
            <input type="range" min={0} max={1} step={0.05} value={s.volume} onChange={(e) => onSettings({ volume: Number(e.target.value) })} />
          </label>
          <div className="p-field">こえ<Choice name="voice" value={s.voice ? 1 : 0} options={[[1, 'ON'], [0, 'OFF']]} onChange={(v) => onSettings({ voice: v === 1 })} /></div>
          <div className="p-field">おんがく<Choice name="music" value={s.music ? 1 : 0} options={[[1, 'ON'], [0, 'OFF']]} onChange={(v) => onSettings({ music: v === 1 })} /></div>
          <div className="p-field">ひろばのにぎやかさ
            <Choice<Crowd> name="crowd" value={s.crowd} options={[[4, '4体'], [8, '8体'], [12, '12体']]} onChange={(v) => onSettings({ crowd: v })} />
          </div>
          <div className="p-field">おやすみの あとに出す絵
            <Choice<NextUp> name="nextUp" value={s.nextUp} options={[['none', 'なし'], ['bath', 'おふろ'], ['meal', 'ごはん'], ['bed', 'ねんね']]} onChange={(v) => onSettings({ nextUp: v })} />
          </div>
          <p className="sm mut">iPhone / iPad では「アクセスガイド」（設定 › アクセシビリティ）を併用すると、ホーム画面へ出てしまう事故を防げます。</p>
          <p className="sm mut">収録語彙 {WORDS.length} 語・キャラクターはすべてオリジナルです。</p>
        </section>

        {packs && <section className="p-card" aria-label="オフラインの音声">
          <h2>オフラインの音声</h2>
          <p className="sm">追加音声パックの準備 {packs.ready} / {packs.total}</p>
          <button type="button" className="p-main" disabled={packs.ready === packs.total} onClick={queueVoicePacks}>ぜんぶ保存</button>
        </section>}

        <footer className="p-credits" aria-label="音声クレジット" data-testid="voice-credits">
          <h2>音声クレジット</h2>
          <p className="sm mut">声はすべて事前に収録した合成音声です。おねえさんは AivisSpeech、なかまたちは VOICEVOX のキャラクターが担当しています。</p>
          <ul className="credit-list">
            {voiceCredits().map((c) => <li key={c}>{c}</li>)}
          </ul>
          <p className="sm mut">
            {ENGINE_CREDITS.map((e) => `${e.name}：${e.note}`).join(' ／ ')}
          </p>
        </footer>
      </div>
    </div>
  );
}

/** 長押しのあとに出る、大人向けの簡単な計算ゲート。 */
export function MathGate({ onPass, onCancel }: { onPass: () => void; onCancel: () => void }) {
  const make = () => {
    const a = 3 + Math.floor(Math.random() * 7);
    const b = 4 + Math.floor(Math.random() * 6);
    const ans = a + b;
    const opts = new Set([ans]);
    while (opts.size < 4) opts.add(ans + Math.floor(Math.random() * 9) - 4 || ans + 5);
    return { a, b, ans, opts: [...opts].sort((x, y) => x - y) };
  };
  const [q, setQ] = useState(make);
  return (
    <div className="gate screen" data-adult="" role="dialog" aria-label="保護者の確認" data-testid="math-gate">
      <div className="gate-box">
        <p>保護者の方へ：答えをえらんでください</p>
        <p className="gate-q" data-testid="gate-q" data-answer={q.ans}>{q.a} ＋ {q.b} ＝ ？</p>
        <div className="gate-opts">
          {q.opts.map((n) => (
            <button key={n} type="button" data-gate-opt={n} onClick={() => (n === q.ans ? onPass() : setQ(make()))}>{n}</button>
          ))}
        </div>
        <button type="button" className="p-sub" onClick={onCancel}>もどる</button>
      </div>
    </div>
  );
}
