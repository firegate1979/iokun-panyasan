// 🥐 パンを どうぞ (1・2・3): tap a bun, or pinch it and let go anywhere — it flies
// to the mouth. The friend stops by itself when full: giving too many cannot happen.
import { useIdleAssist } from './useIdleAssist';
import { useEffect, useRef, useState } from 'react';
import { calleeOf, cues } from '../audio/lines';
import { sound } from '../audio/sound';
import { give, makeFeedRound, startFeed, startSharing, shareBread, type FeedPlay } from '../logic/feed';
import { guard } from '../input/guard';
import type { Bread } from '../logic/journey';
import { BreadArt } from './Journey';
import { Bun, Plate } from '../ui/art';
import { Friend, type FriendKey } from '../ui/Friend';
import { Tap } from '../ui/Tap';
import { anim, burst, speak } from '../ui/fx';
import type { RoundResult } from './WordGame';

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
  useIdleAssist(assist, () => void serve(state.current.served.includes(0) ? 1 : 0, true));
  return <div className="game feed sharing" data-level={4} data-need={2} data-testid="sharing">
    <div className="share-friends">
      {friends.map((friend, seat) => {
        const served = share.served.includes(seat);
        return <Tap key={seat} className={`share-seat${share.helped && !served ? ' invite' : ''}`}
          label={served ? 'ぱんを どうぞ したよ' : 'ひとつ どうぞ'} onTap={() => void serve(seat)}
          data-testid={`share-seat-${seat}`} data-served={served}>
          <Friend k={friend} size={132} className={served ? 'open' : 'bob'} />
          <span className="share-plate"><Plate />{served && <Bun />}</span>
        </Tap>;
      })}
    </div>
    <div className="share-tray" aria-hidden="true">
      <Plate />
      <span>{Array.from({ length: 2 - share.served.length }, (_, i) => <BreadArt key={i} bread={bread} />)}</span>
    </div>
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
  const busy = useRef(true);
  const flying = useRef(0);
  const root = useRef<HTMLDivElement>(null);
  const mouth = useRef<HTMLSpanElement>(null);
  const who = calleeOf(eater);

  useEffect(() => {
    let live = true;
    (async () => {
      await speak(cues.feedStart(who, round.need, first), 300);
      if (live) busy.current = false;
    })();
    sound.prefetch([1, 2, 3].flatMap((n) => cues.bite(who, n, n === round.need).filter((x): x is string => typeof x === 'string'))
      .concat(`${who}.full`, 'feed.leftover'));
    return () => { live = false; };
  }, [first, who, round.need]);

  const send = (i: number, el: HTMLElement) => {
    if (busy.current || gone.includes(i) || play.current.done) return false;
    if (play.current.eaten + flying.current >= play.current.need) {
      anim(el, 'wobble');
      return false;
    }
    flying.current++;
    setGone((g) => [...g, i]);
    setOpen(true);
    const a = el.getBoundingClientRect();
    const b = mouth.current?.getBoundingClientRect();
    const dx = (Number(el.dataset.tx) || 0) + (b ? b.left + b.width / 2 - (a.left + a.width / 2) : 0);
    const dy = (Number(el.dataset.ty) || 0) + (b ? b.top + b.height * 0.66 - (a.top + a.height / 2) : -200);
    el.style.transition = 'transform .5s cubic-bezier(.3,.7,.3,1), opacity .2s .45s';
    el.style.transform = `translate(${dx}px, ${dy}px) scale(.35)`;
    el.style.opacity = '0';
    setTimeout(() => void eat(), 520);
    return true;
  };

  const eat = async () => {
    flying.current--;
    const [next, res] = give(play.current);
    if (res.kind !== 'eat') return;
    play.current = next;
    setEaten(next.eaten);
    setOpen(false);
    const face = root.current?.querySelector('.eater .friend') ?? null;
    anim(face, 'chomp');
    // もぐ音 → なかま「あーむっ！」 → おねえさん「いーち！」
    if (!res.full) {
      void sound.say(cues.bite(who, res.count, false), 'chomp');
      return;
    }
    busy.current = true;
    await speak(cues.bite(who, res.count, true), 600, 'chomp');
    burst(face);
    await speak(cues.fed(who, res.leftover > 0), 2000, 'sparkle');
    onRound({ count: round.need });
  };

  // drag support: pinch a bun and release anywhere — it still flies to the mouth
  const drag = (i: number) => {
    let sx = 0;
    let sy = 0;
    let on = false;
    return {
      onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
        if (!e.isPrimary || busy.current || gone.includes(i)) return;
        sound.unlock();
        sound.effect('puni');
        on = true;
        sx = e.clientX;
        sy = e.clientY;
        e.currentTarget.classList.add('is-down');
        try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      },
      onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
        if (!on) return;
        const el = e.currentTarget;
        el.dataset.tx = String(e.clientX - sx);
        el.dataset.ty = String(e.clientY - sy);
        el.style.transition = 'none';
        el.style.transform = `translate(${el.dataset.tx}px, ${el.dataset.ty}px)`;
      },
      onPointerUp: (e: React.PointerEvent<HTMLElement>) => {
        if (!on) return;
        on = false;
        const el = e.currentTarget;
        el.classList.remove('is-down');
        // released with another finger on the screen, or from the edge: back to the plate
        if (!guard.allow(performance.now()) || !send(i, el)) {
          el.dataset.tx = el.dataset.ty = '0';
          el.style.transition = 'transform .3s';
          el.style.transform = '';
        }
      },
      onPointerCancel: (e: React.PointerEvent<HTMLElement>) => {
        on = false;
        const el = e.currentTarget;
        el.classList.remove('is-down');
        el.dataset.tx = el.dataset.ty = '0';
        el.style.transform = '';
      },
    };
  };

  useIdleAssist(assist, () => {
    const i = Array.from({ length: round.plate }, (_, n) => n).find(n => !gone.includes(n));
    const bun = root.current?.querySelector<HTMLElement>(`[data-bun="${i}"]`);
    if (i !== undefined && bun) send(i, bun);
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
      <div className="plate-wrap">
        <div className="plate-art"><Plate /></div>
        <div className="buns">
          {Array.from({ length: round.plate }, (_, i) => (
            <button key={i} type="button" className={`bun${gone.includes(i) ? ' gone' : ''}${eaten >= round.need && !gone.includes(i) ? ' rest' : ''}`}
              aria-label="ぱん" data-bun={i} {...drag(i)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); send(i, e.currentTarget); } }}>
              {bread && i === 0 ? <BreadArt bread={bread} /> : <Bun glaze={['#f0bd76', '#f3c886', '#eab56a'][i % 3]} />}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
