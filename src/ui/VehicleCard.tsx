const VEHICLES: Record<string, { body: string; equipment: 'arm' | 'lights' | 'train' | 'bed' | 'drum' | 'fork' }> = {
  w_excavator: { body: '#ebb046', equipment: 'arm' },
  w_police: { body: '#f3f2eb', equipment: 'lights' },
  w_ambulance: { body: '#fdf8e7', equipment: 'lights' },
  w_bullet: { body: '#d4eef8', equipment: 'train' },
  w_dump: { body: '#ed8957', equipment: 'bed' },
  w_mixer: { body: '#79bfae', equipment: 'drum' },
  w_crane: { body: '#e9a34b', equipment: 'arm' },
  w_tractor: { body: '#90b95e', equipment: 'bed' },
  w_garbage: { body: '#54a5b6', equipment: 'bed' },
  w_forklift: { body: '#d896c0', equipment: 'fork' },
};

export function VehicleCard({ id }: { id: string }) {
  const spec = VEHICLES[id];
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
      {equipment === 'lights' && <>
        <rect x="21" y="53" width="91" height="45" rx="9" fill={body} />
        <path d="M22 83h92v13H22z" fill={id === 'w_police' ? '#384753' : '#e7685c'} />
        <rect x="68" y="45" width="36" height="9" rx="4" fill="#ed6565" />
        {id === 'w_ambulance' && <path d="M42 67h9v-9h8v9h9v8h-9v8h-8v-8h-9z" fill="#ed6565" />}
      </>}
    </>}
    {[42, 130].map(x => <g key={x}><circle cx={x} cy="102" r="14" fill="#35424c"/><circle cx={x} cy="102" r="6" fill="#c6d1d5"/></g>)}
  </svg>;
}
