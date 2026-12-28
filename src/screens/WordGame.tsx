// 🍎 ことばタッチ「どれかな？」 — no text, no buzzer, always ends in success.
import { VehicleCard } from '../ui/VehicleCard';
import { VehicleArt } from './Journey';
import { useIdleAssist } from './useIdleAssist';
import { useEffect, useRef, useState } from 'react';
import { cues } from '../audio/lines';
import { sound } from '../audio/sound';
import { coreWords, offlineWordContent } from '../audio/packs';
import type { Word } from '../logic/catalog';
import { makeWordRound, startWord, touchWord, type WordPlay } from '../logic/word';
import { Swatch } from '../ui/art';
import { Friend } from '../ui/Friend';
import { anim, burst, speak } from '../ui/fx';
import { Tap } from '../ui/Tap';

import type { Observation } from '../picnic/protocol';

export type RoundResult = { firstTry?: boolean; level?: number; words?: string[]; count?: number; assisted?: boolean; observation?: Observation };

export function WordPicture({ w, phrase }: { w: Word; phrase?: NonNullable<WordPlay['round']['phrase']> }) {
  const example = phrase?.cards.find(c => c.label === w.name);
  if (example?.color) return <svg viewBox="0 0 120 90" aria-hidden="true">
    {example.pic === 'car' ? <>
      <path d="M17 45h14l12-21h38l16 21h9q6 0 6 7v15H11V52q0-7 6-7Z" fill={example.color} />
      <path d="M40 44l9-15h27l11 15Z" fill="#d5f4ff" />
      <circle cx="33" cy="66" r="12" fill="#403b54" /><circle cx="90" cy="66" r="12" fill="#403b54" />
    </> : <>
      <path d="M13 54h96L91 78H33Z" fill={example.color} />
      <path d="M59 48V10L27 48Z" fill="#ffc066" /><path d="M66 20v28h28Z" fill={example.color} />
    </>}
  </svg>;
  if (example?.actor) return <span className={`phrase-friend ${example.pic === '🥐' ? 'phrase-chew' : 'phrase-sleep'}`}>
    <Friend k={example.actor} size={94} /><span className="emoji" aria-hidden="true">{example.pic}</span>
  </span>;
  if (example) return <span className={`emoji phrase-picture${example.small ? ' small' : ''}`}>{example.pic}</span>;
  if (['w_trex', 'w_trike', 'w_stego', 'w_ptera'].includes(w.id)) return <Dinosaur id={w.id} />;
  if (w.cat === 'work') return <VehicleCard id={w.id} />;
  if (w.id === 'w_steam' || w.id === 'w_truck') return <VehicleArt vehicle={w.id === 'w_steam' ? 'train' : 'truck'} />;
  return w.cat === 'color' ? <Swatch color={w.pic} /> : <span className="emoji">{w.pic}</span>;
}

function Dinosaur({ id }: { id: string }) {
  const trex = id === 'w_trex';
  const trike = id === 'w_trike';
  const flyer = id === 'w_ptera';
  const hide = trex ? '#739476' : trike ? '#a68ad2' : flyer ? '#d98267' : '#76afc3';
  return <svg viewBox="0 0 126 102" aria-hidden="true">
    {flyer ? <>
      <path d="M61 57Q47 24 6 22L24 52l21 4 13 21 10-16 23 2 27-34q-33 1-53 24Z" fill={hide} />
      <path d="M62 52 73 24 78 45 104 52 73 60Z" fill="#f4aa80" />
      <circle cx="76" cy="49" r="2.9" fill="#40354b" />
    </> : <>
      <path d="M57 62Q28 55 8 42q9 31 44 35Z" fill={hide} />
      {id === 'w_stego' && <path d="m31 64 1-19 14 10 3-23 14 18 9-20 10 26 8-12 3 21Z" fill="#e8ae67" />}
      <ellipse cx="66" cy={trex ? 60 : 69} rx="29" ry="20" fill={hide} />
      <path d="M51 72h13l-3 19H46Zm22 0h14l9 19H78Z" fill={hide} />
      {trex && <path d="M69 58 75 27q7-16 31-14l14 13-5 17H91l-4 24Z" fill={hide} />}
      {trex && <path d="m90 54 12 6-3 7-13-7Z" fill="#638366" />}
      {!trex && <ellipse cx="98" cy="59" rx="17" ry="12" fill={hide} />}
      {trike && <path d="m80 58-10-17 11-6 16 10-2 17Zm18-9 10-12-3 13Zm12 7 14-5-10 11Z" fill="#d9c9f0" />}
      <circle cx="103" cy={trex ? 26 : 56} r="3.4" fill="#40354b" />
    </>}
  </svg>;
}

type WordProps = {
  known?: ReadonlySet<string>; level: number; recent: readonly string[]; first: boolean; assist: boolean; onRound: (r: RoundResult) => void;
};

function OfflineRound(props: WordProps) {
  const [content, setContent] = useState<Awaited<ReturnType<typeof offlineWordContent>>>();
  useEffect(() => {
    let active = true;
    void offlineWordContent().catch(() => ({words: coreWords, phrases: new Set<string>()}))
      .then(ready => { if (active) setContent(ready); });
    return () => { active = false; };
  }, []);
  return content ? <WordRoundScreen {...props} pool={content.words} cachedPhrases={content.phrases} /> : null;
}

export function WordGame(props: WordProps) {
  return navigator.onLine === false ? <OfflineRound {...props} /> : <WordRoundScreen {...props} />;
}

function WordRoundScreen({ level, recent, first, assist, onRound, pool, known, cachedPhrases }: WordProps & { pool?: readonly Word[]; cachedPhrases?: ReadonlySet<string> }) {
  const [round] = useState(() => makeWordRound(level, recent, Math.random, pool, known, cachedPhrases));
  const [play, setPlayState] = useState<WordPlay>(() => startWord(round));
  const playRef = useRef(play);
  const setPlay = (p: WordPlay) => { playRef.current = p; setPlayState(p); };
  const settled = useRef(false);
  const askStarted = useRef(!round.target);
  const partial = useRef(false);
  const root = useRef<HTMLDivElement>(null);
  const [ask] = useState(() => (round.phrase ? `phrase.${round.phrase.id}.ask` : round.target ? cues.ask(round.target.id) : cues.book()));
  const lastTouch = useRef(performance.now());

  useEffect(() => {
    let live = true;
    (async () => {
      if (first && round.target) {
        const intro = sound.say(cues.wordIntro());
        if (sound.running) {
          await intro;
          if (!live || askStarted.current) return;
        }
      }
      if (!live || askStarted.current) return;
      askStarted.current = true;
      void sound.say([ask]);
      lastTouch.current = performance.now();
    })();
    sound.prefetch(round.cards.flatMap((w) => [`word.${w.id}.name`, `word.${w.id}.that`, `word.${w.id}.here`]));
    // the child's turn: if nothing happens for a while, ask once more in other words
    const nudge = setInterval(() => {
      if (!live || settled.current || !askStarted.current || playRef.current.done || !round.target || performance.now() - lastTouch.current < 9000) return;
      lastTouch.current = performance.now();
      anim(root.current?.querySelector('.guide') ?? null, 'hop');
      void sound.say([round.phrase ? ask : cues.askAgain(round.target.id)]);
    }, 1000);
    return () => { live = false; clearInterval(nudge); };
  }, [ask, first, round]);

  const repeat = () => {
    askStarted.current = true;
    lastTouch.current = performance.now();
    anim(root.current?.querySelector('.guide') ?? null, 'hop');
    void sound.say([round.phrase ? ask : round.target ? cues.askAgain(round.target.id) : cues.book()]);
  };

  const finishRound = useRef<() => void>(() => {});

  const touch = async (w: Word, assisted = false) => {
    if (settled.current) {
      finishRound.current();
      return;
    }
    const el = root.current?.querySelector(`[data-word="${w.id}"]`) ?? null;
    // Before the target word has started playing (e.g. during intro), never stay silent:
    // if they hit the right card, celebrate immediately; otherwise bounce, skip intro, and ask now without counting a miss.
    if (!askStarted.current && round.target && w.id !== round.target.id && !assisted) {
      askStarted.current = true;
      lastTouch.current = performance.now();
      anim(el, 'wobble');
      sound.effect('puni');
      void sound.say([ask]);
      return;
    }
    askStarted.current = true;
    const [next, res] = touchWord(playRef.current, w.id);
    if (res.kind === 'ignored') return;
    if (round.phrase && !assisted && playRef.current.misses === 0 && res.kind === 'teach') {
      partial.current = w.id === 'phrase-1' || w.id === 'phrase-2';
    }
    lastTouch.current = performance.now();
    setPlay(next);
    if (res.kind === 'name') {
      anim(el, 'win');
      if (next.done) {
        settled.current = true;
        burst(el);
        let done = false;
        const result: RoundResult = { words: next.touched, firstTry: assisted ? undefined : true, level: round.level };
        const proceed = () => { if (!done) { done = true; onRound(result); } };
        const settledAt = performance.now();
        finishRound.current = () => { if (performance.now() - settledAt >= 300) proceed(); };
        await speak(cues.bookDone(w.id), 1600, 'sparkle');
        // a finished picture book counts: two of them bring the questions (L1) back
        proceed();
      } else void sound.say(cues.named(w.id), 'pop');
      return;
    }
    if (res.kind === 'correct') {
      settled.current = true;
      anim(el, 'win');
      burst(el);
      let done = false;
      const result: RoundResult = { firstTry: assisted ? undefined : res.firstTry, words: round.phrase?.words ?? [w.id], level: round.level,
        observation: round.phrase ? { key: 'twoWordPartial', hit: partial.current } : undefined };
      const proceed = () => { if (!done) { done = true; onRound(result); } };
      const settledAt = performance.now();
      finishRound.current = () => { if (performance.now() - settledAt >= 300) proceed(); };
      await speak(round.phrase ? [`phrase.${round.phrase.id}.done`] : cues.correct(w.id), 1800, 'sparkle');
      proceed();
      return;
    }
    // teach: name what was touched, then show where the asked word is — never lock input during the narration
    anim(el, 'wobble');
    void sound.say(round.phrase ? [`phrase.${round.phrase.id}.here`] : cues.teach(res.touched.id, res.target.id), 'soft');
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
            <Tap key={w.id} instant squish={false} className={`card${glow ? ' glow' : ''}${faded ? ' faded' : ''}${seen ? ' seen' : ''}`}
              label={w.name} onTap={() => void touch(w)} data-word={w.id} data-target={round.target?.id === w.id || undefined}>
              <WordPicture w={w} phrase={round.phrase} />
            </Tap>
          );
        })}
      </div>
    </div>
  );
}
