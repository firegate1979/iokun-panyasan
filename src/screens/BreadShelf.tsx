import { useRef, useState, type ReactNode } from 'react';
import { sound } from '../audio/sound';
import { canDiscoverBread, type Save } from '../logic/save';
import { anim } from '../ui/fx';
import { Tap } from '../ui/Tap';
import { BreadArt } from './Journey';

const PAGE_SIZE = 8;
const flavors = ['#f3b563', '#eda188', '#c5ce85', '#e5adcc', '#f2cb80', '#cbb0e5'];
const names = ['うさぎの ぱん', 'のりもの ぱん', 'ほしの ぱん', 'くまの ぱん'] as const;
const voices = ['word.w_rabbit.name', 'word.w_truck.name', 'bake.done', 'bake.done'] as const;

export function BreadTouch({ children, label, voice, className = '', onTap }: {
  children: ReactNode; label: string; voice?: string; className?: string; onTap?: () => void;
}) {
  const art = useRef<HTMLSpanElement>(null);
  return <Tap instant quiet className={`bread-touch ${className}`} label={label} onTap={() => {
    anim(art.current, 'bread-bounce');
    if (voice) void sound.say([voice], 'puni');
    else sound.effect('puni');
    onTap?.();
  }}><span ref={art} aria-hidden="true">{children}</span></Tap>;
}

function SpecialBread({ index }: { index: number }) {
  const shape = index % names.length;
  const color = flavors[Math.floor(index / names.length) % flavors.length];
  const crust = '#a86238';
  return <svg viewBox="0 0 120 86" aria-hidden="true">
    <ellipse cx="60" cy="76" rx="45" ry="6" fill="#a85c3736" />
    {shape === 1 ? <>
      <path d="M13 42q0-10 10-10h48V22h17q9 0 17 20l4 6v16H13Z" fill={color} stroke={crust} strokeWidth="4" strokeLinejoin="round" />
      <path d="M78 29h10q7 1 12 14H78Z" fill="#fff1c6" />
      <path d="M25 43h35m-35 9h27" stroke="#ffedc8" strokeWidth="3" strokeLinecap="round" />
      <circle cx="36" cy="65" r="10" fill="#83462e" /><circle cx="90" cy="65" r="10" fill="#83462e" />
      <circle cx="36" cy="65" r="4" fill="#e9a45f" /><circle cx="90" cy="65" r="4" fill="#e9a45f" />
    </> : shape === 2 ? <>
      <path d="M60 8Q65 8 68 16L76 32l20 3q10 2 4 11L85 61l3 15q0 7-9 4l-19-9-19 9q-9 3-9-4l3-15L20 46q-6-9 4-11l20-3 8-16q3-8 8-8Z" fill={color} stroke={crust} strokeWidth="4" />
      <path d="m56 24-7 17-16 2" fill="none" stroke="#fff1c6" strokeWidth="4" strokeLinecap="round" />
      <circle cx="52" cy="55" r="3" fill="#714334" /><circle cx="69" cy="55" r="3" fill="#714334" />
    </> : <>
      {shape === 0
        ? <path d="M35 37Q23 4 38 5q13 0 16 28h12Q67 7 82 6q14-1 4 31" fill={color} stroke={crust} strokeWidth="4" />
        : <g fill={color} stroke={crust} strokeWidth="4"><circle cx="34" cy="34" r="15" /><circle cx="86" cy="34" r="15" /></g>}
      <ellipse cx="60" cy="54" rx="38" ry="24" fill={color} stroke={crust} strokeWidth="4" />
      <path d="M32 50q8-12 20-13" fill="none" stroke="#fff1c6" strokeWidth="4" strokeLinecap="round" />
      <circle cx="47" cy="55" r="3" fill="#714334" /><circle cx="73" cy="55" r="3" fill="#714334" />
      <ellipse cx="60" cy="64" rx="5" ry="3" fill="#714334" />
      <ellipse cx="39" cy="64" rx="5" ry="3" fill="#e98979" /><ellipse cx="81" cy="64" rx="5" ry="3" fill="#e98979" />
    </>}
    {Array.from({ length: 3 + Math.floor(index / (names.length * flavors.length)) % 5 }, (_, i) =>
      <ellipse key={i} cx={50 + i * 3} cy={45 - i % 2 * 3} rx="1" ry="2" fill="#ffedd1" />)}
  </svg>;
}

export function BreadShelfIcon() {
  return <svg viewBox="0 0 80 80" aria-hidden="true">
    <rect x="7" y="7" width="66" height="64" rx="12" fill="#995938" />
    <rect x="12" y="11" width="56" height="53" rx="8" fill="#ffe2b1" />
    <path d="M13 39h54m-54 24h54" stroke="#aa6340" strokeWidth="5" />
    <path d="M19 37q1-16 12-15 12 1 13 15Zm25 25q1-17 10-17 10 0 11 17Z" fill="#c67939" />
    <path d="M23 56q7-17 13 0l4 5H18Z" fill="#e89b58" />
    <path d="M49 31q5-13 11-8 7 5 6 14H48Z" fill="#e89b58" />
  </svg>;
}

function ShelfArrow({ back }: { back?: boolean }) {
  return <svg viewBox="0 0 40 40" aria-hidden="true">
    <path transform={back ? 'translate(40 0) scale(-1 1)' : undefined}
      d="m15 9 11 11-11 11" fill="none" stroke="#743f29" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>;
}

export function BreadShelf({ save, onDiscover }: { save: Save; onDiscover: () => void }) {
  const [page, setPage] = useState(0);
  const count = save.specialBreads?.count ?? 0;
  const discover = canDiscoverBread(save);
  const baked = save.bakedCollection ?? save.todayShowcase ?? [];
  const total = count + baked.length + Number(discover);
  const lastPage = Math.max(0, Math.ceil(total / PAGE_SIZE) - 1);
  const currentPage = Math.min(page, lastPage);
  const breadAt = (slot: number) => {
    const i = currentPage * PAGE_SIZE + slot;
    if (i === 0 && discover) return <BreadTouch className="shelf-discovery" label="きょうの とくせいぱん" onTap={onDiscover}>
      <SpecialBread index={count} />
    </BreadTouch>;
    const pos = i - Number(discover);
    if (pos < count) {
      const index = count - pos - 1;
      const shape = index % names.length;
      return <BreadTouch key={index} label={names[shape]} voice={voices[shape]}><SpecialBread index={index} /></BreadTouch>;
    }
    const bread = baked.at(-1 - (pos - count));
    return bread && <BreadTouch label="つくった ぱん" voice="bake.done"><BreadArt bread={bread} /></BreadTouch>;
  };
  return <section className="screen bread-shelf" data-testid="bread-shelf" aria-label="ぱんずかん">
    <div className="shelf-canopy" aria-hidden="true" />
    <div className="shelf-frame">
      {[0, 1].map(row => <div className="shelf-row" key={row}>
        {Array.from({ length: PAGE_SIZE / 2 }, (_, i) => <div className="shelf-slot" key={i}>{breadAt(row * PAGE_SIZE / 2 + i)}</div>)}
      </div>)}
    </div>
    {lastPage > 0 && <div className="shelf-pages">
      <Tap label="まえの たな" disabled={currentPage === 0} onTap={() => setPage(currentPage - 1)}><ShelfArrow back /></Tap>
      <Tap label="つぎの たな" disabled={currentPage === lastPage} onTap={() => setPage(currentPage + 1)}><ShelfArrow /></Tap>
    </div>}
  </section>;
}
