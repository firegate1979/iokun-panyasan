// 🍎 ことばタッチ「どれかな？」 — no text, no buzzer, always ends in success.
import { useEffect, useRef, useState } from 'react';
import { LINES } from '../audio/lines';
import { sound } from '../audio/sound';
import type { Word } from '../logic/catalog';
import { makeWordRound, startWord, touchWord, wordLines, type WordPlay } from '../logic/word';
import { Swatch } from '../ui/art';
import { Friend } from '../ui/Friend';
import { anim, burst, pickOne, speak, wait } from '../ui/fx';
import { Tap } from '../ui/Tap';

export type RoundResult = { firstTry: boolean; words?: string[]; count?: number };

function Card({ w }: { w: Word }) {
  return w.cat === 'color' ? <Swatch color={w.pic} /> : <span className="emoji">{w.pic}</span>;
}

export function WordGame({ level, recent, first, onRound }: {
  level: number; recent: readonly string[]; first: boolean; onRound: (r: RoundResult) => void;
}) {
  const [round] = useState(() => makeWordRound(level, recent, Math.random));
  const [play, setPlayState] = useState<WordPlay>(() => startWord(round));
  const playRef = useRef(play);
  const setPlay = (p: WordPlay) => { playRef.current = p; setPlayState(p); };
  const busy = useRef(true);
  const root = useRef<HTMLDivElement>(null);
  const ask = round.target ? wordLines(round.target).ask : LINES.bookIntro;

  useEffect(() => {
    let live = true;
    (async () => {
      const intro: string[] = first ? [LINES.intro.word] : [];
      await speak([...intro, ask], 300);
      if (live) busy.current = false;
    })();
    sound.prefetch(round.cards.flatMap((w) => Object.values(wordLines(w))));
    return () => { live = false; };
  }, [ask, first, round]);

  const repeat = () => {
    anim(root.current?.querySelector('.guide') ?? null, 'hop');
    void sound.say(ask);
  };

  const touch = async (w: Word) => {
    if (busy.current) return;
    const [next, res] = touchWord(playRef.current, w.id);
    if (res.kind === 'ignored') return;
    setPlay(next);
    const el = root.current?.querySelector(`[data-word="${w.id}"]`) ?? null;
    if (res.kind === 'name') {
      anim(el, 'win');
      sound.effect('pop');
      if (next.done) {
        busy.current = true;
        burst(el);
        sound.effect('sparkle');
        await speak([wordLines(w).name, pickOne(LINES.praise)], 1600);
        onRound({ firstTry: true, words: next.touched });
      } else void sound.say(wordLines(w).name);
      return;
    }
    if (res.kind === 'correct') {
      busy.current = true;
      anim(el, 'win');
      burst(el);
      sound.effect('sparkle');
      await speak([wordLines(w).name, pickOne(LINES.praise)], 1800);
      onRound({ firstTry: res.firstTry, words: [w.id] });
      return;
    }
    // teach: name what was touched, then show where the asked word is
    busy.current = true;
    anim(el, 'wobble');
    sound.effect('soft');
    await speak([wordLines(res.touched).thatIs, wordLines(res.target).here], 700);
    await wait(100);
    busy.current = false;
  };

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
