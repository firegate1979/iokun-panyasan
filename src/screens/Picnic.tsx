import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { sound } from '../audio/sound';
import { prizeAt } from '../logic/gacha';
import { PrizeArt } from './Gacha';
import { dayKey, prizeProgress, type Save } from '../logic/save';
import { motorMedian, result, type Form, type Item, type Probe } from '../picnic/protocol';
import { picnicCues, picnicTasks, type Task } from '../picnic/tasks';
import { Bun, Bush, HouseIcon } from '../ui/art';
import { Friend } from '../ui/Friend';
import { Tap } from '../ui/Tap';
import { ComboShape, VehicleArt } from './Journey';
import { NumberPlate } from './OlderSteps';
import { WordPicture } from './WordGame';
import './Picnic.css';

export function PicnicInvite({ start, skip }: { start: () => void; skip: () => void }) {
  useEffect(() => {
    sound.prefetch([picnicCues.invite]);
    const request = () => {
      if (!sound.running) return;
      if (!sound.voice.speaking) void sound.say([picnicCues.invite], 'chime');
    };
    const timer = setTimeout(request, 350);
    // A first visit may still need a gesture before the browser allows audio.
    const onInput = () => { window.removeEventListener('pointerup', onInput); setTimeout(() => { if (live) request(); }, 650); };
    let live = true;
    window.addEventListener('pointerup', onInput);
    return () => { live = false; clearTimeout(timer); window.removeEventListener('pointerup', onInput); };
  }, []);
  return <aside className="picnic-invite" aria-label="くるりごうの わくわくぴくにっくびん" data-testid="picnic-invite">
    <div className="picnic-airship" aria-hidden="true"><VehicleArt vehicle="airship" /></div>
    <Tap instant quiet label="ぴくにっくへ いく" className="picnic-basket" data-testid="picnic-start" onTap={start}>
      <span aria-hidden="true">🎈</span><span aria-hidden="true">🧺</span><i aria-hidden="true">✦</i>
    </Tap>
    <Tap quiet label="いつもの ひろばで あそぶ" className="picnic-back" data-testid="picnic-skip" onTap={skip}><HouseIcon /></Tap>
  </aside>;
}

function sessionId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('');
}

const motorPositions = [[50, 31], [70, 46], [62, 64], [38, 64], [30, 46]];
type Phase = 'motor' | 'prompt' | 'hide' | 'move' | 'choose' | 'spark' | 'finish' | 'gift';

export function Picnic({ save, form, hasPrize, complete, leave }: {
  save: Save; form: Form; hasPrize: boolean; complete: (probe: Probe) => void; leave: () => void;
}) {
  const [run] = useState(() => ({ tasks: picnicTasks(save, form), sessionId: sessionId() }));
  const [phase, setPhase] = useState<Phase>('motor');
  const [motor, setMotor] = useState(0);
  const [step, setStep] = useState(0);
  const [bun, setBun] = useState(false);
  const [heard, setHeard] = useState(true);
  const [peek, setPeek] = useState(false);
  const times = useRef<number[]>([]);
  const items = useRef<Item[]>([]);
  const interactive = useRef(false);
  const appeared = useRef(0);
  const task = run.tasks[step];

  useEffect(() => {
    void sound.say([picnicCues.invite], 'propeller');
    sound.prefetch(run.tasks.flatMap(t => 'voice' in t ? [t.voice] : []));
    return () => sound.hush();
  }, [run]);
  useEffect(() => {
    if (phase !== 'motor') return;
    const timer = setTimeout(() => {
      appeared.current = performance.now();
      interactive.current = true;
      setBun(true);
    }, 420);
    return () => clearTimeout(timer);
  }, [motor, phase]);
  useEffect(() => {
    if (phase !== 'prompt' || !task) return;
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    setPeek(false);
    const ready = (available = true) => {
      if (!live) return;
      setHeard(available);
      setPhase('choose');
    };
    if (task.kind === 'peek') {
      void sound.say([picnicCues.ready]);
      timer = setTimeout(() => { if (live) setPhase('hide'); }, 950);
    } else if (task.kind === 'word' || task.kind === 'number' && task.id === 'breadPlate') {
      void sound.say([task.voice]).then(ready, () => ready(false));
    } else {
      if (task.kind === 'match') void sound.say([picnicCues.match]);
      timer = setTimeout(() => ready(), 0);
    }
    return () => { live = false; clearTimeout(timer); };
  }, [step, phase, task]);
  useEffect(() => {
    if (phase !== 'hide' && phase !== 'move') return;
    if (phase === 'hide') void sound.say([picnicCues.hide], 'whoosh');
    const next = phase === 'hide' && task?.id === 'peek2' ? 'move' : 'choose';
    const timer = setTimeout(() => {
      if (phase === 'move') setPeek(true);
      setPhase(next);
    }, phase === 'hide' ? 950 : 1050);
    return () => clearTimeout(timer);
  }, [phase, task]);
  useEffect(() => {
    if (phase !== 'choose' && phase !== 'finish') return;
    appeared.current = performance.now();
    interactive.current = true;
    if (phase === 'finish') void sound.say([picnicCues.finish], 'chime');
    return () => { interactive.current = false; };
  }, [phase]);
  useEffect(() => {
    if (phase !== 'spark' && phase !== 'gift') return;
    const timer = setTimeout(() => {
      if (phase === 'gift') return leave();
      if (step + 1 >= run.tasks.length) setPhase('finish');
      else { setStep(step + 1); setPhase('prompt'); }
    }, phase === 'gift' ? 2300 : 1040);
    return () => clearTimeout(timer);
  }, [phase, run, step, leave]);

  const motorTap = () => {
    if (!interactive.current) return;
    interactive.current = false;
    times.current.push(performance.now() - appeared.current);
    sound.effect('sparkle');
    setBun(false);
    if (motor + 1 === motorPositions.length) setPhase('prompt');
    else setMotor(n => n + 1);
  };
  const choose = (index: number) => {
    if (!interactive.current || phase !== 'choose') {
      // Never leave a tap dead during prompt/hide/move: gentle feedback sound without corrupting the measurement.
      if (phase === 'prompt' || phase === 'hide' || phase === 'move') sound.effect('puni');
      return;
    }
    interactive.current = false;
    // If the browser couldn't play a listening prompt, use a visual cue and skip that measurement.
    if (heard || task.kind !== 'word' && task.id !== 'breadPlate') {
      items.current.push(result(form, task.id, index === task.answer, performance.now() - appeared.current));
    }
    void sound.say([picnicCues.praise], 'sparkle');
    setPhase('spark');
  };
  const deliver = () => {
    if (!interactive.current) return;
    interactive.current = false;
    complete({ sessionId: run.sessionId, form, day: dayKey(), motorMs: motorMedian(times.current), items: items.current });
    void sound.say([hasPrize ? picnicCues.open : picnicCues.party], 'sparkle');
    setPhase('gift');
  };
  const option = (i: number, image: ReactNode, label = 'これ') =>
    <Tap key={i} instant quiet className="picnic-card" label={label} data-testid="picnic-choice"
      onTap={() => choose(i)}>{image}</Tap>;

  const [x, y] = motorPositions[motor];
  return <section className="picnic-screen" aria-label="くるりごうの わくわくぴくにっくびん" data-testid="picnic"
    data-step={phase === 'motor' ? 'motor' : phase === 'finish' || phase === 'gift' ? phase : task?.id} data-phase={phase}>
    {(phase === 'motor' || phase === 'prompt' || phase === 'hide' || phase === 'move' || phase === 'choose') &&
      <Tap quiet className="picnic-back" label="ひろばへ もどる" onTap={leave}><HouseIcon /></Tap>}
    {phase === 'motor' && <>
      <VehicleArt vehicle="airship" />
      <div className="picnic-lights" aria-hidden="true">{motorPositions.map((_, i) => <span key={i} data-lit={i < motor} />)}</div>
      {bun && <Tap key={motor} instant quiet className="picnic-bun" data-testid="picnic-bun" label="ひかる ぱん"
        style={{ left: x + '%', top: y + '%' }} onTap={motorTap}><Bun glaze="#ffbc50" /></Tap>}
    </>}
    {task && ['prompt', 'hide', 'move', 'choose'].includes(phase) && <div className="picnic-board">
      <div className="picnic-guide" aria-hidden="true">
        {task.kind === 'word' && (heard || phase !== 'choose' ? <Friend k="rabbit" size={98} /> :
          <WordPicture w={task.options[task.answer]} phrase={task.phrase} />)}
        {task.kind === 'number' && (task.id === 'breadSign' ? <NumberPlate count={task.count} dots={false} /> :
          !heard && phase === 'choose' ? <BreadPlate count={task.count} /> : <Friend k="bear" size={98} />)}
        {task.kind === 'match' && (task.id === 'matchShelf' ? <div className="picnic-shelf">{[0, 1, 2, 3].map(i =>
          <span key={i}>{i === task.answer && <ComboShape piece={task.sample} />}</span>)}</div> : <ComboShape piece={task.sample} />)}
        {task.kind === 'peek' && <Friend k={task.target} size={98} />}
      </div>
      {task.kind === 'peek' ? <PeekPictures task={task} phase={phase} moved={peek} choose={choose} /> :
        <div className="picnic-choices" data-n={task.options.length} data-listening={phase === 'prompt' || undefined}>
          {task.kind === 'word' && task.options.map((w, i) => option(i, <WordPicture w={w} phrase={task.phrase} />, w.name))}
          {task.kind === 'number' && task.options.map((n, i) => option(i, <BreadPlate count={n} />, 'ぱんの おさら'))}
          {task.kind === 'match' && task.options.map((piece, i) => option(i, task.id === 'matchShelf' ?
            <span className="picnic-empty-cell" aria-hidden="true" /> : <ComboShape piece={piece} />))}
        </div>}
    </div>}
    {phase === 'spark' && <div className="picnic-party" aria-hidden="true"><span>✨</span><Bun /><span>✨</span></div>}
    {(phase === 'finish' || phase === 'gift') && <div className="picnic-party">
      <Friend k="rabbit" size={140} /><span aria-hidden="true">✨</span>
      {phase === 'finish' ? <Tap instant quiet className="picnic-basket" label="おとどけ" data-testid="picnic-deliver" onTap={deliver}>
        <span aria-hidden="true">🎈</span><span aria-hidden="true">🧺</span>
      </Tap> : <span className="picnic-prize" aria-label={hasPrize ? 'ごほうびの かぷせる' : 'おいわい'}>{hasPrize ? <><i aria-hidden="true" /><PrizeArt prize={prizeAt(prizeProgress(save))} /><i aria-hidden="true" /></> : '🎉'}</span>}
      <span aria-hidden="true">✨</span><Friend k="bear" size={140} />
    </div>}
  </section>;
}

function BreadPlate({ count }: { count: number }) {
  return <div className="picnic-plate" aria-hidden="true">{Array.from({ length: count }, (_, i) => <Bun key={i} />)}</div>;
}
function PeekPictures({ task, phase, moved, choose }: {
  task: Extract<Task, { kind: 'peek' }>; phase: Phase; moved: boolean; choose: (i: number) => void;
}) {
  const swap = task.id === 'peek2';
  const moving = phase === 'move';
  return <div className="picnic-choices picnic-hide" data-n="3">{[0, 1, 2].map(i => {
    const target = i === task.start;
    const hidden = i === task.other ? (task.target === 'bear' ? 'rabbit' : 'bear') : undefined;
    const dest = swap && (i === task.start || i === task.answer) ? (target ? task.answer : task.start) : i;
    const displaced = moved || moving;
    const style = { '--picnic-to': displaced ? dest : i } as CSSProperties;
    return <Tap key={i} instant quiet className={'picnic-card picnic-bush' + (moving && target ? ' picnic-bush-moving' : '')}
      data-destination={displaced ? dest : i} data-testid="picnic-choice" label="くさむら" style={style} onTap={() => choose(dest)}>
      <Bush />
      {phase === 'prompt' && (target || hidden) && <Friend className="picnic-hider" k={target ? task.target : hidden!} size={108} />}
    </Tap>;
  })}</div>;
}
