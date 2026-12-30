import { useEffect, useRef, useState } from 'react';
import { sound } from '../audio/sound';
import { Friend, type FriendKey } from '../ui/Friend';
import { Tap } from '../ui/Tap';
import { VehicleArt } from './Journey';

const instruments = [
  { id: 'drum', label: 'ぱんだいこ', color: '#f18e69', glyph: '🥁', note: 0 },
  { id: 'bar', label: 'もっきん', color: '#8dd4b0', glyph: '🎹', note: 1 },
  { id: 'bell', label: 'べる', color: '#ffd080', glyph: '🔔', note: 2 },
  { id: 'horn', label: 'らっぱ', color: '#c2a4e3', glyph: '🎺', note: 3 },
  { id: 'bar', label: 'ほしの もっきん', color: '#f8bdcf', glyph: '⭐', note: 4 },
] as const;

export function BandIcon() {
  return <svg viewBox="0 0 100 100" aria-hidden="true">
    <path d="M37 71V26l44-8v43" fill="none" stroke="#7759a3" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
    <ellipse cx="26" cy="74" rx="17" ry="12" fill="#7759a3" />
    <ellipse cx="70" cy="65" rx="17" ry="12" fill="#7759a3" />
    <path d="m19 24 3-8m-11 6-7-4m12 13-9 3" stroke="#f5bc5d" strokeWidth="4" strokeLinecap="round" />
  </svg>;
}

export function TentIcon() {
  return <svg viewBox="0 0 100 100" aria-hidden="true">
    <path d="M6 83 49 14l45 69Z" fill="#ad8bcb" />
    <path d="M16 83 49 28l34 55Z" fill="#f2ad93" />
    <path d="M34 83 49 45l15 38Z" fill="#624e87" />
    <circle cx="50" cy="33" r="4" fill="#ffe397" />
  </svg>;
}

function Xylophone({ star }: { star: boolean }) {
  return <svg viewBox="0 0 96 96" aria-hidden="true">
    <path d="M14 71 83 61M14 35 83 24" stroke="#724763" strokeWidth="8" strokeLinecap="round" />
    {[39, 47, 54, 61, 69].map((height, i) =>
      <rect key={height} x={13 + i * 14} y={53 - height / 2} width="12" height={height} rx="4"
        fill={(star ? ['#ba8bd1','#dd8fac','#f5b695','#f5cf77','#f6dd91'] : ['#b16d50','#c98d5b','#e1a569','#efbd76','#f3cc90'])[i]} />)}
    <path d="m27 77 35-28m-7 31 20-22" stroke="#705269" strokeWidth="4" strokeLinecap="round" />
    <circle cx="64" cy="47" r="6" fill="#f8dda1" /><circle cx="77" cy="55" r="6" fill="#f8dda1" />
  </svg>;
}

export function MusicBand({ friends, finale }: { friends: FriendKey[]; finale: boolean }) {
  const phrase = useRef({ time: -Infinity, step: 0 });
  const [beat, setBeat] = useState(0);
  const [hint, setHint] = useState(0);
  useEffect(() => {
    sound.setMusic('off');
    void sound.say([finale ? 'gacha.parade' : 'camp.band']);
    const timer = finale ? instruments.map(({ id, note }, i) => setTimeout(() => {
      sound.band(id, note);
      setBeat(b => b + 1);
    }, 2200 + i * 290)) : [];
    return () => { timer.forEach(clearTimeout); sound.hush(); sound.setMusic('day'); };
  }, [finale]);

  return <section className="screen adventure camp-band" data-testid="music-band">
    <div className="band-awning" aria-hidden="true" />
    <div className="band-friends" aria-hidden="true">
      {friends.slice(0, 3).map((friend, i) => <Friend key={`${i}-${beat}`} k={friend} size={138} className={beat ? 'band-hop' : 'bob'} />)}
    </div>
    <div className="band-instruments">
      {instruments.map(({id, label, color, glyph, note}, i) =>
        <Tap key={label} instant multiTouch className={`band-instrument ${hint === i ? 'band-lit' : ''}`} style={{ backgroundColor: color }}
          label={label} quiet data-testid={`instrument-${i}`} onTap={() => {
            const now = performance.now();
            const offsets = [0, 1, 2, 3, 4, 3, 2, 1];
            const step = now - phrase.current.time < 900 ? phrase.current.step + 1 : 0;
            phrase.current = { time: now, step };
            sound.band(id, (note + offsets[step % offsets.length]) % 5);
            setBeat(b => b + 1);
            if (hint === i) setHint((i + 1) % instruments.length);
          }}>{id === 'bar' ? <Xylophone star={note === 4} /> : <span className="emoji" aria-hidden="true">{glyph}</span>}</Tap>)}
    </div>
  </section>;
}

export function NightTrain() {
  return <section className="screen adventure route route-camp night-train" data-testid="night-train" aria-label="おやすみごう">
    <div className="route-sun" />
    <div className="route-hills" />
    <div className="route-lane" />
    <div className="route-vehicle"><VehicleArt vehicle="train" /><span className="night-lantern" aria-hidden="true">🏮</span></div>
  </section>;
}
