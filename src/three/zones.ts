import * as THREE from 'three';
import { bake, group, Kit } from './kit';
import type { Zone } from '../logic/journey';

/** Forest-station locomotive layout along x: the funnel/boiler end is the front and faces +x (right). */
export const ENGINE = { wheelX: .58, boilerX: .26, cabX: -.54, funnelX: .67 };
/** Harbor delivery truck: the red cab is the front and faces +x (right); the load sits behind it. */
export const TRUCK = { cabX: .59, loadX: -.35 };

type Feature = { id: string; label: string; root: THREE.Group; motion: (t: number) => void; started: number };
export class ZoneStage {
  private readonly kit = new Kit();
  private readonly root: THREE.Group;
  readonly features: Feature[] = [];
  private bedrolls?: THREE.Group;

  constructor(scene: THREE.Scene, zone: Zone) {
    this.root = group(scene);
    const k = this.kit;
    const part = k.part.bind(k);
    const sand = k.toon(0xf5d293), wood = k.toon(0xa76e49), cream = k.toon(0xffe8bd);
    const red = k.toon(0xe86f57), jade = k.toon(0x44a27d), aqua = k.gloss(0x65c9e6);
    const roots = group(this.root);
    const feature = (id: string, label: string, x: number, z: number,
      build: (g: THREE.Group, m: THREE.Group) => (t: number) => void) => {
      const root = group(this.root, [x, 0, z]);
      const still = group(root), moving = group(root);
      const motion = build(still, moving);
      k.bakeToon(still);
      k.bakeToon(moving);
      bake(still);
      bake(moving);
      this.features.push({ id, label, root, motion, started: -Infinity });
      motion(0);
    };
    if (zone === 'plaza') {
      feature('fountain', 'ふんすい', 3, 0.6, (g, m) => {
        part(g, 'y', cream, [1.05, .35, 1.05], [0, .18, 0]);
        part(g, 'y', aqua, [.87, .08, .87], [0, .38, 0]);
        part(g, 'y', cream, [.16, .56, .16], [0, .64, 0]);
        part(m, 's', aqua, [.24, .34, .24], [0, .99, 0]);
        for (let i = 0; i < 8; i++) {
          const a = i * Math.PI / 4;
          part(m, 's', aqua, [.085, .13, .085], [Math.cos(a) * .69, .67, Math.sin(a) * .69]);
        }
        return t => { m.position.y = Math.sin(t * 10) * .26; m.rotation.y = t * 2; };
      });
      feature('windmill', 'かざぐるま', -3.3, -2.1, (g, m) => {
        part(g, 'y', wood, [.11, 1.7, .11], [0, .85, 0]);
        m.position.y = 1.7;
        for (let i = 0; i < 4; i++) {
          const a = i * Math.PI / 2;
          part(m, 'rb', i % 2 ? cream : red, [.25, .86, .16], [Math.sin(a) * .45, Math.cos(a) * .45, 0], [0, 0, -a]);
        }
        return t => { m.rotation.z = t * 5; };
      });
    } else if (zone === 'camp') {
      const night = k.toon(0x253658), meadow = k.toon(0x455c70);
      const lilac = k.toon(0xa289c4), pine = k.toon(0x273f59), canvas = k.toon(0xffad80);
      const glow = k.basic(0xffd586), star = k.basic(0xfff0c7);
      part(roots, 'y', night, [25, .3, 25], [0, -.25, 0]);
      part(roots, 'y', meadow, [7.6, .28, 6.3], [0, -.18, 1]);
      for (let i = 0; i < 9; i++) {
        const x = (i - 4) * 2.13, z = -6.5 + Math.cos(i * 1.7) * 1.2;
        part(roots, 'y', wood, [.18, 1.1, .18], [x, .52, z]);
        part(roots, 'k', pine, [.87, 2.7, .87], [x, 1.9, z]);
        part(roots, 'k', meadow, [.69, 2.3, .69], [x, 2.69, z]);
      }
      for (let i = 0; i < 42; i++) {
        const x = (i % 14 - 6.5) * 1.35, y = 3.4 + Math.floor(i / 14) * 1.2 + Math.sin(i * 3) * .5;
        const size = i % 7 === 0 ? .069 : .031;
        part(roots, 's', star, [size, size, size], [x, y, -8.7]);
      }
      part(roots, 's', glow, [.43, .43, .14], [4.2, 4.62, -7]);
      for (const [x, z, color] of [[-3.1, -.6, canvas], [3.2, -.5, lilac]] as const) {
        part(roots, 'p', color, [1.38, 1.6, 2.25], [x, .8, z]);
        part(roots, 'p', night, [.66, .89, .04], [x, .43, z + 1.12]);
        part(roots, 'b', cream, [1.5, .07, 2.35], [x, .02, z]);
        part(roots, 's', glow, [.1, .12, .1], [x, 1.16, z + 1.13]);
      }
      this.bedrolls = group(this.root);
      this.bedrolls.visible = false;
      for (const [i, color] of [0x988dd0, 0xba82a9, 0x74aab3, 0xc48c69].entries()) {
        const x = (i - 1.5) * 2.1;
        part(this.bedrolls, 'rb', k.toon(color), [1.75, .15, 1.9], [x, .05, 1.5]);
        part(this.bedrolls, 'rb', cream, [1.18, .16, .54], [x, .16, 2.13]);
      }
      k.bakeToon(this.bedrolls);
      feature('fire', 'たきび', .05, 2.55, (g, m) => {
        for (let i = 0; i < 8; i++) {
          const a = i * Math.PI / 4;
          part(g, 's', k.toon(0x8890a4), [.16, .13, .18], [Math.cos(a) * .69, .09, Math.sin(a) * .69]);
        }
        for (const a of [-.62, .62]) part(g, 'rb', wood, [1.06, .17, .2], [0, .15, 0], [0, a, 0]);
        part(m, 's', k.basic(0xff764b), [.34, .54, .29], [0, .45, 0], [0, 0, -.19]);
        part(m, 's', glow, [.2, .39, .23], [.1, .35, .04], [0, 0, .16]);
        return t => { m.scale.set(1, 1 + Math.sin(t * 16) * .12, 1); };
      });
      feature('lantern', 'らんたん', -2.4, 1.8, (g, m) => {
        part(g, 'y', wood, [.1, 1.27, .1], [0, .64, 0]);
        part(g, 'rb', wood, [.49, .09, .17], [.13, 1.25, 0]);
        part(m, 'rb', glow, [.32, .47, .31], [.33, .96, 0]);
        part(m, 'p', red, [.23, .13, .36], [.33, 1.26, 0]);
        return t => { m.rotation.z = Math.sin(t * 7) * .12; };
      });
      feature('star', 'ながれぼし', 2.85, -2.9, (g, m) => {
        part(g, 's', glow, [.15, .15, .15], [0, 2.72, 0]);
        part(m, 's', star, [.23, .07, .07], [0, 2.72, 0], [0, 0, .38]);
        return t => {
          m.visible = t > 0 && t < 1.4;
          m.position.set(-t * 4.8, t * 1.5, 0);
        };
      });
      feature('tent', 'てんとで ばあ', 3.1, .6, (g, m) => {
        part(m, 'rb', lilac, [.63, .85, .08], [.0, .45, .04]);
        return t => { m.rotation.z = Math.sin(Math.min(t, 1) * Math.PI / 2) * .73; };
      });
      feature('band', 'ぽかぽか おんがくたい', 0, -3.4, (g, m) => {
        part(g, 'y', wood, [2.76, .32, 1.8], [0, .15, 0]);
        for (const x of [-2, 2]) {
          part(g, 'y', wood, [.07, 2.12, .07], [x, 1.13, 0]);
          part(g, 's', glow, [.16, .16, .16], [x, 2.24, 0]);
        }
        for (let i = 0; i < 9; i++) part(g, 's', glow, [.085, .085, .085], [(i - 4) * .49, 1.87 + .02 * (i - 4) ** 2, 0]);
        part(m, 'y', red, [.56, .55, .56], [-1.22, .67, .42]);
        part(m, 'y', cream, [.58, .12, .58], [-1.22, .97, .42]);
        for (let i = 0; i < 5; i++) part(m, 'rb', i % 2 ? red : lilac, [.19, .12, .6 + i * .075], [-.53 + i * .23, .62, .56]);
        part(m, 'k', glow, [.46, .63, .46], [1.18, .68, .5]);
        return t => { m.position.y = Math.abs(Math.sin(t * 6)) * .1; };
      });
    } else {
      const forest = zone === 'forest';
      part(roots, 'y', k.toon(forest ? 0x73b67b : 0x78cbe3), [25, .3, 25], [0, -.25, 0]);
      part(roots, 'y', forest ? k.toon(0xacd778) : sand, [7.6, .34, forest ? 6.8 : 5.5], [0, -.22, 1]);
      if (forest) {
        for (let i = 0; i < 9; i++) {
          const x = (i - 4) * 1.75, z = -5 - Math.cos(i * 1.75) * 1.45;
          part(roots, 'y', wood, [.22, 1.5, .22], [x, .72, z]);
          for (let j = 0; j < 3; j++) part(roots, 'k', k.toon([0x488e60, 0x579e65, 0x62ae72][j]), [1.05 - j * .2, 1.73, 1.05 - j * .2], [x, 1.5 + j * .71, z]);
        }
        part(roots, 'rb', cream, [3.1, 1.8, 1.5], [0, .88, -3.5]);
        part(roots, 'p', red, [2.6, .72, 1.5], [0, 2.0, -3.5]);
        part(roots, 'rb', jade, [1.05, 1.2, .12], [0, .65, -2.7]);
        for (let i = 0; i < 16; i++) part(roots, 'b', wood, [.35,.08,1.35], [(i - 7.5) * .63, .02, -1.85]);
        for (const z of [-2.3,-1.4]) part(roots, 'b', k.toon(0x69675d), [10,.1,.075], [0,.08,z]);
        const engine = group(roots, [1.8,.12,-1.86]);
        for (const x of [-ENGINE.wheelX, ENGINE.wheelX]) for (const z of [-.43,.43]) part(engine,'y',k.toon(0x454348),[.24,.13,.24],[x,.24,z],[Math.PI/2,0,0]);
        part(engine,'y',red,[.43,1.31,.43],[ENGINE.boilerX,.71,0],[0,0,Math.PI/2]);
        part(engine,'rb',jade,[.66,.85,.86],[ENGINE.cabX,.82,0]);
        part(engine,'b',aqua,[.35,.33,.055],[ENGINE.cabX + .02,1.0,.454]);
        part(engine,'y',wood,[.14,.66,.14],[ENGINE.funnelX,1.04,0]);
        feature('crossing', 'ふみきり', -3, -1.3, (g, m) => {
          part(g, 'y', wood, [.14, 1.35, .14], [0,.68,0]);
          m.position.y = 1.04;
          for(let i=0; i<6; i++) part(m, 'b', i%2 ? red : cream, [.26,.16,.16], [i*.26,0,0]);
          return t => { m.rotation.z = Math.PI * .37 * (1 - Math.sin(Math.min(t, 2) * Math.PI / 2) ** 2); };
        });
        feature('stump', 'きりかぶ', -2.6, 1.45, (g, m) => {
          part(g, 'y', wood, [.59,.63,.59], [0,.32,0]);
          part(g, 'y', cream, [.55,.04,.55], [0,.65,0]);
          part(m, 's', k.gloss(0xebc17c), [.27,.29,.26], [0,.68,0]);
          return t => { m.position.y = Math.sin(Math.min(2, t) * Math.PI / 2) * .55; };
        });
        feature('slide', 'どんぐり すべりだい', 2.85, -.5, (g, m) => {
          part(g, 'rb', red, [1.65,.13,.62], [0,.65,0], [0,0,-.68]);
          part(g, 'b', wood, [.22,1.19,.5], [-.62,.59,0]);
          part(m, 's', k.gloss(0x95633e), [.21,.22,.21], [0,0,0]);
          return t => { const p = Math.min(t / 1.65, 1); m.position.set(-.68 + p * 1.36, 1.24 - p * .94, 0); m.rotation.z = -p * 6; };
        });
        feature('picnic', 'ぴくにっく', 2.5, 2, (g, m) => {
          for(let i=0;i<16;i++) part(g,'b', i%2 === Math.floor(i/4)%2 ? cream:red,[.37,.03,.37],[(i%4-1.5)*.37,.04,(Math.floor(i/4)-1.5)*.37]);
          part(m,'rb',wood,[.52,.27,.42],[0,.21,0]);
          return t => { m.position.y = Math.abs(Math.sin(Math.min(2,t)*Math.PI)) * .22; };
        });
      } else {
        part(roots,'b',wood,[3.9,.26,3.0],[0,.1,-3.3]);
        for (let i=0;i<9;i++) part(roots,'b',cream,[3.9,.047,.28],[0,.25,-4.53+i*.31]);
        const truck = group(roots, [.8,.05,-2.09]);
        for(const x of [-.57,.57]) for(const z of [-.4,.4]) part(truck,'y',k.toon(0x48474c),[.24,.14,.24],[x,.25,z],[Math.PI/2,0,0]);
        part(truck,'rb',k.toon(0xf3a454),[1.5,.47,.79],[TRUCK.loadX,.58,0]);
        part(truck,'rb',red,[.72,.77,.82],[TRUCK.cabX,.64,0]);
        part(truck,'b',aqua,[.42,.28,.08],[TRUCK.cabX + .06,.87,.44]);
        feature('lighthouse','とうだい',-3,-2.4,(g,m)=>{
          for(let i=0;i<6;i++) part(g,'y',i%2?cream:red,[.58-i*.033,.39,.58-i*.033],[0,.2+i*.385,0]);
          part(g,'k',red,[.52,.55,.52],[0,2.86,0]);
          part(m,'s',k.gloss(0xffdf7e,0xf1af47),[.38,.35,.38],[0,2.45,0]);
          part(m,'s',k.basic(0xffdf7e,.48),[.8,.12,.18],[.63,2.45,0]);
          return t=>{ m.rotation.y=t*2; };
        });
        feature('crane','くれーん',2.6,-2.15,(g,m)=>{
          part(g,'rb',k.toon(0xf2ae40),[1.2,.47,.84],[0,.24,0]);
          part(g,'b',wood,[.17,2.46,.17],[0,1.26,0]);
          part(m,'b',k.toon(0xf2ae40),[1.68,.22,.19],[.65,2.4,0]);
          part(m,'y',wood,[.035,1.04,.035],[1.33,1.84,0]);
          part(m,'rb',red,[.44,.3,.4],[1.33,1.21,0]);
          return t=>{ m.rotation.y=Math.sin(Math.min(t,2.5)*Math.PI/2.5)*1.2; };
        });
        feature('sandcastle','すなのおしろ',-2.85,1.3,(g,m)=>{
          part(g,'rb',sand,[1.44,.55,.98],[0,.28,0]);
          for(const x of [-.52,.52]) part(g,'y',sand,[.28,.96,.28],[x,.5,0]);
          part(m,'rb',k.toon(0xe6aa62),[.61,.47,.57],[0,.71,0]);
          return t=>{ m.position.y=Math.sin(Math.min(t,2)*Math.PI/2)*.23; };
        });
        feature('shower','しゃわあ',2.95,1.3,(g,m)=>{
          part(g,'rb',aqua,[1.52,.15,.96],[0,.1,0]);
          part(g,'y',jade,[.11,1.33,.11],[.6,.7,0]);
          part(g,'rb',jade,[.74,.1,.3],[.27,1.35,0]);
          for(let i=0;i<6;i++) part(m,'s',aqua,[.058,.095,.058],[(i%3)*.19-.15,.78+Math.floor(i/3)*.36,.15]);
          return t=>{ m.position.y=-((t*1.7)% .53); };
        });
        feature('wave','なみ',0,-4.5,(g,m)=>{
          part(g,'y',aqua,[2.45,.13,1.45],[0,.02,0]);
          for(let i=0;i<5;i++) part(m,'s',k.basic(0xeaffff),[.39,.06,.22],[(i-2)*.73,.14,.35]);
          return t=>{ m.position.z=Math.sin(t*6)*.44; };
        });
      }
    }
    k.bakeToon(roots);
    bake(roots);
  }

  setBedrolls(show: boolean) {
    if (this.bedrolls) this.bedrolls.visible = show;
  }

  play(id: string, now = performance.now()) {
    const f = this.features.find(feature => feature.id === id);
    if (f) f.started = now;
  }

  update(now: number) {
    for (const f of this.features) {
      if (!Number.isFinite(f.started)) {
        if (f.id === 'fire') f.motion(now / 1000);
        continue;
      }
      const elapsed = (now - f.started) / 1000;
      f.motion(elapsed < 3.25 ? elapsed : 0);
      if (elapsed >= 3.25) f.started = -Infinity;
    }
  }

  dispose() {
    this.root.removeFromParent();
    this.kit.disposeTree(this.root);
  }
}
