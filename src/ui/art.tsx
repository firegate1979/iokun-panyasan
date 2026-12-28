// 2D faces and props drawn from the same recipes as the 3D cast (no text, no
// third-party artwork).
import { CHIBI, type ChibiId } from '../characters';
import type { DecoId } from '../logic/gacha';

const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');

export function PickupIcon({ play }: { play: 'match' | 'bake' | 'wash' }) {
  return <svg viewBox="0 0 100 100" aria-hidden="true">
    {play === 'match' ? <>
      <rect x="10" y="27" width="55" height="55" rx="11" fill="#a088cc" stroke="#7159a2" strokeWidth="5" transform="rotate(-12 38 54)" />
      <circle cx="37" cy="53" r="13" fill="#fff2c7" />
      <rect x="46" y="18" width="45" height="55" rx="11" fill="#75c4ad" stroke="#408e7f" strokeWidth="5" transform="rotate(12 68 46)" />
      <circle cx="69" cy="46" r="12" fill="#fff2c7" />
    </> : play === 'bake' ? <>
      <path d="M12 82V50a38 38 0 0 1 76 0v32Z" fill="#df8a70" stroke="#995840" strokeWidth="5" strokeLinejoin="round" />
      <path d="M26 78V52a24 24 0 0 1 48 0v26Z" fill="#793e32" />
      <ellipse cx="50" cy="66" rx="18" ry="10" fill="#ffc672" />
      <path d="m41 65 5-5m5 5 5-5" stroke="#d88c4e" strokeWidth="3" strokeLinecap="round" />
    </> : <>
      <path d="M19 59h62l-8 24H27Z" fill="#7eb8dc" stroke="#447d9c" strokeWidth="5" strokeLinejoin="round" />
      <circle cx="30" cy="45" r="13" fill="#e7fbfd" stroke="#67acc9" strokeWidth="4" />
      <circle cx="55" cy="34" r="18" fill="#e7fbfd" stroke="#67acc9" strokeWidth="4" />
      <circle cx="77" cy="50" r="11" fill="#e7fbfd" stroke="#67acc9" strokeWidth="4" />
      <path d="M47 31a9 9 0 0 1 7-6" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
    </>}
  </svg>;
}

function Eyes({ x1, x2, y }: { x1: number; x2: number; y: number }) {
  return (
    <>
      <g className="e-open">
        <circle cx={x1} cy={y} r="5.2" fill="#3a2a1e" />
        <circle cx={x2} cy={y} r="5.2" fill="#3a2a1e" />
        <circle cx={x1 + 1.7} cy={y - 1.9} r="1.7" fill="#fff" />
        <circle cx={x2 + 1.7} cy={y - 1.9} r="1.7" fill="#fff" />
      </g>
      <g className="e-shut" fill="none" stroke="#3a2a1e" strokeWidth="3" strokeLinecap="round">
        <path d={`M${x1 - 6} ${y} q6 5 12 0`} />
        <path d={`M${x2 - 6} ${y} q6 5 12 0`} />
      </g>
    </>
  );
}

function Mouth({ x, y }: { x: number; y: number }) {
  return (
    <>
      <path className="m-shut" d={`M${x - 8} ${y} q8 7 16 0`} fill="none" stroke="#5a3a22" strokeWidth="3" strokeLinecap="round" />
      <ellipse className="m-open" cx={x} cy={y + 3} rx="8" ry="8.5" fill="#a8323c" />
    </>
  );
}

const Cheeks = ({ y }: { y: number }) => (
  <>
    <circle cx="31" cy={y} r="7" fill="#ff9aa2" opacity=".55" />
    <circle cx="89" cy={y} r="7" fill="#ff9aa2" opacity=".55" />
  </>
);

export function FaceArt({ id }: { id: ChibiId | 'robot' }) {
  if (id === 'robot') {
    return (
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <rect x="16" y="22" width="88" height="80" rx="18" fill="#e5604d" />
        <rect x="30" y="58" width="60" height="32" rx="9" fill="#3a2a1e" />
        <rect x="34" y="62" width="52" height="24" rx="7" fill="#ff9a2e" opacity=".85" />
        <rect x="74" y="8" width="10" height="18" rx="4" fill="#6b7a99" />
        <Eyes x1={42} x2={78} y={42} />
        <circle cx="26" cy="96" r="5" fill="#ffd66b" />
        <circle cx="94" cy="96" r="5" fill="#ffd66b" />
      </svg>
    );
  }
  const sp = CHIBI[id];
  const c = hex(sp.body);
  const b = hex(sp.belly);
  const parts: React.ReactNode[] = [];
  if (sp.ear === 'round') parts.push(<g key="ear"><circle cx="26" cy="42" r="15" fill={c} /><circle cx="94" cy="42" r="15" fill={c} /><circle cx="26" cy="42" r="7" fill={b} /><circle cx="94" cy="42" r="7" fill={b} /></g>);
  if (sp.ear === 'long') parts.push(<g key="ear"><ellipse cx="42" cy="26" rx="11" ry="26" fill={c} stroke="#e8dcd6" strokeWidth="2" /><ellipse cx="42" cy="28" rx="5" ry="17" fill="#ffc2cb" /><ellipse cx="78" cy="26" rx="11" ry="26" fill={c} stroke="#e8dcd6" strokeWidth="2" /><ellipse cx="78" cy="28" rx="5" ry="17" fill="#ffc2cb" /></g>);
  if (sp.ear === 'flap') parts.push(<g key="ear"><ellipse cx="18" cy="66" rx="20" ry="28" fill={c} /><ellipse cx="102" cy="66" rx="20" ry="28" fill={c} /></g>);
  if (sp.ear === 'point') parts.push(<g key="ear"><path d="M22 58 L30 14 L56 36 Z" fill={c} /><path d="M98 58 L90 14 L64 36 Z" fill={c} /><path d="M30 46 L33 24 L46 37 Z" fill={b} /><path d="M90 46 L87 24 L74 37 Z" fill={b} /></g>);
  if (sp.ear === 'big') parts.push(<g key="ear"><circle cx="22" cy="40" r="21" fill={c} /><circle cx="98" cy="40" r="21" fill={c} /><circle cx="22" cy="40" r="12" fill="#ffc2cb" /><circle cx="98" cy="40" r="12" fill="#ffc2cb" /></g>);
  if (sp.mane) parts.push(<circle key="mane" cx="60" cy="68" r="52" fill={hex(sp.mane)} />);
  if (sp.ear === 'tuft') parts.push(<path key="tuft" d="M52 32 q6 -18 10 -2 q8 -10 8 6 z" fill="#ffc21a" />);
  const topEyes = sp.topEyes;
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true">
      {parts}
      {topEyes && (<><circle cx="36" cy="42" r="17" fill={c} /><circle cx="84" cy="42" r="17" fill={c} /></>)}
      <ellipse cx="60" cy="74" rx="42" ry="38" fill={c} />
      {sp.face && <ellipse cx="60" cy="80" rx="31" ry="27" fill={hex(sp.face)} />}
      {sp.hat && (
        <g>
          <path d="M36 36 q-14 -22 8 -24 q6 -10 16 -3 q10 -7 16 3 q22 2 8 24 z" fill="#fff" stroke="#eadfd2" strokeWidth="2" />
          <rect x="36" y="32" width="48" height="9" rx="4" fill="#fff" stroke="#eadfd2" strokeWidth="2" />
        </g>
      )}
      {topEyes ? (
        <>
          <g className="e-open"><circle cx="36" cy="41" r="10" fill="#fff" /><circle cx="84" cy="41" r="10" fill="#fff" /><circle cx="36" cy="42" r="5" fill="#3a2a1e" /><circle cx="84" cy="42" r="5" fill="#3a2a1e" /></g>
          <g className="e-shut" fill="none" stroke="#2f6b28" strokeWidth="3" strokeLinecap="round"><path d="M28 42 q8 6 16 0" /><path d="M76 42 q8 6 16 0" /></g>
        </>
      ) : (
        <Eyes x1={44} x2={76} y={66} />
      )}
      <Cheeks y={84} />
      {sp.muzzle && (<><ellipse cx="60" cy="88" rx="17" ry="13" fill={b} /><ellipse cx="60" cy="82" rx="6.5" ry="4.6" fill="#5a3a22" /></>)}
      {sp.snout && (<><ellipse cx="60" cy="86" rx="13" ry="10" fill="#ff9fb0" /><circle cx="55" cy="86" r="2.6" fill="#a0505e" /><circle cx="65" cy="86" r="2.6" fill="#a0505e" /></>)}
      {sp.trunk && <path d="M60 74 q0 30 -20 32" fill="none" stroke={c} strokeWidth="13" strokeLinecap="round" />}
      {sp.beak ? (
        <>
          <path className="m-shut" d="M51 80 h18 l-9 10 z" fill="#ff9a2e" />
          <g className="m-open"><path d="M50 79 h20 l-10 -7 z" fill="#ff9a2e" /><path d="M50 83 h20 l-10 12 z" fill="#ff9a2e" /></g>
        </>
      ) : topEyes ? (
        <>
          <path className="m-shut" d="M40 86 q20 12 40 0" fill="none" stroke="#2f6b28" strokeWidth="3" strokeLinecap="round" />
          <ellipse className="m-open" cx="60" cy="90" rx="14" ry="9" fill="#a8323c" />
        </>
      ) : (
        <Mouth x={sp.trunk ? 76 : 60} y={sp.snout ? 99 : 96} />
      )}
    </svg>
  );
}

/** Round photo badge for a family photo friend (object URL from IndexedDB). */
export function PhotoBadge({ url }: { url: string }) {
  return (
    <span className="photo-badge">
      <img src={url} alt="" draggable={false} />
    </span>
  );
}

export function Bun({ glaze = '#f0bd76' }: { glaze?: string }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <ellipse cx="50" cy="60" rx="43" ry="32" fill="#d99547" />
      <ellipse cx="50" cy="54" rx="41" ry="29" fill={glaze} />
      <path d="M30 50 l10 -12 M46 46 l10 -12 M62 50 l10 -12" stroke="#d99547" strokeWidth="5" strokeLinecap="round" />
      <path d="M22 46 q6 -12 18 -16" stroke="#ffe7bd" strokeWidth="5" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export function Bush() {
  return (
    <svg viewBox="0 0 140 96" preserveAspectRatio="none" aria-hidden="true">
      <circle cx="34" cy="58" r="36" fill="#58ad5c" />
      <circle cx="72" cy="46" r="44" fill="#6cc56d" />
      <circle cx="110" cy="60" r="34" fill="#58ad5c" />
      <rect x="0" y="62" width="140" height="34" fill="#58ad5c" />
      <circle cx="52" cy="40" r="4" fill="#ff8fa0" />
      <circle cx="96" cy="52" r="4" fill="#fff3a8" />
    </svg>
  );
}

export function Cloth() {
  return (
    <svg viewBox="0 0 140 120" aria-hidden="true">
      <path d="M10 112 Q14 20 70 12 Q126 20 130 112 Q100 100 70 112 Q40 100 10 112 Z" fill="#ffb3c7" />
      <path d="M26 100 Q30 40 70 30" stroke="#ffd9e3" strokeWidth="7" fill="none" strokeLinecap="round" />
      {[[40, 60], [88, 50], [64, 84], [104, 86]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="6" fill="#fff" opacity=".8" />)}
    </svg>
  );
}

export function Plate() {
  return (
    <svg viewBox="0 0 300 60" preserveAspectRatio="none" aria-hidden="true">
      <ellipse cx="150" cy="34" rx="146" ry="24" fill="#e9eef7" />
      <ellipse cx="150" cy="30" rx="120" ry="16" fill="#ffffff" />
    </svg>
  );
}

export function Moon() {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="40" fill="#fff3a8" />
      <circle cx="68" cy="38" r="34" fill="#4a5aa8" />
      <circle cx="30" cy="58" r="4" fill="#e9d77a" />
    </svg>
  );
}

export function HouseIcon() {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <path d="M12 46 L50 14 L88 46 Z" fill="#e5604d" />
      <rect x="20" y="44" width="60" height="44" rx="6" fill="#fff1d6" />
      <rect x="42" y="60" width="16" height="28" rx="4" fill="#a86a3a" />
    </svg>
  );
}

export function WordCardIcon() {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <rect x="8" y="22" width="44" height="58" rx="10" fill="#fff" stroke="#f0bd76" strokeWidth="5" transform="rotate(-10 30 51)" />
      <rect x="46" y="18" width="44" height="58" rx="10" fill="#fff" stroke="#8fd6c4" strokeWidth="5" transform="rotate(8 68 47)" />
      <circle cx="30" cy="52" r="11" fill="#ef4b4b" />
      <path d="M30 41 q2 -6 7 -7" stroke="#49b267" strokeWidth="4" fill="none" strokeLinecap="round" />
      <ellipse cx="68" cy="48" rx="12" ry="9" fill="#f6c31c" />
    </svg>
  );
}

export function PeekIcon() {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <ellipse cx="38" cy="30" rx="8" ry="18" fill="#fffaf5" stroke="#e8dcd6" strokeWidth="2" />
      <ellipse cx="60" cy="30" rx="8" ry="18" fill="#fffaf5" stroke="#e8dcd6" strokeWidth="2" />
      <circle cx="26" cy="66" r="24" fill="#58ad5c" />
      <circle cx="52" cy="56" r="30" fill="#6cc56d" />
      <circle cx="78" cy="66" r="22" fill="#58ad5c" />
      <rect x="4" y="66" width="92" height="26" rx="10" fill="#58ad5c" />
    </svg>
  );
}

export function DecoArt({ id }: { id: DecoId }) {
  switch (id) {
    case 'croissant':
      return (<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M10 64 Q20 26 50 24 Q80 26 90 64 Q74 54 66 66 Q58 50 50 64 Q42 50 34 66 Q26 54 10 64 Z" fill="#e3a352" /><path d="M34 40 q16 -10 32 0" stroke="#c07a2c" strokeWidth="4" fill="none" /></svg>);
    case 'donut':
      return (<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="52" r="36" fill="#d99547" /><circle cx="50" cy="48" r="32" fill="#ff9ac0" /><circle cx="50" cy="50" r="12" fill="#fff6e6" />{[[34, 30], [66, 34], [30, 62], [70, 64], [50, 74]].map(([x, y]) => <rect key={x} x={x} y={y} width="8" height="3" rx="1.5" fill="#fff" transform={`rotate(${x} ${x} ${y})`} />)}</svg>);
    case 'melonpan':
      return (<svg viewBox="0 0 100 100" aria-hidden="true"><ellipse cx="50" cy="56" rx="40" ry="30" fill="#f3d36b" /><path d="M22 46 L64 80 M36 34 L80 70 M78 46 L36 80 M64 34 L20 70" stroke="#e0b84a" strokeWidth="3" /></svg>);
    case 'baguette':
      return (<svg viewBox="0 0 100 100" aria-hidden="true"><rect x="8" y="40" width="84" height="24" rx="12" fill="#d99547" transform="rotate(-20 50 52)" /><path d="M28 56 l8 -10 M46 50 l8 -10 M64 44 l8 -10" stroke="#f0bd76" strokeWidth="4" strokeLinecap="round" /></svg>);
    case 'pretzel':
      return (<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 74 C18 74 16 30 36 30 C50 30 58 56 70 66 M50 74 C82 74 84 30 64 30 C50 30 42 56 30 66" stroke="#b8702c" strokeWidth="11" fill="none" strokeLinecap="round" /></svg>);
    case 'cupcake':
      return (<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M24 54 L76 54 L68 88 L32 88 Z" fill="#8fd6c4" /><ellipse cx="50" cy="48" rx="30" ry="18" fill="#fff1f5" /><circle cx="50" cy="30" r="7" fill="#ff5a6a" /></svg>);
    default: {
      const icons: Partial<Record<DecoId, string>> = { fountain:'⛲', windmill:'🎐', slide:'🛝', picnic:'🧺',
        lighthouse:'🏮', sandcastle:'🏰', 'round-pan':'🥯', 'triangle-pan':'🥐', 'square-pan':'🍞',
        strawberry:'🍓', chocolate:'🍫', cheese:'🧀', melon:'🍈', 'train-flag':'🚩', 'truck-flag':'🏁',
        'gold-wheel':'🛞', 'flower-rack':'🌷', 'silver-wheel':'🛞', 'airship-flag':'🎏', 'star-banner':'⭐',
        swing:'⭐', lantern:'🏮', seesaw:'🪵', tunnel:'🚇', conveyor:'🥖', 'whale-spray':'🐳',
        'star-pan':'⭐', 'moon-pan':'🌙', 'flower-pan':'🌼', honey:'🍯', berry:'🫐', chestnut:'🌰',
        celebration:'✨', blossom:'🌸', maple:'🍁', 'snow-lamp':'❄️' };
      return <span aria-hidden="true" className="emoji">{icons[id]}</span>;
    }
  }
}

export function Swatch({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <path d="M50 10 C78 10 92 30 90 52 C88 78 70 92 48 90 C24 88 8 72 10 48 C12 24 26 10 50 10 Z" fill={color} stroke="#00000022" strokeWidth="3" />
      <path d="M28 34 q8 -12 22 -14" stroke="#ffffff88" strokeWidth="6" fill="none" strokeLinecap="round" />
    </svg>
  );
}
