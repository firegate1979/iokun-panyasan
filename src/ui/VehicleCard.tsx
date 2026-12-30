import type { ReactNode } from 'react';

function Wheel({ x, r }: { x: number; r: number }) {
  return <g><circle cx={x} cy={114 - r} r={r} fill="#35424c" />
    <circle cx={x} cy={114 - r} r={r * .42} fill="#c6d1d5" /></g>;
}

const glass = '#a4d8e5';
const roadVehicles: Record<string, { art: ReactNode; wheels: [number, number][] }> = {
  w_police: {
    wheels: [[42, 13], [135, 13]],
    art: <>
      <path d="M12 82q0-9 14-12l20-4 19-22h44l21 22 26 5q12 3 12 15v13H12Z" fill="#fff5de" stroke="#3b4557" strokeWidth="3" />
      <path d="M16 82h148v18H16Z" fill="#384458" />
      <path d="m55 66 15-16h16v16Zm37-16h15l15 16H92Z" fill={glass} />
      <rect x="76" y="34" width="32" height="12" rx="5" fill="#d94950" /><path d="M87 38h11" stroke="#ff9c8f" strokeWidth="3" strokeLinecap="round" />
      <path d="m93 72 8 4v7l-8 7-8-7v-7Z" fill="#d9a144" /><rect x="151" y="78" width="14" height="6" rx="3" fill="#ffcf75" />
    </>,
  },
  w_ambulance: {
    wheels: [[40, 13], [139, 13]],
    art: <>
      <path d="M14 46q0-15 14-15h81q8 0 13 9l17 19h11q16 0 16 17v22H14Z" fill="#fff9e8" stroke="#95696a" strokeWidth="3" />
      <path d="M15 85h150v10H15Z" fill="#e4685c" />
      <path d="M115 47h10l15 19h-25Z" fill={glass} />
      <rect x="25" y="20" width="29" height="12" rx="5" fill="#d94950" /><rect x="87" y="20" width="29" height="12" rx="5" fill="#d94950" />
      <path d="M53 48h11v10h10v11H64v10H53V69H43V58h10Z" fill="#d94950" />
      <path d="M96 44v37" stroke="#d5bdad" strokeWidth="3" />
    </>,
  },
  w_firetruck: {
    wheels: [[35, 13], [77, 13], [140, 14]],
    art: <>
      <path d="M13 59h92V45h41l20 22v32H13Z" fill="#d84642" stroke="#894444" strokeWidth="3" />
      <path d="m119 51 25 0 13 17h-38Z" fill={glass} />
      <rect x="121" y="33" width="20" height="12" rx="4" fill="#f57953" />
      <path d="M17 48 102 15M21 59l85-33M29 43l4 11m7-15 4 11m7-15 4 11m7-15 4 11m7-15 4 11m7-15 4 11m7-15 4 11" fill="none" stroke="#785360" strokeWidth="4" strokeLinecap="round" />
      <path d="M20 79h71" stroke="#ffdb9d" strokeWidth="11" /><circle cx="56" cy="78" r="11" fill="#704b5c" /><circle cx="56" cy="78" r="6" fill="#eaa073" />
    </>,
  },
  w_bus: {
    wheels: [[42, 13], [137, 13]],
    art: <>
      <rect x="11" y="36" width="156" height="64" rx="15" fill="#eab650" stroke="#9b6a40" strokeWidth="3" />
      {[23, 49, 75, 101].map(x => <rect key={x} x={x} y="45" width="21" height="24" rx="4" fill="#496c85" />)}
      <rect x="129" y="45" width="25" height="44" rx="4" fill="#99643b" />
      <path d="M133 49h7v21h-7Zm10 0h7v21h-7Z" fill={glass} />
      <path d="M16 77h107" stroke="#fff0cb" strokeWidth="6" />
    </>,
  },
  w_truck: {
    wheels: [[39, 13], [137, 13]],
    art: <>
      <path d="M15 89h94V52h35l22 22v25H15Z" fill="#4c8aa9" stroke="#37536a" strokeWidth="3" />
      <path d="M117 59h24l14 16h-38Z" fill={glass} />
      <path d="M14 39h87v50H14Z" fill="#f5dbaf" stroke="#9e7956" strokeWidth="3" />
      <path d="M18 49h79m-72 9v23m12-23v23m12-23v23m12-23v23m12-23v23m12-23v23" stroke="#c29465" strokeWidth="3" />
    </>,
  },
  w_tractor: {
    wheels: [[56, 24], [137, 14]],
    art: <>
      <path d="M48 66V29h46v38h51q13 0 13 12v18H48Z" fill="#75a554" stroke="#567846" strokeWidth="3" />
      <path d="M56 36h30v28H56Z" fill={glass} /><path d="M116 64V42" stroke="#42554d" strokeWidth="6" />
      <path d="M130 77h23m-23 6h23" stroke="#3f6346" strokeWidth="3" />
    </>,
  },
  w_garbage: {
    wheels: [[40, 13], [136, 13]],
    art: <>
      <path d="M20 40h79v57H11V66Z" fill="#61a98f" stroke="#4b786d" strokeWidth="3" />
      <path d="M27 49h60v36H18l4-19Z" fill="#4e8e7b" /><path d="M32 58h45m-50 9h50m-53 9h53" stroke="#9bd0b5" strokeWidth="3" />
      <path d="M100 57h45l19 16v24h-64Z" fill="#cae5c7" stroke="#4b786d" strokeWidth="3" />
      <path d="M118 64h24l12 12h-36Z" fill="#6496aa" />
    </>,
  },
};

const VEHICLES: Record<string, { body: string; equipment: 'arm' | 'train' | 'bed' | 'drum' | 'fork' }> = {
  w_excavator: { body: '#ebb046', equipment: 'arm' },
  w_bullet: { body: '#d4eef8', equipment: 'train' },
  w_dump: { body: '#ed8957', equipment: 'bed' },
  w_mixer: { body: '#79bfae', equipment: 'drum' },
  w_crane: { body: '#e9a34b', equipment: 'arm' },
  w_forklift: { body: '#d896c0', equipment: 'fork' },
};

export function VehicleCard({ id }: { id: string }) {
  const spec = VEHICLES[id];
  const road = roadVehicles[id];
  if (road) return <svg viewBox="0 0 180 135" aria-hidden="true">
    <ellipse cx="90" cy="114" rx="77" ry="9" fill="#795446" opacity=".17" />
    {road.art}
    {road.wheels.map(([x, r]) => <Wheel key={x} x={x} r={r} />)}
  </svg>;
  if (!spec) return null;
  const { body, equipment } = spec;
  const arm = id === 'w_excavator';
  return <svg viewBox="0 0 180 135" aria-hidden="true">
    <ellipse cx="91" cy="113" rx="71" ry="12" fill="#795446" opacity=".14" />
    <rect x="18" y="88" width="142" height="19" rx="7" fill="#516068" />
    {equipment === 'train' ? <>
      <path d="M16 60h81q16 0 25 11l33 21q8 12-7 12H16z" fill={body} />
      <path d="M21 83h126l10 7H21z" fill="#3c8c9a" />
      <path d="M97 65h18l17 14H98z" fill="#30617a" />
      <rect x="29" y="67" width="56" height="11" rx="5" fill="#6aabc6" />
    </> : <>
      <path d="M105 55h35l17 20v24h-52z" fill={body} />
      <path d="M113 61h24l11 15h-35z" fill="#a8e2eb" />
      <rect x="145" y="84" width="13" height="9" rx="4" fill="#fff0b5" />
      {equipment === 'arm' && <>
        <rect x="34" y="64" width="59" height="37" rx="8" fill={body} />
        <path d={arm ? 'M61 71 30 30 13 74' : 'M62 72 23 31 9 39'} fill="none" stroke={body} strokeWidth="10" strokeLinejoin="round" strokeLinecap="round" />
        <path d={arm ? 'M5 74h21v9q-4 17-21 6z' : 'M10 39v23q-7 8-8-2'} fill={arm ? '#5f6461' : 'none'} stroke="#5f6461" strokeWidth="4" />
      </>}
      {equipment === 'bed' && <path d="M20 52h78l-12 38H32z" fill={body} stroke="#766259" strokeWidth="2.5" />}
      {equipment === 'drum' && <g transform="rotate(-25 61 71)"><rect x="27" y="47" width="69" height="48" rx="24" fill={body}/><path d="M57 48v46m13-46v46" stroke="#ebf8ef" strokeWidth="5" /></g>}
      {equipment === 'fork' && <path d="M62 42v53H14M50 61v38H8" fill="none" stroke="#7e7182" strokeWidth="7" strokeLinecap="round" />}
    </>}
    {[42, 130].map(x => <g key={x}><circle cx={x} cy="102" r="14" fill="#35424c"/><circle cx={x} cy="102" r="6" fill="#c6d1d5"/></g>)}
  </svg>;
}
