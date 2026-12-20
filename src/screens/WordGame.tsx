// 🍎 ことばタッチ「どれかな？」 — no text, no buzzer, always ends in success.
import { VehicleCard } from '../ui/VehicleCard';
import { VehicleArt } from './Journey';
import { useIdleAssist } from './useIdleAssist';
import { useEffect, useRef, useState } from 'react';
import { cues } from '../audio/lines';
import { sound } from '../audio/sound';
import { coreWords, offlineWords } from '../audio/packs';
import type { Word } from '../logic/catalog';
import { makeWordRound, startWord, touchWord, type WordPlay } from '../logic/word';
import { Swatch } from '../ui/art';
import { Friend } from '../ui/Friend';
import { anim, burst, speak, wait } from '../ui/fx';
import { Tap } from '../ui/Tap';

export type RoundResult = { firstTry?: boolean; words?: string[]; count?: number };

function Card({ w }: { w: Word }) {
  if (w.cat === 'work') return <VehicleCard id={w.id} />;
  if (w.id === 'w_steam' || w.id === 'w_truck') return <VehicleArt vehicle={w.id === 'w_steam' ? 'train' : 'truck'} />;
  return w.cat === 'color' ? <Swatch color={w.pic} /> : <span className="emoji">{w.pic}</span>;
}

type WordProps = {
  level: number; recent: readonly string[]; first: boolean; assist: boolean; onRound: (r: RoundResult) => void;
};

function OfflineRound(props: WordProps) {
  const [pool, setPool] = useState<readonly Word[]>();
  useEffect(() => {
    let active = true;
    void offlineWords().catch(() => coreWords).then(words => { if (active) setPool(words); });
    return () => { active = false; };
  }, []);
  return pool ? <WordRoundScreen {...props} pool={pool} /> : null;
}

export function WordGame(props: WordProps) {
  return navigator.onLine === false ? <OfflineRound {...props} /> : <WordRoundScreen {...props} />;
}

function WordRoundScreen({ level, recent, first, assist, onRound, pool }: WordProps & { pool?: readonly Word[] }) {
  const [round] = useState(() => makeWordRound(level, recent, Math.random, pool));
  const [play, setPlayState] = useState<WordPlay>(() => startWord(round));
  const playRef = useRef(play);
  const setPlay = (p: WordPlay) => { playRef.current = p; setPlayState(p); };
  const busy = useRef(true);
  const root = useRef<HTMLDivElement>(null);
  const [ask] = useState(() => (round.target ? cues.ask(round.target.id) : cues.book()));
  const lastTouch = useRef(performance.now());

  useEffect(() => {
    let live = true;
    (async () => {
      await speak([...(first ? cues.wordIntro() : []), ask], 300);
      if (live) busy.current = false;
      lastTouch.current = performance.now();
    })();
    sound.prefetch(round.cards.flatMap((w) => [`word.${w.id}.name`, `word.${w.id}.that`, `word.${w.id}.here`]));
    // the child's turn: if nothing happens for a while, ask once more in other words
    const nudge = setInterval(() => {
      if (!live || busy.current || playRef.current.done || !round.target || performance.now() - lastTouch.current < 9000) return;
      lastTouch.current = performance.now();
      anim(root.current?.querySelector('.guide') ?? null, 'hop');
      void sound.say([cues.askAgain(round.target.id)]);
    }, 1000);
    return () => { live = false; clearInterval(nudge); };
  }, [ask, first, round]);

  const repeat = () => {
    lastTouch.current = performance.now();
    anim(root.current?.querySelector('.guide') ?? null, 'hop');
    void sound.say([round.target ? cues.askAgain(round.target.id) : cues.book()]);
  };

  const touch = async (w: Word, assisted = false) => {
    if (busy.current) return;
    const [next, res] = touchWord(playRef.current, w.id);
    if (res.kind === 'ignored') return;
    lastTouch.current = performance.now();
    setPlay(next);
    const el = root.current?.querySelector(`[data-word="${w.id}"]`) ?? null;
    if (res.kind === 'name') {
      anim(el, 'win');
      if (next.done) {
        busy.current = true;
        burst(el);
        await speak(cues.bookDone(w.id), 1600, 'sparkle');
        onRound({ words: next.touched });
      } else void sound.say(cues.named(w.id), 'pop');
      return;
    }
    if (res.kind === 'correct') {
      busy.current = true;
      anim(el, 'win');
      burst(el);
      await speak(cues.correct(w.id), 1800, 'sparkle');
      onRound({ firstTry: assisted ? undefined : res.firstTry, words: [w.id] });
      return;
    }
    // teach: name what was touched, then show where the asked word is
    busy.current = true;
    anim(el, 'wobble');
    await speak(cues.teach(res.touched.id, res.target.id), 700, 'soft');
    await wait(100);
    busy.current = false;
  };

  useIdleAssist(assist, () => {
    const card = round.target ?? round.cards.find(w => !playRef.current.touched.includes(w.id));
    if (card) void touch(card, true);
  });

  const cols = round.cards.length >= 4 ? 'four' : round.cards.length === 3 ? 'three' : 'two';
  return (
    <div className="game word" ref={root} data-level={round.level}>
      <div className="game-top">
        <Tap className="guide" label="もういちど きく" onTap={repeat} data-testid="guide">
          <Friend k="bear" size={96} className="bob" />
          <span className="ear-wave" aria-hidden="true" />
        </Tap>
      </div>
      <div className={`cards ${cols}`}>
        {round.cards.map((w) => {
          const glow = play.hinted && round.target?.id === w.id;
          const faded = play.faded.includes(w.id);
          const seen = round.level === 0 && play.touched.includes(w.id);
          return (
            <Tap key={w.id} className={`card${glow ? ' glow' : ''}${faded ? ' faded' : ''}${seen ? ' seen' : ''}`}
              label={w.name} onTap={() => void touch(w)} data-word={w.id} data-target={round.target?.id === w.id || undefined}>
              <Card w={w} />
            </Tap>
          );
        })}
      </div>
    </div>
  );
}
