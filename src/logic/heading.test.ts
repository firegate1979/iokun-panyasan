import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AIRSHIP_NOSE_X, ART_FACING, RIDE_TRAVEL_X, airshipOrbit, airshipVelocity, localXToWorld } from './heading';
import { VehicleArt } from '../screens/Journey';
import { ENGINE, TRUCK } from '../three/zones';

const css = readFileSync('src/adventure.css', 'utf8');

describe('vehicles always drive forward', () => {
  it('3D airship nose points along its orbit velocity at every angle', () => {
    for (const rx of [3, 5.6]) for (let i = 0; i < 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      const v = airshipVelocity(a, rx);
      const o = airshipOrbit(a, rx);
      const x = localXToWorld(o.rotY);
      const dot = (x.x * AIRSHIP_NOSE_X) * v.x + (x.z * AIRSHIP_NOSE_X) * v.z;
      expect(dot).toBeGreaterThan(0);
    }
  });

  it('2D art faces the travel direction (flipped, truck native)', () => {
    const flipped = (v: 'train' | 'truck' | 'airship') => renderToStaticMarkup(createElement(VehicleArt, { vehicle: v })).includes('scale(-1 1)');
    // native art: truck cab right; train & airship drawn facing left, so they must be mirrored
    const native = { truck: 1, train: -1, airship: -1 } as const;
    for (const v of ['train', 'truck', 'airship'] as const) {
      const facing = native[v] * (flipped(v) ? -1 : 1);
      expect(facing * RIDE_TRAVEL_X).toBeGreaterThan(0);
      expect(ART_FACING[v] * RIDE_TRAVEL_X).toBeGreaterThan(0);
    }
  });

  it('road scrolls left and the bedtime train rolls right', () => {
    expect(css).toMatch(/@keyframes road \{ to \{ background-position-x: -\d+px; \} \}/);
    const m = css.match(/@keyframes bedtime-roll \{ from \{ translate: (-?\d+)%[^}]*\} to \{ translate: (-?\d+)%/)!;
    expect(Number(m[2]) - Number(m[1])).toBeGreaterThan(0);
    expect(css).not.toMatch(/airship-float \{[^@]*translate: -?\d+% /);
  });

  it('3D forest engine and harbor truck have their front on +x', () => {
    expect(ENGINE.funnelX).toBeGreaterThan(ENGINE.cabX);
    expect(ENGINE.boilerX).toBeGreaterThan(ENGINE.cabX);
    expect(TRUCK.cabX).toBeGreaterThan(TRUCK.loadX);
  });
});
