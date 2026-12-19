// 見える カプセル ガチャ: the prize is already visible in the window. One big
// handle tap = one turn; the capsule rolls out; a tap opens it.
import { useIdleAssist } from './useIdleAssist';
import { useEffect, useRef, useState } from 'react';
import { cues } from '../audio/lines';
import type { Prize } from '../logic/gacha';
import { DecoArt, FaceArt } from '../ui/art';
import { anim, burst, speak } from '../ui/fx';
import { Tap } from '../ui/Tap';

export function PrizeArt({ prize }: { prize: Prize }) {
  if (prize.type === 'friend') return <FaceArt id={prize.id as never} />;
  if (prize.type === 'deco') return <DecoArt id={prize.id} />;
  return <span className="emoji">🎉</span>;
}

export function Gacha({ prize, assist, onOpened }: { prize: Prize; assist: boolean; onOpened: () => void }) {
  const [stage, setStage] = useState<'ready' | 'turning' | 'out' | 'open'>('ready');
  const busy = useRef(true);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      await speak(cues.gachaStart(), 600);
      if (live) busy.current = false;
    })();
    return () => { live = false; };
  }, []);

  const turn = async () => {
    if (busy.current || stage !== 'ready') return;
    busy.current = true;
    setStage('turning');
    await speak(cues.gachaTurn(), 1150, 'crank');
    setStage('out');
    await speak(cues.gachaOut(), 500, 'roll');
    busy.current = false;
  };

  const open = async () => {
    if (busy.current || stage !== 'out') return;
    busy.current = true;
    setStage('open');
    burst(root.current?.querySelector('.prize-pop') ?? null);
    await speak(cues.gachaOpen(), 1500, 'open');
    onOpened();
  };

  useIdleAssist(assist, () => {
    if (stage === 'ready') void turn();
    if (stage === 'out') void open();
  });

  useEffect(() => {
    if (stage === 'turning') anim(root.current?.querySelector('.dome') ?? null, 'shake');
  }, [stage]);

  return (
    <div className={`game gacha stage-${stage}`} ref={root}>
      <div className="machine">
        <div className="dome">
          <div className="dome-balls" aria-hidden="true">
            {[0xff7f6a, 0x3d8bea, 0xf2b90f, 0x49b267, 0xff8fb8, 0x8fd6c4].map((c, i) => (
              <i key={c} style={{ background: `#${c.toString(16)}`, ['--i' as string]: i }} />
            ))}
          </div>
          <div className="window" data-testid="gacha-window"><PrizeArt prize={prize} /></div>
        </div>
        <div className="body">
          <Tap className="handle" label="はんどるを まわす" onTap={() => void turn()} disabled={stage !== 'ready'} data-testid="gacha-handle">
            <span className="knob" aria-hidden="true"><i /></span>
          </Tap>
          <div className="chute" aria-hidden="true" />
        </div>
        {(stage === 'out' || stage === 'open') && (
          <Tap className={`capsule${stage === 'open' ? ' opened' : ''}`} label="かぷせるを あける" onTap={() => void open()} data-testid="gacha-capsule">
            <span className="cap-top" aria-hidden="true" />
            <span className="cap-bottom" aria-hidden="true" />
          </Tap>
        )}
        {stage === 'open' && <div className="prize-pop" data-testid="prize-pop"><PrizeArt prize={prize} /></div>}
      </div>
    </div>
  );
}
