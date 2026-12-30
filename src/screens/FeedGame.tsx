// 🥐 パンを どうぞ: touch a bun — it flies to the mouth the moment a finger lands.
// Touch the plate anywhere and the nearest bun goes. Several quick touches all fly;
// the counting follows in order. The friend stops by itself when full: giving too
// many cannot happen, the spare buns just wiggle. v2.1: stopping at the asked
// number, picking the plate with just that many, and sharing fairly is what counts
// as a first-try success.
import { useIdleAssist } from './useIdleAssist';
import { useResult } from './useResult';
import { useEffect, useRef, useState } from 'react';
import { calleeOf, cues } from '../audio/lines';
import { sound } from '../audio/sound';
import { give, makeFeedRound, nearestBun, nextSeat, pickTray, shareBread, shareDone, shareFirstTry, startFeed, startSharing,
  startTrays, type FeedPlay, type FeedRound, type TrayPlay } from '../logic/feed';
import { guard, instantOk } from '../input/guard';
import type { Bread } from '../logic/journey';
import { BreadArt } from './Journey';
import { Bun, Plate } from '../ui/art';
import { Friend, type FriendKey } from '../ui/Friend';
import { Tap } from '../ui/Tap';
import { anim, burst, wait } from '../ui/fx';
import type { RoundResult } from './WordGame';

/** Contacts landing this close together are one hand. */
const PALM_MS = 120;
/** A second tap this soon after the last wanted bun is a bounce of the same finger. */
const BOUNCE_MS = 400;
const GLAZE = ['#f0bd76', '#f3c886', '#eab56a'];

type FeedProps = {
  level: number; round?: number; bread?: Bread; eater: FriendKey; first: boolean; assist: boolean; onRound: (r: RoundResult) => void;
};

export function FeedGame(props: FeedProps) {
  const [round] = useState(() => makeFeedRound(props.level, props.round ?? 0));
  return round.mode === 'share' ? <ShareFeed {...props} round={round} /> : round.mode === 'trays' ? <TrayFeed {...props} round={round} /> :
    <CountFeed {...props} round={round} />;
}

type ModeProps = Omit<FeedProps, 'round'> & { round: FeedRound };

function Wish({ need, eaten }: { need: number; eaten: number }) {
  return <div className="wish" aria-hidden="true" data-testid="wish">
    {Array.from({ length: need }, (_, i) => <i key={i} className={i < eaten ? 'on' : ''} />)}
  </div>;
}

function ShareFeed({ round, bread, eater, assist, first, onRound }: ModeProps) {
  const per = round.per ?? 1;
  const [share, setShare] = useState(() => startSharing(per));
  const state = useRef(startSharing(per));
  const usedAssist = useRef(false);
  const tray = useRef<HTMLSpanElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const result = useResult();
  const [friends] = useState<[FriendKey, FriendKey]>(() => [eater, eater === 'rabbit' ? 'bear' : 'rabbit']);
  const [opening] = useState(() => [...(first ? ['intro.feed'] : []),
    ...(per === 1 ? ['feed.share'] : [`${calleeOf(friends[0])}.hungry`, 'feed.ask2'])]);
  useEffect(() => {
    void sound.say(opening);
  }, [opening]);
  const serve = (seat: number, how: 'seat' | 'bread' | 'assist' = 'seat') => {
    const previous = state.current;
    let next = shareBread(previous, seat);
    if (how !== 'seat' && next !== previous) next = { ...next, helped: true };
    if (next === previous) return;
    state.current = next;
    usedAssist.current ||= how === 'assist';
    setShare(next);
    const el = root.current?.querySelector(`[data-testid="share-seat-${seat}"]`) ?? null;
    if (next.extra > previous.extra) {
      // this friend already has enough: a happy wiggle, then the other friend is shown
      anim(el, 'wobble');
      sound.effect('puni');
      return;
    }
    const who = calleeOf(friends[seat]);
    if (shareDone(next)) {
      burst(el);
      void sound.say(per === 1 ? ['feed.share-done'] : [...cues.bite(who, next.given[seat], true), `${who}.full`, 'io.kind'], 'chomp');
      result.start(1850, () => onRound({ count: per * 2, firstTry: usedAssist.current ? undefined : shareFirstTry(next),
        observation: { key: 'extraTaps', hit: next.extra > 0 } }));
    } else {
      void sound.say(per === 1 ? [who === 'photo' ? 'feed.count1' : `${who}.eat1`] : cues.bite(who, next.given[seat], true), 'chomp');
    }
  };
  // touching the bread itself still hands a bun to the friend with fewer (a helped share)
  const serveNext = () => {
    const seat = nextSeat(state.current);
    if (seat === undefined) return;
    anim(tray.current, 'hop');
    void serve(seat, 'bread');
  };
  useIdleAssist(assist, () => { const seat = nextSeat(state.current); if (seat !== undefined) void serve(seat, 'assist'); });
  const left = per * 2 - share.given[0] - share.given[1];
  return <div className="game feed sharing" ref={root} data-level={4} data-need={per * 2} data-per={per} data-testid="sharing"
    onPointerDownCapture={e => result.poke(e, root.current?.querySelector('.share-friends') ?? null)}>
    <div className="share-friends">
      {friends.map((friend, seat) => {
        const full = share.given[seat] >= per;
        return <Tap key={seat} instant className={`share-seat${share.helped && !full ? ' invite' : ''}`}
          label={full ? 'ぱんを どうぞ したよ' : 'ぱんを どうぞ'} onTap={() => void serve(seat)}
          data-testid={`share-seat-${seat}`} data-served={full} data-given={share.given[seat]}>
          <Friend k={friend} size={132} className={full ? 'open' : 'bob'} />
          <span className={`share-plate per-${per}`}>
            <Plate />
            <span className="share-slots" aria-hidden="true">
              {Array.from({ length: per }, (_, i) => i < share.given[seat] ? <Bun key={i} /> : <i key={i} className="slot" />)}
            </span>
          </span>
        </Tap>;
      })}
    </div>
    <Tap instant className="share-tray" label="ぱんを どうぞ" data-testid="share-bread" data-left={left} onTap={serveNext}>
      <Plate />
      <span ref={tray} className={`left-${left}`}>{Array.from({ length: left }, (_, i) => <BreadArt key={i} bread={bread} />)}</span>
    </Tap>
  </div>;
}

/** L3: three plates with one, two and three buns; the friend wants two or three. */
function TrayFeed({ round, bread, eater, first, assist, onRound }: ModeProps) {
  const [play, setPlayState] = useState<TrayPlay>(() => startTrays(round));
  const playRef = useRef(play);
  const setPlay = (p: TrayPlay) => { playRef.current = p; setPlayState(p); };
  const [eaten, setEaten] = useState(0);
  const [chosen, setChosen] = useState<number>();
  const [open, setOpen] = useState(false);
  const busy = useRef(false);
  const usedAssist = useRef(false);
  const root = useRef<HTMLDivElement>(null);
  const who = calleeOf(eater);
  const ask = `feed.ask${round.need}`;
  const result = useResult();
  const bites = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(bites.current), []);

  useEffect(() => {
    void sound.say(cues.feedStart(who, round.need, first));
    sound.prefetch([1, 2, 3].flatMap((n) => cues.bite(who, n, true).filter((x): x is string => typeof x === 'string')).concat(`${who}.full`, ask));
  }, [first, who, round.need, ask]);

  const choose = (index: number, assisted = false) => {
    if (busy.current) return;
    const [next, res] = pickTray(playRef.current, index);
    if (res.kind === 'ignored') return;
    setPlay(next);
    const el = root.current?.querySelector(`[data-tray="${index}"]`) ?? null;
    if (res.kind === 'other') {
      // count what is on that plate, then ask again for the wanted number (never a "no", never locks input)
      anim(el, 'wobble');
      void sound.say([...Array.from({ length: Math.min(3, res.count) }, (_, i) => `feed.count${i + 1}`), ask], 'soft');
      return;
    }
    busy.current = true;
    usedAssist.current ||= assisted;
    setChosen(index);
    setOpen(true);
    const face = root.current?.querySelector('.eater .friend') ?? null;
    const bite = (n: number) => {
      setEaten(n);
      anim(face, 'chomp');
      void sound.say(cues.bite(who, n, true), 'chomp');
      bites.current = setTimeout(() => {
        if (n < round.need) bite(n + 1);
        else {
          setOpen(false);
          burst(face);
          void sound.say(cues.fed(who, false), 'sparkle');
        }
      }, 650);
    };
    bite(1);
    result.start(650 * round.need + 1200, () => {
      clearTimeout(bites.current);
      onRound({ count: round.need, firstTry: !usedAssist.current && res.firstTry, ...(usedAssist.current ? { assisted: true } : {}) });
    });
  };

  useIdleAssist(assist, () => void choose(playRef.current.trays.indexOf(round.need), true));

  return (
    <div className="game feed trays-game" ref={root} data-level={round.level} data-need={round.need} data-mode="trays"
      onPointerDownCapture={e => result.poke(e, root.current?.querySelector('.eater .friend') ?? null)}>
      <div className="eater">
        <span className="mouth-target"><Friend k={eater} size={168} className={`bob${open ? ' open' : ''}`} /></span>
        <Wish need={round.need} eaten={eaten} />
      </div>
      <div className="trays">
        {play.trays.map((n, i) => {
          const gone = chosen === i ? eaten : 0;
          const hint = play.misses >= 2 && n === round.need && chosen === undefined;
          return <Tap key={i} instant squish={false} className={`feed-tray${play.faded.includes(i) ? ' faded' : ''}${hint ? ' invite' : ''}`}
            label="ぱんの おさら" onTap={() => choose(i)} data-tray={i} data-count={n} data-testid={`tray-${i}`}>
            <span className="tray-plate" aria-hidden="true"><Plate /></span>
            <span className={`tray-buns n-${n}`} aria-hidden="true">
              {Array.from({ length: n }, (_, b) => <span key={b} className={b < gone ? 'gone' : ''}>{bread ? <BreadArt bread={bread} /> : <Bun glaze={GLAZE[b % 3]} />}</span>)}
            </span>
          </Tap>;
        })}
      </div>
    </div>
  );
}

function CountFeed({ round, bread, eater, first, assist, onRound }: ModeProps) {
  const play = useRef<FeedPlay>(startFeed(round));
  const [eaten, setEaten] = useState(0);
  const [gone, setGone] = useState<number[]>([]);
  const [open, setOpen] = useState(false);
  // Each bun's own state guards it (a bun can fly once); nothing else ever locks input.
  const sent = useRef(new Set<number>());
  const flying = useRef(0);
  // taps on a friend who already has enough: the round still ends happily, just not "first try"
  const extra = useRef(0);
  // a finger bouncing right after the last wanted bun is the same touch, not "one more"
  const filledAt = useRef(-Infinity);
  const usedAssist = useRef(false);
  const meal = useRef<Promise<void>>(Promise.resolve());
  const alive = useRef(true);
  const root = useRef<HTMLDivElement>(null);
  const mouth = useRef<HTMLSpanElement>(null);
  const result = useResult();
  const who = calleeOf(eater);

  useEffect(() => {
    alive.current = true;
    // The opening words never block the buns: the first touch interrupts them.
    void sound.say(cues.feedStart(who, round.need, first));
    sound.prefetch([1, 2, 3].flatMap((n) => cues.bite(who, n, n === round.need).filter((x): x is string => typeof x === 'string'))
      .concat(`${who}.full`, 'feed.leftover'));
    return () => { alive.current = false; };
  }, [first, who, round.need]);

  const bunEl = (i: number) => root.current?.querySelector<HTMLElement>(`[data-bun="${i}"]`) ?? null;

  const enough = (el: HTMLElement, deliberate: boolean) => {
    // full: the bun just wobbles with a soft sound (never a buzzer)
    if (deliberate || performance.now() - filledAt.current > BOUNCE_MS) extra.current++;
    anim(el, 'wobble');
    sound.effect('puni');
  };

  const send = (i: number, how: 'bun' | 'plate' | 'assist' = 'bun') => {
    const el = bunEl(i);
    if (!el || sent.current.has(i)) return false;
    if (play.current.done || play.current.eaten + flying.current >= play.current.need) {
      if (how !== 'assist') enough(el, how === 'bun' && round.level >= 2);
      return false;
    }
    usedAssist.current ||= how === 'assist';
    sent.current.add(i);
    flying.current++;
    if (play.current.eaten + flying.current >= play.current.need) filledAt.current = performance.now();
    sound.effect('whoosh');
    setGone((g) => [...g, i]);
    setOpen(true);
    const a = el.getBoundingClientRect();
    const b = mouth.current?.getBoundingClientRect();
    const dx = b ? b.left + b.width / 2 - (a.left + a.width / 2) : 0;
    const dy = b ? b.top + b.height * 0.66 - (a.top + a.height / 2) : -200;
    el.style.transition = 'transform .5s cubic-bezier(.3,.7,.3,1), opacity .2s .45s';
    el.style.transform = `translate(${dx}px, ${dy}px) scale(.35)`;
    el.style.opacity = '0';
    // buns land in the order they were sent; each bite is counted aloud in turn
    const landed = wait(520);
    meal.current = meal.current.then(() => landed).then(eat);
    return true;
  };

  const eat = async () => {
    if (!alive.current) return;
    flying.current--;
    const [next, res] = give(play.current);
    if (res.kind !== 'eat') return;
    play.current = next;
    setEaten(next.eaten);
    if (!flying.current) setOpen(false);
    const face = root.current?.querySelector('.eater .friend') ?? null;
    anim(face, 'chomp');
    // もぐ音 → なかま「あーむっ！」 → おねえさん「いーち！」
    if (!res.full) {
      // another bun is already on its way: count it right away (no "もっと")
      void sound.say(cues.bite(who, res.count, flying.current > 0), 'chomp');
      await wait(650);
      return;
    }
    void sound.say([...cues.bite(who, res.count, true), ...cues.fed(who, res.leftover > 0)], 'chomp');
    burst(face);
    result.start(1850, () => onRound({ count: round.need, firstTry: !usedAssist.current && extra.current === 0,
      ...(usedAssist.current ? { assisted: true } : {}),
      observation: round.plate > round.need ? { key: 'extraTaps', hit: extra.current > 0 } : undefined }));
  };

  // The whole plate is one big target: the touched bun, or the nearest one still there.
  // Contacts that land together (a palm, two fingers at once) are one touch.
  const contacts = useRef(new Map<number, number>());
  const onPlate = (e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0 || !instantOk(e.clientX, e.clientY)) return;
    const now = performance.now();
    for (const [id, at] of contacts.current) if (now - at >= PALM_MS || !guard.isActive(id)) contacts.current.delete(id);
    const palm = [...contacts.current.values()].some(t => now - t < PALM_MS);
    contacts.current.set(e.pointerId, now);
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    if (palm) return;
    sound.unlock();
    const n = round.plate;
    const els = Array.from({ length: n }, (_, i) => bunEl(i));
    const touched = (e.target as Element).closest?.<HTMLElement>('[data-bun]');
    const hit = touched ? Number(touched.dataset.bun) : NaN;
    const free = els.map((el, i) => !!el && !sent.current.has(i));
    let i: number | undefined = free[hit] ? hit : undefined;
    if (i === undefined) {
      const centers = els.map((el) => {
        const r = el?.getBoundingClientRect();
        return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: Infinity, y: Infinity };
      });
      i = nearestBun(centers, free, e.clientX, e.clientY);
    }
    if (i === undefined) return;
    guard.claimPress(e.pointerId);
    send(i, i === hit ? 'bun' : 'plate');
  };

  const offPlate = (e: React.PointerEvent<HTMLElement>) => { contacts.current.delete(e.pointerId); };

  useIdleAssist(assist, () => {
    const i = Array.from({ length: round.plate }, (_, n) => n).find(n => !sent.current.has(n));
    if (i !== undefined) send(i, 'assist');
  });

  return (
    <div className="game feed" ref={root} data-level={round.level} data-need={round.need} data-plate={round.plate}
      onPointerDown={e => result.poke(e, mouth.current)}>
      <div className="eater">
        <span ref={mouth} className="mouth-target">
          <Friend k={eater} size={168} className={`bob${open ? ' open' : ''}`} />
        </span>
        <Wish need={round.need} eaten={eaten} />
      </div>
      <div className="plate-wrap" data-testid="plate" onPointerDown={onPlate} onPointerUp={offPlate} onPointerCancel={offPlate} onLostPointerCapture={offPlate}>
        <div className={`buns buns-${round.plate}`}>
          <div className="plate-art"><Plate /></div>
          {Array.from({ length: round.plate }, (_, i) => (
            <button key={i} type="button" className={`bun${gone.includes(i) ? ' gone' : ''}${eaten >= round.need && !gone.includes(i) ? ' rest' : ''}`}
              aria-label="ぱん" data-bun={i}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); sound.unlock(); send(i); } }}>
              {bread && i === 0 ? <BreadArt bread={bread} /> : <Bun glaze={GLAZE[i % 3]} />}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
