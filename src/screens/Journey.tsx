import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { cues } from '../audio/lines';
import { sound } from '../audio/sound';
import { ARRIVAL_GUEST, bakeOrder, COMBO_NAMES, DOUGH_COLORS, matchRound, MATCH_NAMES, orderMatched, packRound, samePiece, SHAPES, SORT_BOXES, sortRound, startWash, TOPPINGS, washStep, type Bread,
  type ComboPiece, type Journey, type JourneyAction, type MatchAxis, type Vehicle, type WashMode, type Zone } from '../logic/journey';
import { wordById } from '../logic/catalog';
import type { DecoId } from '../logic/gacha';
import { guard, instantOk } from '../input/guard';
import { Bun, HouseIcon, PickupIcon } from '../ui/art';
import { Friend } from '../ui/Friend';
import { Poke, Tap } from '../ui/Tap';
import { anim } from '../ui/fx';
import { useIdleAssist } from './useIdleAssist';
import { useResult } from './useResult';
import { CoupleCars } from './OlderSteps';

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
    {zone === 'plaza' && <Tap instant className="stop-btn" label="ぱんづくり" data-testid="go-bake" onTap={onKitchen}><PickupIcon play="bake" /></Tap>}
    <Tap className={`stop-btn${invite && zone !== 'forest' ? ' invite' : ''}`} label={zone === 'forest' ? 'きしゃで かえる' : 'もりの えきゆき'} data-testid="go-train" onTap={() => onBoard('train')}><VehicleArt vehicle="train" /></Tap>
    <Tap className={`stop-btn${invite && zone === 'forest' ? ' invite' : ''}`} label={zone === 'harbor' ? 'とらっくで かえる' : 'うみべの みなとゆき'} data-testid="go-truck" onTap={() => onBoard('truck')}><VehicleArt vehicle="truck" /></Tap>
    <Tap className={`stop-btn${invite && zone === 'harbor' ? ' invite' : ''}`} label={zone === 'camp' ? 'ひこうせんで かえる' : 'ほしぞら きゃんぷゆき'}
      data-testid="go-airship" onTap={() => onBoard('airship')}><VehicleArt vehicle="airship" /></Tap>
    {basket.length > 0 && <Poke className="bread-basket" data-testid="bread-basket">{basket.map((bread, i) => <BreadArt key={i} bread={bread} />)}</Poke>}
  </div>;
}

type KitchenState = Extract<Journey, { stage: 'knead' | 'top' | 'oven' | 'baked' }>;
export function bakingToppings(unlocked: readonly DecoId[]) {
  return TOPPINGS.filter((topping, i) => i < 4 || unlocked.includes(topping));
}

function fingerPoint(e: PointerEvent) {
  const rect = e.currentTarget.getBoundingClientRect();
  return {
    x: Math.max(0, Math.min(100, (e.clientX - rect.left) / rect.width * 100)),
    y: Math.max(0, Math.min(100, (e.clientY - rect.top) / rect.height * 100)),
  };
}

export function Kitchen({ state, level, visit, act, assist, close, unlocked, guest = 'rabbit', onServe, onDeliver }: {
  state: KitchenState; unlocked: readonly DecoId[]; level: number; visit: number; act: (a: JourneyAction) => void; assist: boolean; close: () => void;
  guest?: string; onServe?: () => void; onDeliver?: () => void;
}) {
  const stage = state.stage;
  // the order is fixed for this bake (baking it counts a visit and may raise the level)
  const [request] = useState(() => bakeOrder(level, visit, bakingToppings(unlocked)));
  const [orderLevel] = useState(level);
  const [stretch, setStretch] = useState<{ x: number; y: number }>();
  const result = useResult();
  const kneading = useRef<number | undefined>(undefined);
  const stopKneading = (e: PointerEvent) => {
    if (kneading.current !== e.pointerId) return;
    kneading.current = undefined;
    setStretch(undefined);
  };
  const matched = stage === 'baked' && orderLevel >= 2 && orderMatched(orderLevel, state.bread, request);
  useEffect(() => {
    if (stage === 'knead') void sound.say(['bake.knead']);
    if (stage === 'top') void sound.say(['bake.top']);
    // just like the order: ぴったんこ! (anything else is simply a lovely bread too)
    if (stage === 'baked') void sound.say(matched ? ['praise.pittanko', 'bake.done'] : ['bake.done'], 'sparkle');
    if (stage !== 'oven') return;
    result.start(1600, () => act({ type: 'baked' }));
    return result.stop;
  }, [stage, act, matched]);
  useIdleAssist(assist, () => { if (stage !== 'oven') close(); });
  const shapeItems = SHAPES.map((shape, i) => ({ shape, i })).filter(({ shape, i }) => i < 3 || unlocked.includes(`${shape}-pan`));
  const toppingItems = TOPPINGS.map((topping, i) => ({ topping, i })).filter(({ topping, i }) => i < 4 || unlocked.includes(topping));
  const arrangingThree = stage === 'top' && orderLevel >= 4;
  const orderCard = (stage === 'top' || matched) && orderLevel >= 2 && <div className={`bake-request${orderLevel >= 3 ? ' big' : ''}${matched ? ' matched' : ''}`}
    aria-label="なかまの おねがい" data-testid="bake-request" data-level={orderLevel}>
    <Friend k={guest} size={72} /><Poke><BreadArt bread={request} /></Poke>
  </div>;
  return <section className="screen adventure kitchen" data-testid="kitchen" data-stage={stage}
    onPointerDownCapture={e => result.poke(e, e.currentTarget.querySelector('.oven-frame'))}>
    <div className="kitchen-wall" aria-hidden="true"><i/><i/><i/></div>
    <div className={`worktable${arrangingThree ? ' order-four' : ''}`}>
      <div className="oven-frame" data-stage={stage}><i/><i/><i/></div>
      {stage === 'knead' && <div className="dough-follow" onPointerMove={e => {
        if (kneading.current === e.pointerId && guard.isActive(e.pointerId)) setStretch(fingerPoint(e));
      }} onPointerDown={e => {
        if (e.button !== 0 || !instantOk(e.clientX, e.clientY) ||
          (kneading.current !== undefined && kneading.current !== e.pointerId && guard.isActive(kneading.current))) return;
        kneading.current = e.pointerId;
        setStretch(fingerPoint(e));
      }} onPointerUp={stopKneading} onPointerCancel={stopKneading} onLostPointerCapture={stopKneading}>
        <Tap instant className="adventure-action dough" label="きじを こねる" data-testid="knead" onTap={() => act({ type: 'knead' })}>
          <span className="dough-ball" style={{ '--presses': state.presses,
            '--dx': `${((stretch?.x ?? 50) - 50) * .38}px`,
            '--dy': `${((stretch?.y ?? 50) - 50) * .38}px` } as CSSProperties} />
        </Tap>
      </div>}
      {!arrangingThree && orderCard}
      {stage === 'top' && <div className="pan-work">
        {arrangingThree && orderCard}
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
      {stage === 'baked' && <Tap instant className={`oven-bread baked${matched ? ' matched' : ''}`} label="やきたて ぱん" data-testid="baked-bread" onTap={close}><BreadArt bread={state.bread} /></Tap>}
    </div>
    {stage === 'baked' && <div className="bake-destinations">
      {onServe && <Tap instant className="adventure-action" data-testid="bake-serve" label="ぱんを どうぞ" onTap={onServe}>
        <Friend k={guest} size={76} className="open" />
      </Tap>}
      <Tap instant className="adventure-action basket-action" data-testid="bake-done" label="かごに いれる" onTap={close}><span className="emoji" aria-hidden="true">🧺</span></Tap>
      {onDeliver && <Tap instant className="adventure-action" data-testid="bake-deliver" label="のりもので おとどけ" onTap={onDeliver}>
        <VehicleArt vehicle="truck" />
      </Tap>}
    </div>}
  </section>;
}

export function Munch({ bread, guest, done }: { bread?: Bread; guest: string; done: () => void }) {
  const finish = useRef(done);
  finish.current = done;
  const [happy, setHappy] = useState(false);
  const result = useResult();
  useEffect(() => {
    void sound.say(cues.bite(guest, 1, true), 'chomp');
    const smile = setTimeout(() => {
      setHappy(true);
      void sound.say(cues.fed(guest, false), 'sparkle');
    }, 1200);
    result.start(1850, () => finish.current());
    return () => { clearTimeout(smile); result.stop(); };
  }, [guest]);
  return <div className="munch-touch" onPointerDownCapture={e => result.poke(e, e.currentTarget.querySelector('.friend'))}>
    <div className="munch-scene" data-testid="bread-munch" data-happy={happy}>
    <Friend k={guest} size={164} className={happy ? 'munch-happy' : 'munch-chew'} />
    {!happy && <span className="munch-bread"><BreadArt bread={bread} /></span>}
    {happy && <span className="emoji munch-spark" aria-hidden="true">✨</span>}
    </div>
  </div>;
}

export type RideState = Extract<Journey, { vehicle: Vehicle }>;
const routeFinds = {
  train: ['bird', 'cloud', 'butterfly'],
  truck: ['gull', 'cloud', 'fish'],
  airship: ['star', 'cloud', 'moon'],
} as const;
const sceneryNames = { bird: 'ことり', gull: 'かもめ', cloud: 'くも', butterfly: 'ちょうちょ', fish: 'さかな', star: 'ほし', moon: 'おつきさま' };

function SceneryArt({ item }: { item: keyof typeof sceneryNames }) {
  return <svg viewBox="0 0 120 92" aria-hidden="true">
    {item === 'cloud' && <path d="M23 68a15 15 0 0 1-4-29q5-9 17-9a24 24 0 0 1 46-1q23-1 27 17 6 22-18 22Z" fill="#fff5df" stroke="#82b0c0" strokeWidth="4" />}
    {item === 'fish' && <>
      <path d="M80 48 106 32v34L80 55C67 80 25 75 13 51q13-28 43-23 14 2 24 20Z" fill="#f5a369" stroke="#a96352" strokeWidth="4" />
      <path d="M50 63q13 3 20-9-11-4-20-2Z" fill="#f9ca88" />
      <circle cx="31" cy="46" r="4" fill="#5a4350" />
    </>}
    {(item === 'bird' || item === 'gull') && <>
      <path d="m22 53-13-15 25 4q15-12 33-5 5-23 25-17 12 4 13 17l12 5-16 8q-11 26-45 24-24-1-34-21Z"
        fill={item === 'bird' ? '#f0bf6d' : '#fff2dc'} stroke="#806b81" strokeWidth="4" strokeLinejoin="round" />
      <path d="M77 50Q56 74 30 43q34-10 47 7Z" fill={item === 'bird' ? '#dd8e64' : '#9ba9c7'} />
      <circle cx="94" cy="34" r="4" fill="#50445a" />
    </>}
    {item === 'butterfly' && <>
      <path d="M60 46Q37 7 18 22 1 39 35 53q-19 23 0 25 15 1 25-22 10 23 25 22 19-2 0-25 34-14 17-31-19-15-42 24Z" fill="#efb0d2" stroke="#ad6d9e" strokeWidth="4" />
      <path d="M60 40v26m0-28-8-9m8 9 8-9" stroke="#75496e" strokeWidth="4" strokeLinecap="round" />
    </>}
    {item === 'star' && <path d="m60 8 13 24 28 5-20 20 3 28-24-12-24 12 3-28-20-20 28-5Z" fill="#ffe79a" stroke="#f5bc77" strokeWidth="4" strokeLinejoin="round" />}
    {item === 'moon' && <path d="M75 11Q54 28 65 49q10 19 36 13A40 40 0 1 1 75 11Z" fill="#fff1b5" stroke="#e6b87b" strokeWidth="4" />}
  </svg>;
}

function RouteScenery({ vehicle }: { vehicle: Vehicle }) {
  const root = useRef<HTMLDivElement>(null);
  return <div className="route-scenery" ref={root}>
    {routeFinds[vehicle].map((item, i) => <Tap key={item} instant quiet className={`scenery-find scenery-${item}`}
      data-testid={`scenery-${i}`} label={sceneryNames[item]} onTap={() => {
        anim(root.current?.querySelector(`.scenery-${item} svg`) ?? null, 'scenery-react');
        sound.effect(item === 'star' || item === 'moon' ? 'sparkle' : item === 'fish' ? 'pop' : 'flutter');
      }}><SceneryArt item={item} /></Tap>)}
  </div>;
}

export function Ride({ state, act, assist, close, deliver, level = 1, seed = 0, travelMs = 20_000, munching = false, onMunched = () => {} }: {
  state: RideState; act: (a: JourneyAction) => void; assist: boolean; close: () => void; deliver: () => void; level?: number; seed?: number; travelMs?: number; munching?: boolean; onMunched?: () => void;
}) {
  const { stage, to, vehicle, cargo } = state;
  const train = vehicle === 'train';
  const airship = vehicle === 'airship';
  const [crossing, setCrossing] = useState(false);
  const packing = stage === 'ready' && level >= 3 && !state.packed;
  useEffect(() => {
    if (stage === 'load') void sound.say(['ride.load']);
    if (stage === 'arrived') void sound.say([...(to === 'camp' ? ['ride.camp-arrive'] : []), cargo ? 'ride.arrive' : 'ride.visit']);
    if (stage !== 'travel') return;
    void sound.say([`ride.${to}`], train ? 'steam' : airship ? 'chime' : 'engine');
    const timer = setTimeout(() => act({ type: 'arrived' }), travelMs);
    const engine = setInterval(() => sound.effect(train ? 'rail' : airship ? 'propeller' : 'engine'), 2100);
    return () => { clearTimeout(timer); clearInterval(engine); };
  }, [stage, act, to, train, airship, cargo, travelMs]);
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
    {stage === 'travel' && <RouteScenery vehicle={vehicle} />}
    {munching && <Munch bread={cargo} guest={ARRIVAL_GUEST[to]} done={onMunched} />}
    {stage === 'arrived' && !munching && <div className="route-friend"><Friend size={156} k={ARRIVAL_GUEST[to]} /></div>}
    <div className="route-vehicle"><VehicleArt vehicle={vehicle} />{cargo && stage !== 'load' && !munching && <Poke className="vehicle-load"><BreadArt bread={cargo} /></Poke>}</div>
    {stage === 'load' && <Tap instant className="adventure-action route-action invite" label="ぱんを のせる" data-testid="ride-load" onTap={() => act({ type: 'loaded' })}><BreadArt bread={cargo} /></Tap>}
    {stage === 'ready' && !packing && <Tap instant className="adventure-action route-action invite" label="しゅっぱつ" data-testid="ride-depart" onTap={() => act({ type: 'depart' })}><VehicleArt vehicle={vehicle} /></Tap>}
    {packing && (level >= 5 ? <CoupleCars seed={seed} done={misses => act({ type: 'pack', misses })} />
      : <PackBoxes level={level} seed={seed} done={misses => act({ type: 'pack', misses })} />)}
    {stage === 'travel' && <div className="route-controls">
      <Tap instant className="adventure-action" label={train ? 'きてき' : airship ? 'べる' : 'くらくしょん'} data-testid="ride-horn" onTap={() => { sound.effect(train ? 'steam' : airship ? 'chime' : 'horn'); act({ type: 'signal' }); }}><span className="emoji" aria-hidden="true">📯</span></Tap>
      <Tap instant className="adventure-action" label={train ? 'ふみきり' : airship ? 'ぷろぺら' : 'みちの おと'} data-testid="ride-crossing" onTap={() => {
        setCrossing(v => !v);
        sound.effect(train ? 'crossing' : airship ? 'propeller' : 'engine');
        act({ type: 'signal' });
      }}><span className="emoji" aria-hidden="true">{crossing ? '🟡' : train ? '🚧' : airship ? '☁️' : '🛣️'}</span></Tap>
    </div>}
    {stage === 'arrived' && !munching && <Tap instant className="adventure-action route-action invite" label={cargo ? 'ぱんを どうぞ' : 'おりる'} data-testid="ride-deliver" onTap={deliver}>
      {cargo ? <BreadArt bread={cargo} /> : <HouseIcon />}
    </Tap>}
  </section>;
}

function MatchPiece({ axis, index, combo, item }: { axis: MatchAxis; index: number; combo?: ComboPiece; item?: string }) {
  if (axis === 'combo' && combo) return <ComboShape piece={combo} />;
  if (item) return <span aria-hidden="true" className="emoji match-item">{wordById(item)?.pic}</span>;
  return axis === 'shape' ? <BreadArt bread={{ shape: SHAPES[index] }} /> :
    axis === 'size' ? <span aria-hidden="true" className={`match-size size-${index}`}><Bun /></span> :
      <span aria-hidden="true" className={`macaron macaron-${index}`} />;
}

import { sharesOne, type Observation } from '../picnic/protocol';

export function MatchGame({ level, round, assist, done }: { level: number; round: number; assist: boolean; done: (firstTry?: boolean, observation?: Observation) => void }) {
  const { axis, count, target, options, group } = matchRound(level, round);
  const [helps, setHelps] = useState(0);
  const [landed, setLanded] = useState(false);
  const missed = useRef(0);
  const partial = useRef(false);
  const assistedRound = useRef(false);
  const busy = useRef(false);
  const root = useRef<HTMLElement>(null);
  const finish = useRef(done);
  finish.current = done;
  const result = useResult();
  useEffect(() => { void sound.say(['match.start']); }, []);
  const choose = (index: number, assisted = false) => {
    if (busy.current) return;
    if (index !== target) {
      if (options && !missed.current) {
        const a = options[index], b = options[target];
        partial.current = sharesOne(a.color === b.color, a.shape === b.shape);
      }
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
    result.start(1100, () => finish.current(assistedRound.current ? undefined : missed.current === 0,
      options ? { key: 'crossDimSlide', hit: partial.current } : undefined));
  };
  useIdleAssist(assist, () => choose(target, true));
  const drag = useRef<{id: number; x: number; y: number} | null>(null);
  const stopDrag = (e: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.id !== e.pointerId) return;
    drag.current = null;
    e.currentTarget.style.transform = '';
  };
  return <section ref={root} className="screen adventure matching" data-testid="game-match" data-axis={axis} data-count={count}
    onPointerDownCapture={e => result.poke(e, root.current?.querySelector('.matched > *') ?? null)}>
    {!landed && <div className="match-sample" data-testid="match-sample" data-target={target}
      onPointerDown={e => {
        if (e.button !== 0 || !instantOk(e.clientX, e.clientY) ||
          (drag.current && drag.current.id !== e.pointerId && guard.isActive(drag.current.id))) return;
        sound.unlock();
        sound.effect('puni');
        e.currentTarget.style.transform = '';
        drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
        guard.claimPress(e.pointerId);
        try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      }} onPointerMove={e => {
        if (drag.current?.id !== e.pointerId || !guard.isActive(e.pointerId)) return;
        e.currentTarget.style.transform = `translate(${e.clientX - drag.current.x}px, ${e.clientY - drag.current.y}px)`;
      }} onPointerUp={e => {
        if (drag.current?.id !== e.pointerId) return;
        stopDrag(e);
        // a deliberate carry onto a tray counts even with a hand resting on the edge
        const item = document.elementsFromPoint(e.clientX, e.clientY).map(el => el.closest<HTMLElement>('[data-option]')).find(Boolean);
        if (item) choose(Number(item.dataset.option));
      }} onPointerCancel={stopDrag} onLostPointerCapture={stopDrag}>
      <MatchPiece axis={axis} index={target} combo={options?.[target]} item={group?.sample} />
    </div>}
    <div className={`match-options n-${count}`}>{Array.from({ length: count }, (_, i) =>
      <Tap key={i} instant squish={false} quiet className={`match-tray${helps >= 2 ? i === target ? ' invite' : ' faded' : ''}${landed && i === target ? ' matched' : ''}`}
        data-option={i} label={group ? wordById(group.items[i])!.name :
          options ? `${COMBO_NAMES.color[options[i].color]} ${COMBO_NAMES.shape[options[i].shape]}` : MATCH_NAMES[axis as keyof typeof MATCH_NAMES][i]}
        onTap={() => choose(i)} disabled={!landed && helps >= 2 && i !== target}>
        <MatchPiece axis={axis} index={i} combo={options?.[i]} item={group?.items[i]} />
      </Tap>)}</div>
  </section>;
}

export function WashGame({ level, index, firstToday, assist, done }: { level: number; index: number; firstToday: boolean; assist: boolean; done: (firstTry?: boolean) => void }) {
  const [mode, setMode] = useState<WashMode>(() => firstToday || level === 0 ? 'truck' : (['truck', 'hands', 'toys'] as const)[index % 3]);
  const [state, setState] = useState(() => startWash(mode));
  const live = useRef(state);
  const burst = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const [beat, setBeat] = useState(0);
  const [brushPhase, setBrushPhase] = useState(state.phase);
  const [aim, setAim] = useState<{ x: number; y: number }>();
  const washing = useRef<number | undefined>(undefined);
  const stopWashing = (e: PointerEvent) => {
    if (washing.current !== e.pointerId) return;
    washing.current = undefined;
    setAim(undefined);
  };
  const finish = useRef(done);
  const result = useResult();
  const [sorting] = useState(() => sortRound(level, index));
  const helped = useRef(false);
  const assisted = useRef(false);
  const [hint, setHint] = useState(false);
  const tidy = mode === 'toys' && level >= 1 ? sorting.items.length : 3;
  finish.current = done;
  useEffect(() => () => clearInterval(burst.current), []);
  useEffect(() => {
    const id = { scrub: 'start', rinse: 'rinse', dry: 'dry', tidy: 'tidy', done: 'done' }[state.phase];
    void sound.say([`wash.${id}`], state.phase === 'done' ? 'sparkle' : undefined);
    if (state.phase !== 'done') return;
    // washing, hand washing and tidying all count: first try unless a wrong box needed a hint
    result.start(1150, () => finish.current(assisted.current ? undefined : !helped.current));
  }, [state.phase, mode]);
  const step = (n: number) => {
    const current = live.current;
    const next = washStep(mode, current, n, tidy);
    if (next === current) return;
    live.current = next;
    setState(next);
    if (current.phase === next.phase) sound.effect('puni');
  };
  const wash = () => {
    const { phase } = live.current;
    if (phase === 'done' || phase === 'tidy') return;
    const effect = phase === 'rinse' ? 'whoosh' : 'puni';
    sound.unlock();
    sound.effect(effect);
    clearInterval(burst.current);
    setBrushPhase(phase);
    let frame = 1;
    setBeat(frame);
    burst.current = setInterval(() => {
      frame++;
      if (frame === 9) {
        clearInterval(burst.current);
        burst.current = undefined;
        setBeat(0);
        return;
      }
      setBeat(frame);
      if (frame === 4 || frame === 7) sound.effect(effect);
    }, 70);
    step(1);
  };
  useIdleAssist(assist, () => {
    if (burst.current !== undefined || live.current.phase === 'done') return;
    assisted.current = true;
    if (live.current.phase === 'tidy') step(8);
    else wash();
  });
  const select = (option: WashMode) => {
    if (burst.current !== undefined || live.current.amount || (live.current.phase !== 'scrub' && live.current.phase !== 'tidy')) return;
    setMode(option);
    setHint(false);
    helped.current = false;
    live.current = startWash(option);
    setState(live.current);
  };
  const sort = (box: number) => {
    const item = sorting.items[live.current.amount];
    if (!item || live.current.phase !== 'tidy') return;
    if (box !== item.box) {
      // that box is for other things: name the thing, then show its box
      helped.current = true;
      setHint(true);
      void sound.say([`word.${item.id}.that`, 'match.help']);
      return;
    }
    setHint(false);
    void sound.say([`word.${item.id}.name`], 'pop');
    step(1);
  };
  const current = sorting.items[state.amount];
  const phase = beat ? brushPhase : state.phase;
  const brush = phase === 'scrub' ? '🧽' : phase === 'rinse' ? '🚿' : phase === 'dry' ? '🧻' : '✨';
  const mud = phase === 'scrub' ? 1 - beat / 10 : phase === 'rinse' ? (beat ? (8 - beat) / 36 : .2) : 0;
  const bubbles = phase === 'scrub' ? beat * 2 : phase === 'rinse' && beat ? (8 - beat) * 2 : 0;
  return <section className="screen adventure washing" data-testid="game-wash" data-phase={state.phase} data-mode={mode}
    onPointerDownCapture={e => result.poke(e, e.currentTarget.querySelector('.wash-target > :first-child'))}>
    <div className="wash-picker">
      <Tap className="ingredient" label="せんしゃ" data-testid="wash-truck" onTap={() => select('truck')}><VehicleArt vehicle="truck" /></Tap>
      <Tap className="ingredient" label="てあらい" data-testid="wash-hands" onTap={() => select('hands')}><span aria-hidden="true" className="emoji">👐</span></Tap>
      <Tap className="ingredient" label="おかたづけ" data-testid="wash-toys" onTap={() => select('toys')}><span aria-hidden="true" className="emoji">🧸</span></Tap>
    </div>
    {mode === 'toys' && level >= 1 && state.phase === 'tidy' && current ? <div className="toy-sort" aria-label="おもちゃを はこへ" data-boxes={sorting.boxes} data-testid="toy-sort">
      <span className="emoji sort-toy" aria-hidden="true" data-item={current.id} data-box={current.box}>{wordById(current.id)?.pic}</span>
      <span className="sort-left" aria-hidden="true">{sorting.items.slice(state.amount + 1).map((it) => <i key={it.id} />)}</span>
      {Array.from({ length: sorting.boxes }, (_, box) => <Tap key={box} instant quiet className={`adventure-action sort-box${hint && box === current.box ? ' invite' : ''}`}
        label={['どうぶつの はこ', 'のりものの はこ', 'たべものの はこ'][box]} data-testid={`sort-box-${box}`} onTap={() => sort(box)}>
        <span className="emoji" aria-hidden="true">{SORT_ICONS[box]}</span></Tap>)}
    </div> : <button type="button" className={`wash-target${beat ? ' washing-active' : ''}`} aria-label={state.phase === 'tidy' ? 'はこへ ぽん' : 'ごしごし'} data-testid="wash-target"
      onPointerDown={e => {
        if (mode === 'toys' || e.button !== 0 || !instantOk(e.clientX, e.clientY)) return;
        guard.claimPress(e.pointerId);
        if (washing.current !== undefined && washing.current !== e.pointerId && guard.isActive(washing.current)) return;
        washing.current = e.pointerId;
        setAim(fingerPoint(e));
        wash();
        try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* Washing counts without capture. */ }
      }} onPointerMove={e => {
        if (washing.current === e.pointerId && guard.isActive(e.pointerId)) setAim(fingerPoint(e));
      }} onPointerUp={stopWashing} onPointerCancel={stopWashing} onLostPointerCapture={stopWashing} onClick={e => {
        if (mode === 'toys') step(1);
        else if (e.detail === 0) wash();
      }}>
      {mode === 'truck' ? <VehicleArt vehicle="truck" muddy={mud} /> : <span aria-hidden="true" className="emoji wash-picture">{mode === 'hands' ? '👐' : '🧺'}</span>}
      {bubbles > 0 && <div className="foam" aria-hidden="true">
        {Array.from({ length: bubbles }, (_, i) => <i key={i} style={{ '--i': i } as CSSProperties} />)}
      </div>}
      {beat > 0 && phase === 'rinse' && <div className="wash-spray" aria-hidden="true">
        {Array.from({ length: 9 }, (_, i) => <i key={i} style={{ '--i': i } as CSSProperties} />)}
      </div>}
      {beat > 0 && aim && <span className="wash-contact" aria-hidden="true"
        style={{ left: `${aim.x}%`, top: `${aim.y}%` }} />}
      <span className="wash-tool" style={aim && { '--x': `${aim.x}%`, '--y': `${aim.y}%` } as CSSProperties} aria-hidden="true">
        <span className="emoji">{mode === 'toys' && state.phase !== 'done' ? ['🧸', '🚗', '🪀'][state.amount] : brush}</span>
      </span>
    </button>}
  </section>;
}

const SORT_ICONS = SORT_BOXES.map(b => b.icon);
const COMBO_COLORS = ['#ee6a63', '#4f9be3', '#f5c43c'];

/** A colour × shape mark: circle, triangle or square in red, blue or yellow. */
export function ComboShape({ piece, outline = false }: { piece: ComboPiece; outline?: boolean }) {
  const fill = outline ? 'none' : COMBO_COLORS[piece.color];
  const stroke = outline ? COMBO_COLORS[piece.color] : '#00000026';
  const common = { fill, stroke, strokeWidth: outline ? 9 : 5, strokeLinejoin: 'round' as const, strokeDasharray: outline ? '14 9' : undefined };
  return <svg viewBox="0 0 100 100" aria-hidden="true" className="combo-shape" data-shape={piece.shape} data-color={piece.color}>
    {piece.shape === 0 ? <circle cx="50" cy="52" r="38" {...common} /> : piece.shape === 1 ?
      <path d="M50 12 90 86H10Z" {...common} /> : <rect x="14" y="16" width="72" height="72" rx="10" {...common} />}
  </svg>;
}

/** のりもの L3/L4: put the boxes whose marks are drawn on the cargo bed on board, then leave. */
function PackBoxes({ level, seed, done }: { level: number; seed: number; done: (misses: number) => void }) {
  const [round] = useState(() => packRound(level, seed));
  const [filled, setFilled] = useState<number[]>([]);
  const [stays, setStays] = useState<number[]>([]);
  const misses = useRef(0);
  const finished = useRef(false);
  const root = useRef<HTMLDivElement>(null);
  const result = useResult();
  useEffect(() => { void sound.say(['ride.load', 'match.start']); }, []);
  const take = (box: number) => {
    if (finished.current || stays.includes(box)) return;
    const slot = round.slots.findIndex((s, i) => !filled.includes(i) && samePiece(s, round.boxes[box]));
    const el = root.current?.querySelector(`[data-box="${box}"]`) ?? null;
    if (slot < 0) {
      // no such mark on the cargo bed: this box waits at the station (shown, never scolded)
      misses.current++;
      setStays(s => [...s, box]);
      anim(el, 'wobble');
      void sound.say(['match.help']);
      return;
    }
    const next = [...filled, slot];
    setFilled(next);
    sound.effect('pop');
    if (next.length === round.slots.length) {
      finished.current = true;
      void sound.say(['match.done'], 'sparkle');
      result.start(900, () => done(misses.current));
    }
  };
  const loaded = (box: number) => filled.some(i => samePiece(round.slots[i], round.boxes[box]));
  return <div className="pack" ref={root} data-testid="pack" data-slots={round.slots.length}
    onPointerDownCapture={e => result.poke(e, root.current?.querySelector('.pack-slots') ?? null)}>
    <div className="pack-slots" aria-hidden="true">
      {round.slots.map((s, i) => <span key={i} className={`pack-slot${filled.includes(i) ? ' on' : ''}`} data-slot={i}>
        <ComboShape piece={s} outline={!filled.includes(i)} />
      </span>)}
    </div>
    <div className="pack-boxes">
      {round.boxes.map((b, i) => <Tap key={i} instant className={`pack-box${stays.includes(i) ? ' stays' : ''}${loaded(i) ? ' loaded' : ''}`}
        label="にもつ" data-box={i} data-testid={`pack-box-${i}`} disabled={loaded(i) || stays.includes(i)} onTap={() => take(i)}>
        <span className="pack-crate" aria-hidden="true"><ComboShape piece={b} /></span>
      </Tap>)}
    </div>
  </div>;
}

export const arrivalGames = (zone: Zone) => zone === 'forest' ? ['peek', 'match', 'word'] as const :
  zone === 'harbor' ? ['wash', 'match', 'feed'] as const : zone === 'camp' ? ['music', 'peek', 'word'] as const : ['word', 'feed', 'peek'] as const;
