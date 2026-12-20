// 🥐 パンを どうぞ (1・2・3): touch a bun — it flies to the mouth the moment a finger
// lands. Touch the plate anywhere and the nearest bun goes. Several quick touches
// all fly; the counting follows in order. The friend stops by itself when full:
// giving too many cannot happen.
import { useIdleAssist } from './useIdleAssist';
import { useEffect, useRef, useState } from 'react';
import { calleeOf, cues } from '../audio/lines';
import { sound } from '../audio/sound';
import { give, makeFeedRound, nearestBun, nextSeat, startFeed, startSharing, shareBread, type FeedPlay } from '../logic/feed';
import { guard, instantOk } from '../input/guard';
import type { Bread } from '../logic/journey';
import { BreadArt } from './Journey';
import { Bun, Plate } from '../ui/art';
import { Friend, type FriendKey } from '../ui/Friend';
import { Tap } from '../ui/Tap';
import { anim, burst, speak, wait } from '../ui/fx';
import type { RoundResult } from './WordGame';

/** Contacts landing this close together are one hand. */
const PALM_MS = 120;

type FeedProps = {
  level: number; bread?: Bread; eater: FriendKey; first: boolean; assist: boolean; onRound: (r: RoundResult) => void;
};

export function FeedGame(props: FeedProps) {
  return props.level === 4 ? <ShareFeed {...props} /> : <CountFeed {...props} />;
}

function ShareFeed({ bread, eater, assist, onRound }: FeedProps) {
  const [share, setShare] = useState(startSharing);
  const state = useRef(startSharing);
  const alive = useRef(true);
  const usedAssist = useRef(false);
  const tray = useRef<HTMLSpanElement>(null);
  const [friends] = useState<[FriendKey, FriendKey]>(() => [eater, eater === 'rabbit' ? 'bear' : 'rabbit']);
  useEffect(() => {
    alive.current = true;
    void sound.say(['feed.share']);
    return () => { alive.current = false; };
  }, []);
  const serve = async (seat: number, assisted = false) => {
    const previous = state.current;
    const next = shareBread(previous, seat);
    if (next === previous) return;
    state.current = next;
    usedAssist.current ||= assisted;
    setShare(next);
    if (next.served.length === previous.served.length) {
      void sound.say(['feed.share']);
      return;
    }
    if (next.served.length === 2) {
      await speak(['feed.share-done'], 1000, 'chomp');
      if (alive.current) onRound({ count: 2, firstTry: usedAssist.current ? undefined : !next.helped });
    } else {
      void sound.say([assisted ? 'feed.share' : `${calleeOf(friends[seat])}.eat1`], 'chomp');
    }
  };
  // one action: touching the bread itself hands it to the friend still waiting
  const serveNext = () => {
    const seat = nextSeat(state.current);
    if (seat === undefined) return;
    anim(tray.current, 'hop');
    void serve(seat);
  };
  useIdleAssist(assist, () => void serve(state.current.served.includes(0) ? 1 : 0, true));
  return <div className="game feed sharing" data-level={4} data-need={2} data-testid="sharing">
    <div className="share-friends">
      {friends.map((friend, seat) => {
        const served = share.served.includes(seat);
        return <Tap key={seat} instant className={`share-seat${share.helped && !served ? ' invite' : ''}`}
          label={served ? 'ぱんを どうぞ したよ' : 'ひとつ どうぞ'} onTap={() => void serve(seat)}
          data-testid={`share-seat-${seat}`} data-served={served}>
          <Friend k={friend} size={132} className={served ? 'open' : 'bob'} />
          <span className="share-plate"><Plate />{served && <Bun />}</span>
        </Tap>;
      })}
    </div>
    <Tap instant className="share-tray" label="ぱんを どうぞ" data-testid="share-bread" data-left={2 - share.served.length} onTap={serveNext}>
      <Plate />
      <span ref={tray}>{Array.from({ length: 2 - share.served.length }, (_, i) => <BreadArt key={i} bread={bread} />)}</span>
    </Tap>
  </div>;
}

function CountFeed({ level, bread, eater, first, assist, onRound }: {
  level: number; bread?: Bread; eater: FriendKey; first: boolean; assist: boolean; onRound: (r: RoundResult) => void;
}) {
  const [round] = useState(() => makeFeedRound(level));
  const play = useRef<FeedPlay>(startFeed(round));
  const [eaten, setEaten] = useState(0);
  const [gone, setGone] = useState<number[]>([]);
  const [open, setOpen] = useState(false);
  // Each bun's own state guards it (a bun can fly once); nothing else ever locks input.
  const sent = useRef(new Set<number>());
  const flying = useRef(0);
  const meal = useRef<Promise<void>>(Promise.resolve());
  const alive = useRef(true);
  const root = useRef<HTMLDivElement>(null);
  const mouth = useRef<HTMLSpanElement>(null);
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

  const send = (i: number) => {
    const el = bunEl(i);
    if (!el || sent.current.has(i) || play.current.done) return false;
    if (play.current.eaten + flying.current >= play.current.need) {
      // full: the bun just wobbles with a soft sound (never a buzzer)
      anim(el, 'wobble');
      sound.effect('puni');
      return false;
    }
    sent.current.add(i);
    flying.current++;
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
      await speak(cues.bite(who, res.count, flying.current > 0), 650, 'chomp', 1900);
      return;
    }
    await speak(cues.bite(who, res.count, true), 600, 'chomp');
    burst(face);
    await speak(cues.fed(who, res.leftover > 0), 2000, 'sparkle');
    if (alive.current) onRound({ count: round.need });
  };

  // The whole plate is one big target: the touched bun, or the nearest one still there.
  // Contacts that land together (a palm, two fingers at once) are one touch.
  const contacts = useRef(new Map<number, number>());
  const onPlate = (e: React.PointerEvent<HTMLElement>) => {
    if (!instantOk(e.clientX, e.clientY)) return;
    const now = performance.now();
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
    guard.claimPress(e.currentTarget, e.pointerId);
    const el = els[i];
    if (el && !play.current.done && !send(i)) return;
    if (play.current.done && el) {
      anim(el, 'wobble');
      sound.effect('puni');
    }
  };

  const offPlate = (e: React.PointerEvent<HTMLElement>) => { contacts.current.delete(e.pointerId); };

  useIdleAssist(assist, () => {
    const i = Array.from({ length: round.plate }, (_, n) => n).find(n => !sent.current.has(n));
    if (i !== undefined) send(i);
  });

  return (
    <div className="game feed" ref={root} data-level={round.level} data-need={round.need}>
      <div className="eater">
        <span ref={mouth} className="mouth-target">
          <Friend k={eater} size={168} className={`bob${open ? ' open' : ''}`} />
        </span>
        <div className="wish" aria-hidden="true">
          {Array.from({ length: round.need }, (_, i) => <i key={i} className={i < eaten ? 'on' : ''} />)}
        </div>
      </div>
      <div className="plate-wrap" data-testid="plate" onPointerDown={onPlate} onPointerUp={offPlate} onPointerCancel={offPlate} onLostPointerCapture={offPlate}>
        <div className={`buns buns-${round.plate}`}>
          <div className="plate-art"><Plate /></div>
          {Array.from({ length: round.plate }, (_, i) => (
            <button key={i} type="button" className={`bun${gone.includes(i) ? ' gone' : ''}${eaten >= round.need && !gone.includes(i) ? ' rest' : ''}`}
              aria-label="ぱん" data-bun={i}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); sound.unlock(); send(i); } }}>
              {bread && i === 0 ? <BreadArt bread={bread} /> : <Bun glaze={['#f0bd76', '#f3c886', '#eab56a'][i % 3]} />}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
