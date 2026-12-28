// 🌿 いない いない ばあ・どこかな？ — the hiding moment is always shown; a wrong
// bush gives a butterfly, then the friend's ears pop up. Always ends in "ばあ！".
import { useIdleAssist } from './useIdleAssist';
import { useEffect, useRef, useState } from 'react';
import { BAA_HOLD, calleeOf, cues } from '../audio/lines';
import { sound } from '../audio/sound';
import { EFFECT_LEAD } from '../audio/timing';
import { makePeekRound, slotsAfterSwap, startPeek, touchSpot, type PeekPlay } from '../logic/peek';
import { Bush, Cloth } from '../ui/art';
import { Friend, type FriendKey } from '../ui/Friend';
import { anim, burst, speak, wait } from '../ui/fx';
import { Tap } from '../ui/Tap';
import type { RoundResult } from './WordGame';

/** L4: the one slow swap of two hiding places (eyes can follow it). */
export const SWAP_MS = 1600;

export function PeekGame({ level, friends, first, assist, onRound, tent = false }: {
  level: number; tent?: boolean; friends: FriendKey[]; first: boolean; assist: boolean; onRound: (r: RoundResult) => void;
}) {
  const [round] = useState(() => makePeekRound(level, friends, Math.random));
  const [play, setPlayState] = useState<PeekPlay>(() => startPeek(round));
  const playRef = useRef(play);
  const setPlay = (p: PeekPlay) => { playRef.current = p; setPlayState(p); };
  const [hiding, setHiding] = useState(false);
  const [shown, setShown] = useState<number[]>([]);
  const [fly, setFly] = useState<number | null>(null);
  const [shift, setShift] = useState<Record<number, number>>({});
  const [shuffles, setShuffles] = useState(0);
  const hidingDone = useRef(false);
  const settled = useRef(false);
  const oldSpot = round.swap ? slotsAfterSwap(round)[round.targetSpot] : undefined;
  const oldSpotTap = useRef(false);
  const root = useRef<HTMLDivElement>(null);
  const [where] = useState(() => cues.where(round.target));

  useEffect(() => {
    let live = true;
    (async () => {
      const intro = cues.peekIntro(first);
      if (round.level <= 0) {
        if (intro.length) void sound.say(intro);
        setHiding(true); // the cloth comes down right away over the friend
        await wait(350);
        if (!live) return;
        hidingDone.current = true;
        void sound.say([where]);
      } else {
        void sound.say([...intro, 'peek.watch']);
        await wait(intro.length ? 300 : 150);
        if (!live) return;
        setHiding(true);
        // いなーい、いなーい…… while they hide (never blocks tapping once hidden)
        void sound.say(cues.inai(), 'whoosh');
        await wait(450);
        if (!live) return;
        const positions: Record<number, number> = {};
        for (const swap of [round.swap, round.secondSwap]) {
          if (!swap) continue;
          await wait(250);
          if (!live) return;
          const [x, y] = swap;
          const spot = (i: number) => root.current?.querySelector<HTMLElement>(`[data-spot="${i}"]`);
          const a = spot(x), b = spot(y);
          const dx = (b?.getBoundingClientRect().left ?? 0) - (a?.getBoundingClientRect().left ?? 0);
          for (const [i, el, delta, arc] of [[x, a, dx, -104], [y, b, -dx, 0]] as const) {
            const from = positions[i] ?? 0;
            positions[i] = from + delta;
            el?.animate([
              { translate: `${from}px 0px`, zIndex: arc ? '3' : '1' },
              { translate: `${from + delta / 2}px ${arc}px`, zIndex: arc ? '3' : '1' },
              { translate: `${positions[i]}px 0px`, zIndex: arc ? '3' : '1' },
            ], { duration: SWAP_MS, easing: 'ease-in-out' });
          }
          sound.effect('whoosh');
          setShift({ ...positions });
          setShuffles(n => n + 1);
          await wait(SWAP_MS + 200);
          if (!live) return;
        }
        hidingDone.current = true;
        void sound.say([where]);
      }
    })();
    sound.prefetch([`${calleeOf(round.target)}.baa`, 'peek.found1', 'peek.found2', 'io.found', 'peek.inai']);
    return () => { live = false; };
  }, [first, round.level, round.target, round.swap, round.secondSwap, where]);

  const touch = async (spot: number, assisted = false) => {
    if (settled.current) return;
    const el = root.current?.querySelector(`[data-spot="${spot}"]`) ?? null;
    if (!hidingDone.current) {
      // During the brief hiding/swap animation, rustle the bush so taps always feel alive.
      anim(el, 'wobble');
      sound.effect('puni');
      return;
    }
    const [next, res] = touchSpot(playRef.current, spot);
    if (res.kind === 'ignored') return;
    if (!assisted && playRef.current.misses === 0) oldSpotTap.current = spot === oldSpot;
    setPlay(next);
    if (res.kind === 'found') {
      settled.current = true;
      if (round.level <= 0) {
        // the classic: いなーい、いなーい…… (hold) → the friend's own ばあっ！ → みーつけた！
        await speak(cues.inai(), 600);
        // the hold: silence, then the reveal chime lands just before the friend's voice
        await wait((BAA_HOLD - EFFECT_LEAD.peek) * 1000);
      }
      setShown((s) => [...s, spot]);
      burst(el);
      await speak(cues.baa(round.target), 1700, 'peek');
      onRound({ firstTry: assisted ? undefined : round.spots === 1 ? true : res.firstTry,
        observation: oldSpot === undefined ? undefined : { key: 'preSwapTap', hit: oldSpotTap.current } });
      return;
    }
    // Never lock other bushes while the wrong-bush narration plays.
    anim(el, 'wobble');
    if (res.kind === 'other') {
      setShown((s) => [...s, spot]);
      void speak(cues.other(res.friend, round.target), 600, 'pop').then(() => {
        setShown((s) => s.filter((x) => x !== spot));
      });
    } else {
      setFly(spot);
      setTimeout(() => setFly(null), 1600);
      void sound.say(cues.butterfly(), 'flutter');
    }
  };

  useIdleAssist(assist, () => void touch(round.targetSpot, true));

  const spots = Array.from({ length: round.spots }, (_, i) => i);
  return (
    <div className={`game peek spots-${round.spots}${round.swap ? ' shuffle' : ''}`} ref={root} data-level={round.level}
      data-swapped={shuffles > 0 || undefined} data-shuffles={shuffles}>
      <div className="bushes">
        {spots.map((i) => {
          const who = round.hidden[i];
          const up = !hiding || shown.includes(i);
          const ears = play.peeking && i === round.targetSpot && !shown.includes(i);
          return (
            <Tap key={i} instant className={`hide-spot${play.faded.includes(i) ? ' faded' : ''}`} label={tent ? 'てんと' : round.level <= 0 ? 'ぬの' : 'くさむら'}
              onTap={() => void touch(i)} data-spot={i} data-target={i === round.targetSpot || undefined} squish={false}
              style={shift[i] === undefined ? undefined : { translate: `${shift[i]}px 0px` }}>
              {who && (() => {
                const hider = <span className={`hider${up ? ' up' : ''}${ears ? ' ears' : ''}`}>
                  <Friend k={who} size={round.level <= 0 ? 170 : 112} className={shown.includes(i) ? 'open' : ''} />
                </span>;
                // behind a bush nothing may show below it (the friend is found by watching, not by its chin)
                return round.level > 0 && !tent ? <span className="hider-box" aria-hidden="true">{hider}</span> : hider;
              })()}
              {tent ? <span className={`hide-tent${up ? ' tent-open' : ''}`} aria-hidden="true"><i /><i /></span> : round.level <= 0
                ? <span className={`cloth${hiding && !shown.includes(i) ? ' down' : ''}`}><Cloth /></span>
                : <span className="bush"><Bush /></span>}
              {fly === i && <span className="butterfly" aria-hidden="true">🦋</span>}
            </Tap>
          );
        })}
      </div>
    </div>
  );
}
