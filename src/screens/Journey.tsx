import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { sound } from '../audio/sound';
import { bakeOrder, DOUGH_COLORS, matchRound, MATCH_NAMES, SHAPES, startWash, TOPPINGS, washStep, type Bread,
  type Journey, type JourneyAction, type MatchAxis, type Vehicle, type WashMode, type Zone } from '../logic/journey';
import type { DecoId } from '../logic/gacha';
import { guard, instantOk } from '../input/guard';
import { Bun, HouseIcon } from '../ui/art';
import { Friend } from '../ui/Friend';
import { Poke, Tap } from '../ui/Tap';
import { anim } from '../ui/fx';
import { useIdleAssist } from './useIdleAssist';

const shapes = ['まる', 'さんかく', 'しかく', 'ほし', 'つき', 'おはな'];
const toppings = ['いちご', 'ちょこ', 'ちーず', 'めろん', 'はちみつ', 'こけもも', 'くり', 'おいわい'];
const ingredients = ['🍓', '🍫', '🧀', '🍈', '🍯', '🫐', '🌰', '✨'];

export function BreadArt({ bread, baked = true }: { bread?: Bread; baked?: boolean }) {
  if (!bread) return <Bun />;
  return <span className={`bread-art shape-${bread.shape}${bread.color ? ` dough-${bread.color}` : ''}${baked ? ' baked' : ''}`} aria-hidden="true">
    <i /><i /><i />
    {bread.topping && <b>{ingredients[TOPPINGS.indexOf(bread.topping)]}</b>}
  </span>;
}

export function VehicleArt({ vehicle, muddy = 0 }: { vehicle: Vehicle; muddy?: number }) {
  return <svg viewBox="0 0 220 130" aria-hidden="true">
    <ellipse cx="110" cy="112" rx="102" ry="11" fill="#304033" opacity=".16" />
    <g transform={vehicle === 'truck' ? undefined : 'translate(220 0) scale(-1 1)'}>
    {vehicle === 'train' ? <>
      <path d="M13 94 29 77h21v22H13z" fill="#cc514d" />
      <rect x="30" y="48" width="95" height="49" rx="24" fill="#ae563d" />
      <rect x="48" y="39" width="14" height="42" rx="3" fill="#362e38" /><rect x="43" y="32" width="24" height="12" rx="4" fill="#362e38" />
      <rect x="108" y="36" width="50" height="64" rx="9" fill="#37897a" /><rect x="103" y="32" width="59" height="10" rx="5" fill="#2c5750" />
      <rect x="117" y="47" width="31" height="25" rx="8" fill="#bfedeb" />
      <path d="M158 89h16v8h-16z" fill="#51433d"/><rect x="169" y="63" width="42" height="36" rx="6" fill="#edb26c" />
      <path d="M171 74h38m-38 11h38" stroke="#c98952" strokeWidth="3" />
    </> : vehicle === 'airship' ? <>
      <path d="M61 77l15 27h66l22-27" fill="none" stroke="#774b66" strokeWidth="4"/>
      <path d="M66 91h89l-12 21H79z" fill="#c78455"/>
      <path d="M65 91h91" stroke="#ffd396" strokeWidth="6" strokeLinecap="round"/>
      <ellipse cx="105" cy="49" rx="87" ry="39" fill="#e98785"/>
      <ellipse cx="105" cy="49" rx="58" ry="39" fill="#f3ae9a"/>
      <ellipse cx="105" cy="49" rx="29" ry="39" fill="#ffd998"/>
      <path d="M163 46l32-21 6 23-6 20z" fill="#b7a1d9"/>
      <circle cx="182" cy="84" r="5" fill="#8b5970"/>
      <path d="M182 72v24m-10-18 20 12" stroke="#ffd998" strokeWidth="3" strokeLinecap="round"/>
    </> : <>
      <rect x="15" y="71" width="191" height="29" rx="9" fill="#cf7444"/>
      <path d="M19 74V45q0-8 9-8h68q7 0 7 8v39H20z" fill="#ffac54" />
      <path d="M103 85V53h71l28 25v12z" fill="#e77546" /><path d="M120 58h48l17 18h-65z" fill="#c5eff5" />
      <path d="M24 47h73m-73 15h73" stroke="#ffcf8b" strokeWidth="5" strokeLinecap="round"/>
      <rect x="190" y="81" width="18" height="10" rx="4" fill="#fff2bd"/>
    </>}
    {(vehicle === 'train' ? [48, 100, 139, 190] : vehicle === 'truck' ? [54, 168] : []).map(x =>
      <g key={x}><circle cx={x} cy="99" r="16" fill="#343d49"/><circle cx={x} cy="99" r="8" fill="#c4ced2"/></g>)}
    </g>
    {Array.from({ length: Math.ceil(muddy * 10) }, (_, i) =>
      <ellipse key={i} cx={35 + i * 16} cy={65 + i % 3 * 10} rx={7 + i % 6} ry="6" fill="#88604b"/>)}
  </svg>;
}

export function StopButtons({ zone, basket, earnedCapsule, onKitchen, onBoard }: {
  zone: Zone; basket: Bread[]; earnedCapsule: boolean; onKitchen: () => void; onBoard: (vehicle: Vehicle) => void;
}) {
  const invite = basket.length > 0 && !earnedCapsule;
  return <div className="stop-buttons">
    {zone === 'plaza' && <Tap instant className="stop-btn" label="ぱんづくり" data-testid="go-bake" onTap={onKitchen}><Bun /></Tap>}
    <Tap className={`stop-btn${invite && zone !== 'forest' ? ' invite' : ''}`} label={zone === 'forest' ? 'きしゃで かえる' : 'もりの えきゆき'} data-testid="go-train" onTap={() => onBoard('train')}><VehicleArt vehicle="train" /></Tap>
    <Tap className={`stop-btn${invite && zone === 'forest' ? ' invite' : ''}`} label={zone === 'harbor' ? 'とらっくで かえる' : 'うみべの みなとゆき'} data-testid="go-truck" onTap={() => onBoard('truck')}><VehicleArt vehicle="truck" /></Tap>
    <Tap className={`stop-btn${invite && zone === 'harbor' ? ' invite' : ''}`} label={zone === 'camp' ? 'ひこうせんで かえる' : 'ほしぞら きゃんぷゆき'}
      data-testid="go-airship" onTap={() => onBoard('airship')}><VehicleArt vehicle="airship" /></Tap>
    {basket.length > 0 && <Poke className="bread-basket" data-testid="bread-basket">{basket.map((bread, i) => <BreadArt key={i} bread={bread} />)}</Poke>}
  </div>;
}

type KitchenState = Extract<Journey, { stage: 'knead' | 'top' | 'oven' | 'baked' }>;
export function Kitchen({ state, level, visit, act, assist, close, unlocked }: {
  state: KitchenState; unlocked: readonly DecoId[]; level: number; visit: number; act: (a: JourneyAction) => void; assist: boolean; close: () => void;
}) {
  const stage = state.stage;
  const request = bakeOrder(level, visit);
  useEffect(() => {
    if (stage === 'knead') void sound.say(['bake.knead']);
    if (stage === 'top') void sound.say(['bake.top']);
    if (stage === 'baked') void sound.say(['bake.done'], 'sparkle');
    if (stage !== 'oven') return;
    const timer = setTimeout(() => act({ type: 'baked' }), 1600);
    return () => clearTimeout(timer);
  }, [stage, act]);
  useIdleAssist(assist, () => { if (stage !== 'oven') close(); });
  const shapeItems = SHAPES.map((shape, i) => ({ shape, i })).filter(({ shape, i }) => i < 3 || unlocked.includes(`${shape}-pan`));
  const toppingItems = TOPPINGS.map((topping, i) => ({ topping, i })).filter(({ topping, i }) => i < 4 || unlocked.includes(topping));
  return <section className="screen adventure kitchen" data-testid="kitchen" data-stage={stage}>
    <div className="kitchen-wall" aria-hidden="true"><i/><i/><i/></div>
    <div className="worktable">
      <div className="oven-frame" data-stage={stage}><i/><i/><i/></div>
      {stage === 'knead' && <Tap instant className="adventure-action dough" label="きじを こねる" data-testid="knead" onTap={() => act({ type: 'knead' })}>
        <span className="dough-ball" style={{ '--presses': state.presses } as CSSProperties} />
      </Tap>}
      {stage === 'top' && level >= 2 && <div className="bake-request" aria-label="なかまの おねがい">
        <Friend k="rabbit" size={72} /><Poke><BreadArt bread={request} /></Poke>
      </div>}
      {stage === 'top' && <div className="pan-work">
        <div className="ingredient-row shape-row" data-n={shapeItems.length} style={{ '--n': shapeItems.length } as CSSProperties}>
          {shapeItems.map(({ shape, i }) => <Tap instant key={shape} className="ingredient" label={shapes[i]} data-testid={`shape-${shape}`} onTap={() => act({ type: 'shape', shape })}><BreadArt bread={{ shape }} baked={false} /></Tap>)}
        </div>
        <Poke className="proofing-board" data-testid="proofing-bread"><BreadArt bread={state.bread} baked={false} /></Poke>
        <div className="dough-colors">
          {DOUGH_COLORS.map((color, i) => <Tap instant key={color} className={`dough-color dough-${color}`}
            label={['きいろい きじ', 'ぴんくの きじ', 'みどりの きじ'][i]}
            data-testid={`dough-${color}`} onTap={() => act({ type: 'color', color })}><span aria-hidden="true" /></Tap>)}
        </div>
        <div className="ingredient-row topping-row" data-n={toppingItems.length} style={{ '--n': toppingItems.length } as CSSProperties}>
          {toppingItems.map(({ topping, i }) => <Tap instant key={topping} className="ingredient" label={toppings[i]} data-testid={`top-${topping}`} onTap={() => {
            void sound.say([i < 4 ? `word.w_${topping}.name` : `deco.${topping}`], 'pop');
            act({ type: 'topping', topping });
          }}><span className="emoji" aria-hidden="true">{ingredients[i]}</span></Tap>)}
        </div>
        <Tap instant className="adventure-action oven-action" data-testid="bake-oven" label="かまどで やく" onTap={() => act({ type: 'oven' })}><span className="emoji" aria-hidden="true">🔥</span></Tap>
      </div>}
      {stage === 'oven' && <Poke className="oven-bread oven"><BreadArt bread={state.bread} /></Poke>}
      {stage === 'baked' && <Tap instant className="oven-bread baked" label="やきたて ぱん" data-testid="baked-bread" onTap={close}><BreadArt bread={state.bread} /></Tap>}
    </div>
    {stage === 'baked' && <Tap instant className="adventure-action oven-action basket-action invite" data-testid="bake-done" label="かごに いれる" onTap={close}><span className="emoji" aria-hidden="true">🧺</span></Tap>}
    {stage !== 'oven' && stage !== 'baked' && <HomeExit close={close} />}
  </section>;
}

export type RideState = Extract<Journey, { vehicle: Vehicle }>;
export function Ride({ state, act, assist, close, deliver }: {
  state: RideState; act: (a: JourneyAction) => void; assist: boolean; close: () => void; deliver: () => void;
}) {
  const { stage, to, vehicle, cargo } = state;
  const train = vehicle === 'train';
  const airship = vehicle === 'airship';
  const [crossing, setCrossing] = useState(false);
  useEffect(() => {
    if (stage === 'load') void sound.say(['ride.load']);
    if (stage === 'arrived') void sound.say([...(to === 'camp' ? ['ride.camp-arrive'] : []), cargo ? 'ride.arrive' : 'ride.visit']);
    if (stage !== 'travel') return;
    void sound.say([`ride.${to}`], train ? 'steam' : airship ? 'chime' : 'engine');
    const timer = setTimeout(() => act({ type: 'arrived' }), 20_000);
    const engine = setInterval(() => sound.effect(train ? 'rail' : airship ? 'propeller' : 'engine'), 2100);
    return () => { clearTimeout(timer); clearInterval(engine); };
  }, [stage, act, to, train, airship, cargo]);
  useIdleAssist(assist, () => {
    if (stage === 'arrived') deliver();
    if (stage === 'load' || stage === 'ready') close();
  });
  return <section className={`screen adventure route route-${to}`} data-testid="ride" data-stage={stage} data-vehicle={vehicle}>
    <div className="route-sun" /><div className="route-hills" />
    {to === 'forest' && <div className="route-trees" aria-hidden="true">
      {Array.from({ length: 7 }, (_, i) => <i key={i} style={{ '--i': i } as CSSProperties} />)}
    </div>}
    <div className="route-lane" />
    {stage === 'arrived' && <div className="route-friend"><Friend size={156} k={to === 'forest' ? 'deer' : to === 'harbor' ? 'seal' : to === 'camp' ? 'wolf' : 'bear'} /></div>}
    <div className="route-vehicle"><VehicleArt vehicle={vehicle} />{cargo && stage !== 'load' && <Poke className="vehicle-load"><BreadArt bread={cargo} /></Poke>}</div>
    {stage === 'load' && <Tap instant className="adventure-action route-action invite" label="ぱんを のせる" data-testid="ride-load" onTap={() => act({ type: 'loaded' })}><BreadArt bread={cargo} /></Tap>}
    {stage === 'ready' && <Tap instant className="adventure-action route-action invite" label="しゅっぱつ" data-testid="ride-depart" onTap={() => act({ type: 'depart' })}><VehicleArt vehicle={vehicle} /></Tap>}
    {stage === 'travel' && <div className="route-controls">
      <Tap instant className="adventure-action" label={train ? 'きてき' : airship ? 'べる' : 'くらくしょん'} data-testid="ride-horn" onTap={() => { sound.effect(train ? 'steam' : airship ? 'chime' : 'horn'); act({ type: 'signal' }); }}><span className="emoji" aria-hidden="true">📯</span></Tap>
      <Tap instant className="adventure-action" label={train ? 'ふみきり' : airship ? 'ぷろぺら' : 'みちの おと'} data-testid="ride-crossing" onTap={() => {
        setCrossing(v => !v);
        sound.effect(train ? 'crossing' : airship ? 'propeller' : 'engine');
        act({ type: 'signal' });
      }}><span className="emoji" aria-hidden="true">{crossing ? '🟡' : train ? '🚧' : airship ? '☁️' : '🛣️'}</span></Tap>
    </div>}
    {stage === 'arrived' && <Tap instant className="adventure-action route-action invite" label={cargo ? 'ぱんを どうぞ' : 'おりる'} data-testid="ride-deliver" onTap={deliver}>
      {cargo ? <BreadArt bread={cargo} /> : <HouseIcon />}
    </Tap>}
    {(stage === 'load' || stage === 'ready') && <HomeExit close={close} />}
  </section>;
}

function MatchPiece({ axis, index }: { axis: MatchAxis; index: number }) {
  return axis === 'shape' ? <BreadArt bread={{ shape: SHAPES[index] }} /> :
    axis === 'size' ? <span aria-hidden="true" className={`match-size size-${index}`}><Bun /></span> :
      <span aria-hidden="true" className={`macaron macaron-${index}`} />;
}

export function MatchGame({ level, round, assist, done }: { level: number; round: number; assist: boolean; done: (firstTry?: boolean) => void }) {
  const { axis, count, target } = matchRound(level, round);
  const [helps, setHelps] = useState(0);
  const [landed, setLanded] = useState(false);
  const missed = useRef(0);
  const assistedRound = useRef(false);
  const busy = useRef(false);
  const root = useRef<HTMLElement>(null);
  const finish = useRef(done);
  finish.current = done;
  useEffect(() => { void sound.say(['match.start']); }, []);
  useEffect(() => {
    if (!landed) return;
    const timer = setTimeout(() => finish.current(assistedRound.current ? undefined : missed.current === 0), 1100);
    return () => clearTimeout(timer);
  }, [landed]);
  const choose = (index: number, assisted = false) => {
    if (busy.current) return;
    if (index !== target) {
      missed.current++;
      setHelps(missed.current);
      anim(root.current?.querySelector(`[data-option="${index}"]`) ?? null, 'wobble');
      const colors = ['red', 'blue', 'yellow', 'green'];
      void sound.say(axis === 'color' ? [`word.w_${colors[index]}.that`, `word.w_${colors[target]}.here`] : ['match.help']);
      return;
    }
    assistedRound.current = assisted;
    busy.current = true;
    setLanded(true);
    void sound.say(['match.done'], 'sparkle');
  };
  useIdleAssist(assist, () => choose(target, true));
  const drag = useRef<{x: number; y: number} | null>(null);
  return <section ref={root} className="screen adventure matching" data-testid="game-match" data-axis={axis}>
    {!landed && <div className="match-sample" data-testid="match-sample" data-target={target}
      onPointerDown={e => {
        if (drag.current || !instantOk(e.clientX, e.clientY)) return;
        sound.unlock();
        sound.effect('puni');
        drag.current = { x: e.clientX, y: e.clientY };
        try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      }} onPointerMove={e => {
        if (!drag.current) return;
        e.currentTarget.style.transform = `translate(${e.clientX - drag.current.x}px, ${e.clientY - drag.current.y}px)`;
      }} onPointerUp={e => {
        if (!drag.current) return;
        drag.current = null;
        e.currentTarget.style.transform = '';
        // a deliberate carry onto a tray counts even with a hand resting on the edge
        const item = document.elementsFromPoint(e.clientX, e.clientY).map(el => el.closest<HTMLElement>('[data-option]')).find(Boolean);
        if (item) choose(Number(item.dataset.option));
      }} onPointerCancel={e => { drag.current = null; e.currentTarget.style.transform = ''; }}>
      <MatchPiece axis={axis} index={target} />
    </div>}
    <div className="match-options">{Array.from({ length: count }, (_, i) =>
      <Tap key={i} instant squish={false} quiet className={`match-tray${helps >= 2 ? i === target ? ' invite' : ' faded' : ''}${landed && i === target ? ' matched' : ''}`}
        data-option={i} label={MATCH_NAMES[axis][i]} onTap={() => choose(i)} disabled={landed || (helps >= 2 && i !== target)}>
        <MatchPiece axis={axis} index={i} />
      </Tap>)}</div>
  </section>;
}

export function WashGame({ level, index, assist, done }: { level: number; index: number; assist: boolean; done: (firstTry?: boolean) => void }) {
  const [mode, setMode] = useState<WashMode>(['truck', 'hands', 'toys'][index % (level === 0 ? 1 : 3)] as WashMode);
  const [state, setState] = useState(() => startWash(mode));
  const live = useRef(state);
  const drag = useRef<{x: number; y: number; moved: boolean} | null>(null);
  const finish = useRef(done);
  const sorted = useRef(false);
  const helped = useRef(false);
  const [hint, setHint] = useState(false);
  finish.current = done;
  useEffect(() => {
    const id = { scrub: 'start', rinse: 'rinse', dry: 'dry', tidy: 'tidy', done: 'done' }[state.phase];
    void sound.say([`wash.${id}`], state.phase === 'done' ? 'sparkle' : undefined);
    if (state.phase !== 'done') return;
    const timer = setTimeout(() => finish.current(sorted.current ? !helped.current : undefined), 1150);
    return () => clearTimeout(timer);
  }, [state.phase, mode]);
  const step = (n: number) => {
    const current = live.current;
    const next = washStep(mode, current, n);
    if (next === current) return;
    live.current = next;
    setState(next);
    if (current.phase === next.phase) sound.effect(next.phase === 'rinse' ? 'whoosh' : 'puni');
  };
  useIdleAssist(assist, () => { sorted.current = false; step(8); });
  const select = (option: WashMode) => {
    if (live.current.amount || (live.current.phase !== 'scrub' && live.current.phase !== 'tidy')) return;
    setMode(option);
    setHint(false);
    sorted.current = false;
    helped.current = false;
    live.current = startWash(option);
    setState(live.current);
  };
  const sort = (box: number) => {
    if (box !== live.current.amount % 2) {
      helped.current = true;
      setHint(true);
      void sound.say(['match.help']);
      return;
    }
    sorted.current = true;
    setHint(false);
    step(1);
  };
  const brush = state.phase === 'scrub' ? '🧽' : state.phase === 'rinse' ? '🚿' : state.phase === 'dry' ? '🧻' : '✨';
  const mud = state.phase === 'scrub' ? 1 - state.amount / 10 : state.phase === 'rinse' ? (8 - state.amount) / 36 : 0;
  return <section className="screen adventure washing" data-testid="game-wash" data-phase={state.phase} data-mode={mode}>
    <div className="wash-picker">
      <Tap className="ingredient" label="せんしゃ" data-testid="wash-truck" onTap={() => select('truck')}><VehicleArt vehicle="truck" /></Tap>
      <Tap className="ingredient" label="てあらい" data-testid="wash-hands" onTap={() => select('hands')}><span aria-hidden="true" className="emoji">👐</span></Tap>
      <Tap className="ingredient" label="おかたづけ" data-testid="wash-toys" onTap={() => select('toys')}><span aria-hidden="true" className="emoji">🧸</span></Tap>
    </div>
    {mode === 'toys' && level >= 1 && state.phase === 'tidy' ? <div className="toy-sort" aria-label="おもちゃを はこへ">
      <span className="emoji sort-toy" aria-hidden="true">{['🧸','🚗','🧸'][state.amount]}</span>
      {[0,1].map((box) => <Tap key={box} quiet className={`adventure-action${hint && box === state.amount % 2 ? ' invite' : ''}`}
        label={box === 0 ? 'ぬいぐるみの はこ' : 'くるまの はこ'} onTap={() => sort(box)}><span className="emoji" aria-hidden="true">{box === 0 ? '🧸' : '🚗'}</span></Tap>)}
    </div> : <button type="button" className="wash-target" disabled={state.phase === 'done'} aria-label={state.phase === 'tidy' ? 'はこへ ぽん' : 'ごしごし'} data-testid="wash-target"
      onPointerDown={e => { if (e.isPrimary) { drag.current = { x: e.clientX, y: e.clientY, moved: false }; e.currentTarget.setPointerCapture(e.pointerId); } }}
      onPointerMove={e => {
        if (!drag.current || !e.isPrimary || !guard.allow(performance.now()) || state.phase === 'tidy') return;
        if (Math.hypot(e.clientX - drag.current.x, e.clientY - drag.current.y) < 15) return;
        Object.assign(drag.current, { x: e.clientX, y: e.clientY, moved: true });
        step(1);
      }} onPointerCancel={() => { drag.current = null; }} onClick={() => {
        if (!drag.current?.moved && guard.allow(performance.now())) step(state.phase === 'tidy' ? 1 : 2);
        drag.current = null;
      }}>
      {mode === 'truck' ? <VehicleArt vehicle="truck" muddy={mud} /> : <span aria-hidden="true" className="emoji wash-picture">{mode === 'hands' ? '👐' : '🧺'}</span>}
      {mode !== 'toys' && state.phase !== 'done' && <div className="foam" aria-hidden="true">
        {Array.from({ length: state.phase === 'scrub' ? state.amount : state.phase === 'rinse' ? 8 - state.amount : 0 }, (_, i) => <i key={i} style={{ '--i': i } as CSSProperties} />)}
      </div>}
      <span className="wash-tool emoji" aria-hidden="true">{mode === 'toys' && state.phase !== 'done' ? ['🧸', '🚗', '🪀'][state.amount] : brush}</span>
    </button>}
  </section>;
}

function HomeExit({ close }: { close: () => void }) {
  return <Tap className="adventure-exit" label="ひろばへ もどる" data-testid="journey-back" onTap={close}><HouseIcon /></Tap>;
}

export const arrivalGames = (zone: Zone) => zone === 'forest' ? ['peek', 'match', 'word'] as const :
  zone === 'harbor' ? ['wash', 'match', 'feed'] as const : zone === 'camp' ? ['music', 'peek', 'word'] as const : ['word', 'feed', 'peek'] as const;
