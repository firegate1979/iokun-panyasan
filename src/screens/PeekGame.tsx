// 🌿 いない いない ばあ・どこかな？ — the hiding moment is always shown; a wrong
// bush gives a butterfly, then the friend's ears pop up. Always ends in "ばあ！".
import { useEffect, useRef, useState } from 'react';
import { LINES } from '../audio/lines';
import { sound } from '../audio/sound';
import { makePeekRound, peekLines, startPeek, touchSpot, type PeekPlay } from '../logic/peek';
import { Bush, Cloth } from '../ui/art';
import { Friend, friendName, type FriendKey } from '../ui/Friend';
import { anim, burst, speak, wait } from '../ui/fx';
import { Tap } from '../ui/Tap';
import type { RoundResult } from './WordGame';

export function PeekGame({ level, friends, first, onRound }: {
  level: number; friends: FriendKey[]; first: boolean; onRound: (r: RoundResult) => void;
}) {
  const [round] = useState(() => makePeekRound(level, friends, Math.random));
  const [play, setPlayState] = useState<PeekPlay>(() => startPeek(round));
  const playRef = useRef(play);
  const setPlay = (p: PeekPlay) => { playRef.current = p; setPlayState(p); };
  const [hiding, setHiding] = useState(false);
  const [shown, setShown] = useState<number[]>([]);
  const [fly, setFly] = useState<number | null>(null);
  const busy = useRef(true);
  const root = useRef<HTMLDivElement>(null);
  const target = friendName(round.target);
  const where = peekLines.where(target);

  useEffect(() => {
    let live = true;
    (async () => {
      const intro = first ? [LINES.intro.peek] : [];
      if (round.level <= 0) {
        await speak([...intro], 200);
        if (!live) return;
        setHiding(true); // the cloth comes down over the friend
        await speak([peekLines.inai], 900);
      } else {
        await speak([...intro, peekLines.watch], 1500);
        if (!live) return;
        setHiding(true);
        sound.effect('whoosh');
        await wait(650);
        if (!live) return;
        await speak([where], 300);
      }
      if (live) busy.current = false;
    })();
    return () => { live = false; };
  }, [first, round.level, where]);

  const touch = async (spot: number) => {
    if (busy.current) return;
    const [next, res] = touchSpot(playRef.current, spot);
    if (res.kind === 'ignored') return;
    setPlay(next);
    const el = root.current?.querySelector(`[data-spot="${spot}"]`) ?? null;
    if (res.kind === 'found') {
      busy.current = true;
      setShown((s) => [...s, spot]);
      sound.effect('peek');
      burst(el);
      await speak([round.level <= 0 ? peekLines.baa : peekLines.found], 1700);
      onRound({ firstTry: res.firstTry });
      return;
    }
    busy.current = true;
    anim(el, 'wobble');
    if (res.kind === 'other') {
      setShown((s) => [...s, spot]);
      sound.effect('pop');
      await speak([peekLines.hello(friendName(res.friend)), where], 600);
      setShown((s) => s.filter((x) => x !== spot));
    } else {
      setFly(spot);
      setTimeout(() => setFly(null), 1600);
      sound.effect('flutter');
      await speak([peekLines.butterfly, peekLines.pyoko], 900);
    }
    busy.current = false;
  };

  const spots = Array.from({ length: round.spots }, (_, i) => i);
  return (
    <div className={`game peek spots-${round.spots}`} ref={root} data-level={round.level}>
      <div className="bushes">
        {spots.map((i) => {
          const who = round.hidden[i];
          const up = !hiding || shown.includes(i);
          const ears = play.peeking && i === round.targetSpot && !shown.includes(i);
          return (
            <Tap key={i} className={`hide-spot${play.faded.includes(i) ? ' faded' : ''}`} label={round.level <= 0 ? 'ぬの' : 'くさむら'}
              onTap={() => void touch(i)} data-spot={i} data-target={i === round.targetSpot || undefined} squish={false}>
              {who && (
                <span className={`hider${up ? ' up' : ''}${ears ? ' ears' : ''}`}>
                  <Friend k={who} size={round.level <= 0 ? 170 : 112} className={shown.includes(i) ? 'open' : ''} />
                </span>
              )}
              {round.level <= 0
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
