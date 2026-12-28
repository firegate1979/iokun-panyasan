import { sharesOne } from '../picnic/protocol';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Step } from '../audio/lines';
import { sound } from '../audio/sound';
import { coreWords, offlineWordContent } from '../audio/packs';
import { WORDS, wordById } from '../logic/catalog';
import { packRound, sortRound, type Bread, type ComboPiece } from '../logic/journey';
import { shuffle } from '../logic/word';
import { Bun, HouseIcon } from '../ui/art';
import { Friend, type FriendKey } from '../ui/Friend';
import { Tap } from '../ui/Tap';
import { useIdleAssist } from './useIdleAssist';
import { BreadArt, ComboShape } from './Journey';
import { WordPicture, type RoundResult } from './WordGame';
import { wait } from '../ui/fx';

type RoundProps = { seed: number; assist: boolean; onRound: (result: RoundResult) => void };
const indices = (n: number) => Array.from({ length: n }, (_, i) => i);

function useSteps(targets: readonly number[], assist: boolean, done: (firstTry?: boolean) => void,
  reward: string, hint: readonly Step[] = []) {
  const current = useRef({ step: 0, misses: 0, helped: false, assisted: false });
  const [state, render] = useState(current.current);
  const finish = useRef(done);
  finish.current = done;
  const complete = state.step === targets.length;
  useEffect(() => {
    if (!complete) return;
    void sound.say([reward], 'sparkle');
    const timer = setTimeout(() => finish.current(state.assisted ? undefined : !state.helped), 850);
    return () => clearTimeout(timer);
  }, [complete, reward, state.assisted, state.helped]);
  const choose = (index: number, assisted = false) => {
    const prev = current.current;
    const answer = targets[prev.step];
    if (answer === undefined || (prev.misses >= 2 && index !== answer)) return;
    const correct = index === answer;
    const next = { step: prev.step + Number(correct), misses: correct ? 0 : prev.misses + 1,
      helped: prev.helped || !correct, assisted: prev.assisted || assisted };
    current.current = next;
    render(next);
    if (correct) sound.effect('pop');
    else if (hint.length) void sound.say(hint);
  };
  useIdleAssist(assist, () => choose(targets[current.current.step], true));
  const target = targets[state.step];
  return { ...state, complete, choose, target, faded: (index: number) => state.misses >= 2 && index !== target };
}

function Options({ children, label, pictures }: { children: ReactNode; label: string; pictures?: boolean }) {
  return <div className={`step-options${pictures ? ' step-pictures' : ''}`} aria-label={label}>{children}</div>;
}

const digits = [
  'M43 31 60 18h12v69H54V39l-11 8Z',
  'M39 39C39 10 90 10 90 39c0 14-13 22-30 32h31v16H37V73c23-16 35-24 35-33 0-10-16-10-16-1Z',
  'M37 29c19-23 55-13 55 8 0 10-6 15-12 17 25 8 15 36-13 36-16 0-26-5-34-15l13-10c7 12 29 13 29 0 0-7-8-9-20-8V44c11 1 19-1 19-7 0-9-16-11-25-1Z',
];
export function NumberPlate({ count, dots }: { count: number; dots: boolean }) {
  return <svg className="number-plate" viewBox="0 0 128 122" aria-hidden="true">
    <rect x="5" y="10" width="118" height="108" rx="25" fill="#ac6a43" />
    <rect x="5" y="3" width="118" height="108" rx="25" fill="#fee0a4" stroke="#f8b971" strokeWidth="4" />
    <path d={digits[count - 1]} transform="translate(1 3)" fill="#a45d39" />
    <path d={digits[count - 1]} fill="#67382a" stroke="#67382a" strokeLinejoin="round" strokeWidth="2" />
    {dots && indices(count).map(i => <ellipse key={i} cx={64 + (i - (count - 1) / 2) * 15} cy="99" rx="5" ry="4" fill="#bb6d38" />)}
  </svg>;
}

export function NumberFeed({ seed, assist, eater, dots, first, onRound }: RoundProps & { eater: FriendKey; dots: boolean; first: boolean }) {
  const [plates] = useState(() => shuffle([1, 2, 3], Math.random));
  const count = seed % 3 + 1;
  const say = `feed.ask${count}`;
  const play = useSteps([count], assist, firstTry => onRound({ count, firstTry }), 'praise.pittanko', [say]);
  useEffect(() => { void sound.say([...(first ? ['intro.feed'] : []), dots ? say : 'match.start']); }, [dots, first, say]);
  return <div className="game older-step count-step" data-level={6}>
    <div className="step-example number-example">
      <Friend k={eater} size={118} />
      <NumberPlate count={count} dots={dots} />
    </div>
    <Options label="おなじ かずの おさら">
      {plates.map(n => <Tap key={n} instant quiet label={['ひとつ', 'ふたつ', 'みっつ'][n - 1]}
        className={`step-choice number-choice${play.complete && n === count ? ' chosen' : ''}`}
        data-faded={play.faded(n) || undefined} data-cued={play.misses >= 2 && play.target === n || undefined}
        data-count={n} data-target={n === count || undefined} disabled={play.complete || play.faded(n)} onTap={() => play.choose(n)}>
        {indices(n).map(i => <Bun key={i} />)}
      </Tap>)}
    </Options>
  </div>;
}

export function CaseFeed({ seed, assist, eater, first, onRound }: RoundProps & { eater: FriendKey; first: boolean }) {
  const fillBox = seed % 2 === 0;
  const initial = fillBox ? 3 + (Math.floor(seed / 2) % 2) : 0;
  const goal = fillBox ? 5 : 3 + (Math.floor(seed / 2) % 3);
  const available = fillBox ? goal - initial : 6;
  const [used, setUsed] = useState<number[]>([]);
  const taken = useRef<number[]>([]);
  const [done, setDone] = useState(false);
  const delivered = useRef(false);
  const finish = useRef(onRound);
  finish.current = onRound;
  const assisted = useRef(false);
  const full = initial + used.length === goal;
  const put = (slot: number) => {
    if (initial + taken.current.length >= goal || taken.current.includes(slot)) return;
    taken.current = [...taken.current, slot];
    setUsed(taken.current);
    sound.effect('pop', 0.92 + taken.current.length * .06);
  };
  const deliver = () => {
    if (delivered.current) return;
    delivered.current = true;
    setDone(true);
  };
  useIdleAssist(assist, () => {
    assisted.current = true;
    if (full) deliver();
    else put(indices(available).find(i => !taken.current.includes(i))!);
  });
  const instruction = goal - initial === 1 ? 'feed.more1' : goal === 3 ? 'feed.ask3' : 'ride.load';
  useEffect(() => { void sound.say([...(first ? ['intro.feed'] : []), instruction]); }, [first, instruction]);
  useEffect(() => {
    if (!done) return;
    void sound.say(['praise.pittanko'], 'sparkle');
    const timer = setTimeout(() => finish.current({ count: goal, firstTry: assisted.current ? undefined : true }), 850);
    return () => clearTimeout(timer);
  }, [done, goal]);
  return <div className="game older-step case-step" data-level={5} data-testid="five-case">
    <div className="step-example">
      <Tap instant quiet className={`case-deliver${full && !done ? ' invite' : ''}`} label="ぱんを どうぞ"
        data-testid="case-deliver" disabled={!full || done} onTap={deliver}><Friend k={eater} size={105} /></Tap>
    </div>
    <div className="five-case" aria-label="いつつの ます" data-filled={initial + used.length} data-goal={goal}>
      {indices(5).map(i => <span key={i} className={`case-slot${i >= goal ? ' closed' : i >= initial + used.length ? ' open' : ''}`}>
        {i < initial + used.length && <Bun />}
      </span>)}
    </div>
    <Options label="かごの ぱん">
      {indices(available).map(i => <Tap key={i} instant quiet label="ぱんを いれる" className="step-choice case-bun"
        data-testid={`case-bun-${i}`} data-faded={used.includes(i) || undefined}
        disabled={full || used.includes(i)} onTap={() => put(i)}><Bun /></Tap>)}
    </Options>
  </div>;
}

export function MatchOlder({ level, seed, assist, first, onRound }: RoundProps & { level: number; first: boolean }) {
  const [order] = useState(() => shuffle(indices(4), Math.random));
  const shelf = level === 6;
  const kind = seed % 5;
  const sequence = kind === 2;
  const train = kind >= 3;
  const target = shelf ? seed % 4 : kind === 0 ? 3 : kind === 3 ? 1 : 0;
  const answers = sequence && !shelf ? [0, 1, 2] : [target];
  const play = useSteps(answers, assist, firstTry => onRound({ firstTry }), 'match.done', shelf ? ['match.help'] : []);
  const clip = shelf ? 'match.start' : `word.w_${['large', 'small', 'small', 'long', 'short'][kind]}.ask1`;
  useEffect(() => { void sound.say([...(first && !shelf ? ['match.start'] : []), clip]); }, [clip, first, shelf]);
  const piece: ComboPiece = { color: seed % 3, shape: Math.floor(seed / 3) % 3 };
  const picture = (size: number) => train ? <svg viewBox="0 0 100 72" aria-hidden="true">
    <path d={`M4 52h${51 + size * 35}V29H30V16H15v13H4Z`} fill="#58ac99" stroke="#27645a" strokeWidth="3" />
    <circle cx="19" cy="53" r="10" fill="#573746" /><circle cx={41 + size * 34} cy="53" r="10" fill="#573746" />
  </svg> : <span className="size-bun" style={{ width: `${43 + size * 18}%` }}><Bun /></span>;
  return <section className="screen older-step match-step" data-testid="game-match" data-level={level}>
    {shelf ? <div className="shelf-pair">
      <div className="step-shelf model" aria-label="おてほん">
        {indices(4).map(i => <span className="shelf-cell" key={i}>{i === target && <ComboShape piece={piece} />}</span>)}
      </div>
      <svg className="shelf-arrow" viewBox="0 0 50 50" aria-hidden="true">
        <path d="M7 25h34M27 11l14 14-14 14" fill="none" stroke="#609883" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <div className="step-shelf" aria-label="おなじ ばしょ">
        {indices(4).map(i => <Tap key={i} instant quiet label="ここに おく" className="shelf-cell step-choice"
          data-faded={play.faded(i) || undefined} data-testid={`shelf-${i}`} data-target={i === target || undefined}
          disabled={play.complete || play.faded(i)} onTap={() => play.choose(i)}>
          {i === target && (play.complete || play.misses >= 2) && <ComboShape piece={piece} outline={!play.complete} />}
        </Tap>)}
      </div>
    </div> : <>
      {sequence && <div className="step-example sequence" aria-label="ちいさい じゅん">
        {answers.map(i => <span className="sequence-slot" key={i} data-filled={i < play.step}>{picture(i)}</span>)}
      </div>}
      <Options label="えらぶ">
        {(sequence || train ? order.filter(i => i < (train ? 2 : 3)) : order).map(i => <Tap key={i} instant quiet
          label={train ? 'きしゃ' : 'ぱん'} className="step-choice" data-size={i} data-target={i === play.target || undefined}
          data-cued={play.misses >= 2 && play.target === i || undefined}
          data-faded={play.faded(i) || sequence && i < play.step || undefined}
          disabled={play.complete || play.faded(i) || sequence && i < play.step} onTap={() => play.choose(i)}>{picture(i)}</Tap>)}
      </Options>
    </>}
  </section>;
}

export function WashOlder({ seed, assist, onRound }: RoundProps) {
  const [round] = useState(() => sortRound(5, seed));
  const cross = seed % 2 === 0;
  const boxes = ['🐻', cross ? '🐻' : '🚗', '🍎'];
  const colors = ['#ed8578', '#88b7ef', '#ed8578'];
  const partial = useRef(false);
  const touched = useRef(false);
  const play = useSteps(round.items.map(it => it.box), assist, firstTry => onRound({ firstTry,
    observation: cross ? { key: 'crossDimSlide', hit: partial.current } : undefined }), 'wash.done');
  const choose = (i: number) => {
    if (cross && !touched.current && play.target !== undefined) {
      touched.current = true;
      partial.current = sharesOne(boxes[i] === boxes[play.target], colors[i] === colors[play.target]);
    }
    play.choose(i);
  };
  const item = round.items[play.step];
  useEffect(() => {
    if (!item) return;
    void sound.say([...(play.step === 0 ? ['wash.tidy'] : []), `word.${item.id}.name`]);
  }, [item, play.step]);
  return <section className="screen older-step wash-step" data-testid="game-wash" data-level={5}>
    <div className="step-example">
      {item && <div className="sort-card" style={{ borderColor: cross ? colors[item.box] : undefined }}>
        <WordPicture w={wordById(item.id)!} />
        {cross && <span className="sort-badge" data-picture={boxes[item.box]} aria-hidden="true" />}
      </div>}
      <div className="sort-progress" aria-hidden="true">{round.items.map((it, i) => <i key={it.id} data-filled={i < play.step} />)}</div>
    </div>
    <Options label="おもちゃを はこへ">
      {boxes.map((pic, i) => <Tap key={i} instant quiet label="はこへ ぽん" className="step-choice sort-crate"
        style={{ borderColor: cross ? colors[i] : undefined }} data-picture={pic} data-target={i === play.target || undefined}
        data-cued={play.misses >= 2 && play.target === i || undefined}
        data-faded={play.faded(i) || undefined} disabled={play.complete || play.faded(i)} onTap={() => choose(i)}>{null}</Tap>)}
    </Options>
  </section>;
}

function ErrandCards({ pool, assist, first, onRound }: Omit<RoundProps, 'seed'> & { pool: typeof WORDS; first: boolean }) {
  const [cards] = useState(() => shuffle(pool, Math.random).filter((word, index, all) =>
    all.findIndex(other => other.pic === word.pic) === index).slice(0, 4));
  const [order] = useState(() => shuffle(indices(cards.length), Math.random));
  const targets = [0, 1];
  const call = cards.slice(0, 2).map(w => `word.${w.id}.name`);
  const play = useSteps(targets, assist, firstTry => onRound({ firstTry, words: cards.slice(0, 2).map(w => w.id) }),
    'praise.pittanko');
  const [preview, setPreview] = useState(false);
  const callStarted = useRef(false);
  const alive = useRef(true);
  const startCall = async (intro = false) => {
    if (intro) {
      const introDone = sound.say(['intro.word']);
      if (sound.running) {
        await introDone;
        if (!alive.current || callStarted.current) return;
      }
    }
    if (!alive.current) return;
    callStarted.current = true;
    const heard = await Promise.race([sound.say(play.step === 0 ? [call[0], 0.4, call[1]] : [call[1]]),
      wait(8000).then(() => false)]);
    if (!heard && alive.current) {
      setPreview(true);
      await wait(1350);
      if (alive.current) setPreview(false);
    }
  };
  useEffect(() => {
    alive.current = true;
    void startCall(first);
    return () => { alive.current = false; };
  }, []);
  const pick = (i: number) => {
    if (!callStarted.current) {
      // Skip intro and read the errand right away without counting an unfair miss.
      callStarted.current = true;
      sound.effect('puni');
      void sound.say([call[0], 0.4, call[1]]);
      return;
    }
    play.choose(i);
  };
  return <div className="game older-step word-step" data-level={5}>
    <div className="step-example">
      <Tap instant quiet label="もういちど きく" className="step-choice step-listen" data-picture="🔊"
        disabled={play.complete} onTap={() => void startCall()}>{null}</Tap>
      <div className="errand-basket" aria-label="おつかいかご">{targets.map(i =>
        <span key={i}>{(preview || i < play.step) && <WordPicture w={cards[i]} />}</span>)}</div>
    </div>
    <Options label="えかあど" pictures>
      {order.map(i => <Tap key={cards[i].id} instant quiet label={cards[i].name} className="step-choice"
        data-target={i === play.target || undefined} data-testid={`errand-${i}`}
        data-cued={play.misses >= 2 && play.target === i || undefined}
        data-faded={play.faded(i) || targets.indexOf(i) >= 0 && i < play.step || undefined}
        disabled={play.complete || play.faded(i) || targets.indexOf(i) >= 0 && i < play.step}
        onTap={() => pick(i)}><WordPicture w={cards[i]} /></Tap>)}
    </Options>
  </div>;
}

export function WordOlder(props: Omit<RoundProps, 'seed'> & { first: boolean }) {
  const [pool, setPool] = useState(navigator.onLine ? WORDS : undefined);
  useEffect(() => {
    if (pool) return;
    let live = true;
    void offlineWordContent().then(({words}) => { if (live) setPool(words); })
      .catch(() => { if (live) setPool(coreWords); });
    return () => { live = false; };
  }, [pool]);
  return pool ? <ErrandCards {...props} pool={pool} /> : null;
}

export function BakeOlder({ seed, assist, onRound, close }: Omit<RoundProps, 'onRound'> & {
  onRound: (result: RoundResult, breads: Bread[]) => void; close: () => void;
}) {
  const [choices] = useState(() => shuffle(['strawberry', 'chocolate', 'cheese', 'melon'] as const, Math.random));
  const order = [seed % 4, (seed + 1 + Math.floor(seed / 4) % 3) % 4];
  const cook = (i: number): Bread => ({ shape: 'round', topping: choices[i] });
  const play = useSteps([order[0], 4, order[1], 4], assist,
    firstTry => onRound({ firstTry }, order.map(cook)), 'bake.done', ['match.help']);
  const requested = Math.floor(play.step / 2);
  const baked = play.step % 2 === 1;
  const [shown, show] = useState(false);
  const replay = async (intro = false) => {
    show(true);
    await Promise.all([Promise.race([sound.say([...(intro ? ['bake.knead'] : []), ...order.map(i => `word.w_${choices[i]}.name`)]), wait(8000)]), wait(1500)]);
    show(false);
  };
  useEffect(() => { void replay(true); }, []);
  return <section className="screen older-step bake-step" data-testid="bake-pair" data-level={5}>
    <div className="step-example bake-pair">
      {order.map((i, step) => <Tap instant quiet className="order-friend" key={i} data-active={step === requested}
        label="やきたてを どうぞ" data-testid={`pair-friend-${step}`}
        disabled={!baked || step !== requested} onTap={() => play.choose(4)}>
        <Friend k={step === 0 ? 'bear' : 'rabbit'} size={95} />
        <span className="order-dish">{(shown || step < requested || step === requested && (baked || play.misses >= 2)) &&
          <BreadArt bread={cook(i)} />}</span>
      </Tap>)}
      <Tap instant quiet label="もういちど きく" className="step-choice step-listen" data-picture="🔊"
        disabled={play.complete} onTap={() => void replay()}>{null}</Tap>
    </div>
    {baked ? <div className="pair-oven" aria-hidden="true"><BreadArt bread={cook(order[requested])} /></div> :
    <Options label="ぱんを やく">
      {choices.map((topping, i) => <Tap key={topping} instant quiet label={toppingNames[topping]} className="step-choice"
        data-testid={`pair-oven-${topping}`} data-target={i === play.target || undefined} data-faded={play.faded(i) || undefined}
        data-cued={play.misses >= 2 && play.target === i || undefined}
        disabled={play.complete || play.faded(i)} onTap={() => play.choose(i)}><BreadArt bread={cook(i)} baked={false} /></Tap>)}
    </Options>}
    <Tap className="adventure-exit" label="ひろばへ もどる" data-testid="journey-back" onTap={close}><HouseIcon /></Tap>
  </section>;
}

const toppingNames = { strawberry: 'いちご', chocolate: 'ちょこ', cheese: 'ちーず', melon: 'めろん' };

function Carriage({ piece }: { piece: ComboPiece }) {
  return <span className="step-carriage"><ComboShape piece={piece} /></span>;
}

export function CoupleCars({ seed, done }: { seed: number; done: (misses: number) => void }) {
  const [cars] = useState(() => packRound(5, seed).slots);
  const [order] = useState(() => shuffle([0, 1, 2], Math.random));
  const targets = [0, 1, 2];
  const play = useSteps(targets, false, firstTry => done(firstTry ? 0 : 1), 'match.done', ['match.help']);
  useEffect(() => { void sound.say(['match.start']); }, []);
  return <div className="older-step coupling-step" data-testid="couple-cars" data-level={5}>
    <div className="carriage-model" aria-label="おてほん">{cars.map((c, i) => <Carriage key={i} piece={c} />)}</div>
    <div className="carriage-track" aria-label="つなぐ ところ">{targets.map(i =>
      <span key={i} data-active={play.step === i}>{i < play.step && <Carriage piece={cars[i]} />}</span>)}</div>
    <Options label="しゃりょう">
      {order.map(i => <Tap key={i} instant quiet label="しゃりょうを つなぐ" className="step-choice"
        data-testid={`couple-${i}`} data-target={i === play.target || undefined} data-faded={play.faded(i) || i < play.step || undefined}
        data-cued={play.misses >= 2 && play.target === i || undefined}
        disabled={i < play.step || play.faded(i)} onTap={() => play.choose(i)}><Carriage piece={cars[i]} /></Tap>)}
    </Options>
  </div>;
}
