// 『3D ぽかぽか ひろば』: one shared WebGL2 renderer for the whole app.
// Fixed camera, slow motion, generous hit spheres, no flashing (2-year-old rules).
import * as THREE from 'three';
import { chibiIds, type CastId, type ChibiId } from '../characters';
import { DECO_NAME, type DecoId, type Prize } from '../logic/gacha';
import { ZoneStage } from './zones';
import { guard, instantOk } from '../input/guard';
import type { Zone } from '../logic/journey';
import { bake, group, Kit } from './kit';
import { airshipOrbit } from '../logic/heading';
import { airship, capsule, chibi, decoration, photoStand, robot, type Rig } from './rigs';

export type Phase = 'day' | 'evening' | 'night';
export type PlazaEvents = {
  press?: (name: string) => void;
  tap?: (rig: { id: string; name: string }) => void;
  landed?: (prize: Prize) => void;
  tucked?: (rig: { id: string; name: string }, remaining: number) => void;
};
export type Inset = { bottom: number; right: number };

type Actor = Rig & {
  x: number; z: number; y: number; vy: number; h: number; th: number; spin: number;
  sqv: number; sqx: number; ph: number; state: 'idle' | 'walk' | 'home' | 'bed' | 'asleep' | 'gone';
  idle: number; wave: number; grow: number; tx: number; tz: number; blink: number; a: number; loop: number;
  zzz?: THREE.Sprite; bedX?: number; bedZ?: number;
  /** just arrived from a capsule: never the one sent home to make room */
  fresh?: boolean;
};

/** Hit spheres are this much larger than each friend's body. */
export const HIT_SLOP = 1.25;
const CAPSULE_TOYS: readonly DecoId[] = ['swing', 'lantern', 'seesaw', 'tunnel', 'conveyor', 'whale-spray'];
const CAPSULE_COLORS = [0xff7f6a, 0x3d8bea, 0xf2b90f, 0x49b267, 0xff8fb8];
const DOOR = { x: 0, z: -4.2 };
const DECO_SPOTS: Partial<Record<DecoId, [number, number, number]>> = {
  croissant: [-3.6, -3.2, 1.2],
  donut: [3.6, -3.4, 1.1],
  melonpan: [-5.2, -0.6, 1.1],
  baguette: [5.2, -0.8, 1.2],
  pretzel: [-2.2, -4.6, 0.9],
  cupcake: [2.2, -4.6, 1.0],
};

function zzzTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  if (x) {
    x.fillStyle = '#ffffff';
    x.strokeStyle = '#6f7fd8';
    x.lineWidth = 8;
    x.lineJoin = 'round';
    for (const [ox, oy, r] of [[34, 86, 19], [71, 54, 14], [100, 25, 9]]) {
      x.beginPath();
      for (let i = 0; i < 8; i++) {
        const angle = i * Math.PI / 4;
        const radius = r * (i % 2 ? .33 : 1);
        const px = ox + Math.cos(angle) * radius, py = oy + Math.sin(angle) * radius;
        if (i === 0) x.moveTo(px, py);
        else x.lineTo(px, py);
      }
      x.closePath();
      x.stroke();
      x.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class WorldHost {
  readonly renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private homeStage = group(this.scene);
  private stage?: ZoneStage;
  private zone: Zone = 'plaza';
  private disposed = false;
  private delays = new Set<ReturnType<typeof setTimeout>>();
  private dpr = Math.min(globalThis.devicePixelRatio || 1, 1.5);
  private samples: number[] = [];
  private cam = new THREE.PerspectiveCamera(40, 1, 0.1, 120);
  private kit = new Kit();
  private hemi = new THREE.HemisphereLight(0xfff6e6, 0x8fc07a, 1.7);
  private sun = new THREE.DirectionalLight(0xffffff, 2.6);
  private winMat: THREE.MeshPhysicalMaterial;
  private puffs: THREE.Mesh[] = [];
  private clouds: THREE.Group[] = [];
  private moon: THREE.Group;
  private daybed: THREE.Group;
  private quilt: THREE.Mesh;
  private shutter: THREE.Group;
  private shutterMat: THREE.MeshPhysicalMaterial;
  private shutterGoal = 2.05;
  private napper?: Actor;
  private stars: THREE.Mesh[] = [];
  private actors: Actor[] = [];
  private bench = new Map<string, Actor>(); // built rigs not currently in the plaza
  private playground?: { toy: THREE.Group; actor: Actor; kind: 'swing' | 'seesaw' | 'nearby'; feature?: string; age: number };
  private playgroundWait = 1.5;
  private playgroundIndex = 0;
  private playgroundPosition = new THREE.Vector3();
  private decos = new Map<DecoId, THREE.Group>();
  private plazaDecorations = new Map<DecoId, THREE.Group>();
  private drops: { g: THREE.Group; y: number; vy: number; b: number; rest: number; prize: Prize; x: number; z: number }[] = [];
  private photos = new Map<string, Actor>();
  private textures = new Map<string, THREE.Texture>();
  private phase: Phase = 'day';
  private crowd = 8;
  private roster: CastId[] = [];
  private active = true;
  private raf = 0;
  private last = 0;
  private frames = 0;
  private fpsAt = 0;
  private fps = 0;
  private parade = 18;
  private halfW = 4;
  private pressed = new Map<number, Actor>();
  private mouseRelease?: { actor: Actor; id: number; x: number; y: number; at: number };
  private zzzTex = zzzTexture();
  private reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  private ray = new THREE.Raycaster();
  private ndc = new THREE.Vector2();
  private sph = new THREE.Sphere();
  private tmp = new THREE.Vector3();
  bedtime = false;

  constructor(private canvas: HTMLCanvasElement, private events: PlazaEvents = {}) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.sun.position.set(5, 10, 7);
    this.scene.add(this.hemi, this.sun);
    this.winMat = this.kit.gloss(0xbfe6ff, 0x000000) as THREE.MeshPhysicalMaterial;
    this.shutterMat = this.kit.gloss(0xb8845f, 0x000000) as THREE.MeshPhysicalMaterial;
    this.shutter = this.buildShutter();
    this.setShutter(false, false, true);
    this.moon = this.buildStage();
    this.daybed = group(this.homeStage, [-2.23, 0, 2.0]);
    const k = this.kit;
    const pine = k.toon(0xd57e53);
    k.part(this.daybed, 'rb', pine, [1.9, .34, 1.28], [0, .28, 0]);
    k.part(this.daybed, 'rb', pine, [.23, .92, 1.37], [-.89, .47, 0]);
    k.part(this.daybed, 'rb', k.toon(0xfff0c8), [1.68, .22, 1.13], [.06, .48, 0]);
    k.part(this.daybed, 'rb', k.toon(0xffefd9), [.51, .25, .85], [-.52, .63, 0]);
    this.quilt = k.part(this.daybed, 'rb', k.gloss(0xf58aac), [1.1, .28, 1.18], [.34, .56, .04]);
    for (const x of [-.72, .72])
      for (const z of [-.46, .46])
        k.part(this.daybed, 's', pine, [.15, .24, .15], [x, .13, z]);
    this.quilt.userData.keep = true;
    bake(this.daybed);
    const ship = this.make('airship');
    ship.state = 'walk';
    this.scene.add(ship.root);
    this.actors.push(ship);
    canvas.addEventListener('pointerdown', this.onDown);
    canvas.addEventListener('click', this.onClick);
    window.addEventListener('pointerup', this.onRelease);
    window.addEventListener('pointercancel', this.onCancel);
    canvas.addEventListener('lostpointercapture', this.onCancel);
    window.addEventListener('blur', this.clearPresses);
    window.addEventListener('pagehide', this.clearPresses);
    document.addEventListener('visibilitychange', this.clearPresses);
    document.addEventListener('visibilitychange', this.visibility);
    this.setZone('plaza');
    this.visibility();
  }

  setZone(zone: Zone) {
    if (this.stage && zone === this.zone) return;
    this.stage?.dispose();
    this.zone = zone;
    this.homeStage.visible = zone === 'plaza';
    this.stage = new ZoneStage(this.scene, zone);
    this.refreshDecorations();
    if (zone === 'camp' && !this.bedtime) {
      this.ground().forEach((a, i) => {
        const row = Math.floor(i / 4);
        a.x = a.tx = ((i % 4) - 1.5) * 1.43;
        a.z = a.tz = row ? 3.85 : .42;
        a.h = a.th = 0;
      });
    }
    const ship = this.actors.find(actor => actor.fly);
    if (ship) ship.root.visible = zone === 'plaza';
  }

  zoneTargets() {
    const features = this.stage?.features.map(({id, label, root}) => ({
      id, label, point: this.project(root.position.clone().setY(id === 'star' ? 2.72 : id === 'lighthouse' ? 1.7 : .85)),
    })) ?? [];
    for (const id of CAPSULE_TOYS) {
      const toy = this.zone === 'plaza' ? this.plazaDecorations.get(id) ?? this.decos.get(id) : this.decos.get(id);
      if (toy?.visible) features.push({id:`deco.${id}`,label:DECO_NAME[id],point:this.project(toy.position.clone().setY(.6))});
    }
    return features;
  }

  playFeature(id: string) {
    this.stage?.play(id);
    if (id.startsWith('deco.')) {
      const key = id.slice(5) as DecoId;
      const toy = this.zone === 'plaza' ? this.plazaDecorations.get(key) ?? this.decos.get(key) : this.decos.get(key);
      if (toy?.visible) {
        toy.userData.played = this.last / 1000;
        this.inviteToDecoration(toy);
      }
      this.wave();
    }
    if (id === 'fountain' || id === 'windmill') {
      const root = this.stage?.features.find(f => f.id === id)?.root;
      if (root) this.inviteToDecoration(root, 'nearby', id);
    }
    if (id === 'stump' || id === 'picnic' || id === 'band') this.allJump();
  }

  wave() {
    for (const actor of this.ground().slice(0, 3)) actor.wave = 2;
  }

  private buildShutter() {
    const g = group(this.homeStage, [0, this.shutterGoal, -4.33]);
    for (let i = 0; i < 8; i++) {
      this.kit.part(g, 'rb', this.shutterMat, [1.36, .2, .16], [0, i * .21, 0]);
    }
    const housing = group(this.homeStage, [0, 1.85, -4.23]);
    this.kit.part(housing, 'rb', this.shutterMat, [1.54, .31, .32], [0, 0, 0]);
    return g;
  }

  setShutter(inviting: boolean, closed = false, restore = false) {
    this.shutterMat.emissive.set(inviting ? 0xffba45 : 0x000000);
    this.shutterMat.emissiveIntensity = inviting ? .85 : 0;
    this.shutterGoal = closed ? .13 : 1.83;
    if (restore) this.shutter.position.y = this.shutterGoal;
  }

  objectPosition(which: 'daybed' | 'shutter' | 'showcase'): [number, number] {
    const point = which === 'showcase' ? new THREE.Vector3(1.38, .9, -4.17) : which === 'daybed' ? this.daybed.position.clone().setY(.65) : new THREE.Vector3(0, 1.2, -4.23);
    return this.project(point);
  }

  startNap() {
    const actor = this.ground().find(a => a.id !== 'photo' && (a.state === 'idle' || a.state === 'walk'));
    if (!actor) return;
    this.napper = actor;
    actor.state = 'bed';
    actor.tx = this.daybed.position.x;
    actor.tz = this.daybed.position.z + .14;
  }

  patNap() {
    const a = this.napper;
    if (!a) return undefined;
    if (a.state !== 'asleep') {
      a.x = a.tx;
      a.z = a.tz;
      a.y = a.vy = 0;
      this.tuck(a, true);
    }
    this.quilt.scale.y = .21;
    return a.id;
  }

  endNap() {
    const a = this.napper;
    if (!a) return;
    this.napper = undefined;
    this.clearSleepSprite(a);
    if (a.blanket) a.blanket.visible = false;
    this.clearSleepSprite(a);
    this.setEyes(a, 1);
    a.state = 'idle';
  }

  // ---------------------------------------------------------------- stage
  private buildStage() {
    const k = this.kit;
    const s = this.homeStage;
    const ground = group(s);
    k.part(ground, 'y', k.toon(0x9fdc84), [30, 0.4, 30], [0, -0.21, 0]);
    k.part(ground, 'y', k.toon(0xb4e797), [11, 0.4, 11], [0, -0.2, 0]);
    k.part(ground, 'y', k.toon(0xf5e6c0), [5.6, 0.42, 5.6], [0, -0.19, 0.4]);
    k.part(ground, 'y', k.toon(0xffdc96), [2.2, 0.44, 2.2], [0, -0.18, 0.4]);
    // path to the door
    k.part(ground, 'b', k.toon(0xf5e6c0), [1.6, 0.42, 2.6], [0, -0.19, -3.2]);
    for (const [c, n] of [[0xff8fa0, 0], [0xfff3a8, 1], [0xffffff, 2], [0xffb85c, 3]] as const)
      for (let j = 0; j < 4; j++) {
        const a = n * 1.57 + j * 0.36 + 0.4;
        k.part(ground, 's', k.toon(c), [0.14, 0.1, 0.14], [Math.cos(a) * 6.8, 0.08, Math.sin(a) * 5.4 + 0.4]);
      }
    bake(ground);
    const house = group(s, [0, 0, -5.8]);
    k.part(house, 'rb', k.toon(0xfff1d6), [4.4, 2.5, 2.6], [0, 1.25, 0]);
    k.part(house, 'p', k.gloss(0xe5604d), [3.5, 1.7, 2.5], [0, 3.3, 0]);
    k.part(house, 'rb', k.toon(0xa86a3a), [1.0, 1.55, 0.12], [0, 0.78, 1.3]);
    k.part(house, 's', k.gloss(0xe9a857), [0.66, 0.46, 0.5], [0, 2.95, 1.2]);
    k.part(house, 'y', k.toon(0xc9826b), [0.24, 1.1, 0.24], [1.3, 3.55, -0.2]);
    // awning stripes
    for (let i = 0; i < 7; i++) k.part(house, 'b', k.toon(i % 2 ? 0xffffff : 0xff8fa0), [0.66, 0.1, 0.7], [-1.98 + i * 0.66, 2.42, 1.5], [0.35, 0, 0]);
    k.part(house, 'b', this.winMat, [0.9, 0.8, 0.1], [-1.35, 1.4, 1.3]);
    k.part(house, 'b', this.winMat, [0.9, 0.8, 0.1], [1.35, 1.4, 1.3]);
    for (const x of [-1.35, 1.35]) k.part(house, 'b', k.toon(0xa86a3a), [0.06, 0.8, 0.06], [x, 1.4, 1.36]);
    bake(house);
    this.puffs = [0, 1, 2].map((i) => {
      const m = k.part(house, 's', k.basic(0xffffff, 0.85), [0.2, 0.2, 0.2], [1.3, 4.2, -0.2]);
      m.userData.p = i / 3;
      return m;
    });
    const trees = group(s);
    for (const [x, z, sc] of [[-6.8, -3.4, 1.15], [6.8, -3.8, 1.25], [-8, 1.8, 0.95], [8, 1.2, 1.05], [-4.6, -6.6, 1], [4.8, -6.8, 0.9]]) {
      const t = group(trees, [x, 0, z]);
      t.scale.setScalar(sc);
      k.part(t, 'y', k.toon(0xa86a3a), [0.22, 1.3, 0.22], [0, 0.65, 0]);
      k.part(t, 's', k.toon(0x58ad5c), [1.05, 1, 1.05], [0, 2, 0]);
      k.part(t, 's', k.toon(0x6cc56d), [0.72, 0.7, 0.72], [0.15, 2.85, 0.1]);
      k.part(t, 's', k.gloss(0xff6b5a), [0.12, 0.12, 0.12], [0.6, 2.2, 0.75]);
      k.part(t, 's', k.gloss(0xff6b5a), [0.12, 0.12, 0.12], [-0.5, 2.5, 0.7]);
      t.updateMatrixWorld();
      for (const mesh of [...t.children]) trees.attach(mesh);
      t.removeFromParent();
    }
    bake(trees);
    const white = k.basic(0xffffff);
    this.clouds = [[-7, 7.4, -10], [2, 8.3, -12], [8, 7, -9]].map((p) => {
      const g = group(s, p);
      k.part(g, 's', white, [1.1, 0.7, 0.7], [0, 0, 0]);
      k.part(g, 's', white, [0.8, 0.6, 0.6], [0.95, -0.05, 0]);
      k.part(g, 's', white, [0.7, 0.5, 0.6], [-0.95, -0.08, 0]);
      bake(g);
      return g;
    });
    // るな (moon) and きらり (stars) only show at night
    const moon = group(s, [-5.5, 8.6, -11]);
    k.part(moon, 's', k.gloss(0xfff3a8, 0xffe58a), [1.1, 1.1, 0.6], [0, 0, 0]);
    k.part(moon, 's', k.basic(0xfff8d0, 0.25), [1.6, 1.6, 0.4], [0, 0, -0.2]);
    moon.visible = false;
    for (let i = 0; i < 14; i++) {
      const st = k.part(s, 'p', k.gloss(0xfff6c0, 0xfff0a0), [0.14, 0.2, 0.05], [-11 + i * 1.7, 8 + ((i * 37) % 5) * 0.7, -13 - (i % 3)]);
      st.userData.tw = i * 0.7;
      st.visible = false;
      this.stars.push(st);
    }
    return moon;
  }

  // ---------------------------------------------------------------- cast
  private make(id: CastId): Actor {
    const rig = id === 'robot' ? robot(this.kit) : id === 'airship' ? airship(this.kit) : chibi(this.kit, id as ChibiId);
    return this.actorize(rig);
  }

  private actorize(rig: Rig): Actor {
    return Object.assign(rig, {
      x: 0, z: 0, y: 0, vy: 0, h: 0, th: 0, spin: 0, sqv: 0, sqx: 1, ph: Math.random() * 6, state: 'idle' as const,
      idle: 0.4 + Math.random() * 1.6, wave: 0, grow: 1, tx: 0, tz: 0, blink: 2 + Math.random() * 3, a: Math.random() * 6, loop: 0,
    });
  }

  private ground() {
    return this.actors.filter((a) => !a.fly && a.state !== 'gone');
  }

  private freeSpot(): [number, number] {
    for (let i = 0; i < 24; i++) {
      const x = (Math.random() * 2 - 1) * this.halfW;
      const z = -1.2 + Math.random() * 4.2;
      const nearFeature = this.stage?.features.some(f => Math.hypot(f.root.position.x - x, f.root.position.z - z) < 1.35);
      if (!nearFeature && this.ground().every(c => Math.abs(c.x - x) + Math.abs(c.z - z) > 1.7)) return [x, z];
    }
    return [0, 2.6];
  }

  private enter(a: Actor, at?: [number, number], grow = false) {
    const [x, z] = at ?? this.freeSpot();
    a.x = a.tx = x;
    a.z = a.tz = z;
    a.y = 0;
    a.vy = 0;
    a.state = 'idle';
    a.grow = grow ? 0 : 1;
    a.size.scale.setScalar(grow ? 0.001 : a.scale);
    a.root.visible = true;
    if (a.blanket) a.blanket.visible = false;
    this.setEyes(a, 1);
    if (!this.actors.includes(a)) this.actors.push(a);
    this.scene.add(a.root);
  }

  private leave(a: Actor) {
    this.scene.remove(a.root);
    this.clearSleepSprite(a);
    a.state = 'gone';
    this.actors = this.actors.filter((x) => x !== a);
    if (a.id !== 'photo') this.bench.set(a.id, a);
  }

  private benchOrMake(id: CastId) {
    let a = this.bench.get(id);
    if (!a) {
      a = this.make(id);
      this.bench.set(id, a);
    }
    return a;
  }

  /** Friends who live in the plaza and how many may be out at once. */
  setRoster(cast: readonly CastId[], crowd: number) {
    this.roster = cast.filter((c) => c !== 'airship');
    this.crowd = this.zone === 'plaza' ? crowd : Math.min(8, crowd);
    const want = new Set(this.roster);
    for (const a of this.ground()) if (a.id !== 'photo' && !want.has(a.id as CastId)) this.leave(a);
    this.fillCrowd(false);
  }

  private visibleCast() {
    return this.ground().filter((a) => a.id !== 'photo' && a.state !== 'home');
  }

  private fillCrowd(fromDoor: boolean) {
    let out = this.visibleCast();
    while (out.length > this.crowd) {
      // over the limit: someone (never the newcomer) walks home through the shop door
      this.goHome(out.find((a) => !a.fresh) ?? out[0]);
      out = this.visibleCast();
    }
    const waiting = this.roster.filter((id) => !out.some((a) => a.id === id));
    for (const id of waiting) {
      if (this.visibleCast().length >= this.crowd) break;
      const a = this.ground().find(actor => actor.id === id) ?? this.benchOrMake(id);
      this.bench.delete(id);
      this.enter(a, fromDoor ? [DOOR.x, DOOR.z + 0.6] : undefined);
      if (fromDoor) {
        a.tx = (Math.random() * 2 - 1) * this.halfW * 0.7;
        a.tz = 1 + Math.random() * 1.5;
        a.state = 'walk';
      }
    }
  }

  private refreshDecorations() {
    for (const object of this.decos.values()) object.visible = object.userData.zone === this.zone;
    const recent = [...this.plazaDecorations.keys()].slice(-4);
    for (const [id, object] of this.plazaDecorations) {
      object.visible = this.zone === 'plaza' && recent.includes(id);
    }
  }

  setDecorations(ids: readonly DecoId[]) {
    for (const id of ids) {
      if (this.decos.has(id)) continue;
      const g = decoration(this.kit, id);
      const n = this.decos.size - 6;
      const [x, z, s] = DECO_SPOTS[id] ?? [Math.cos(n * 1.9) * 6, Math.sin(n * 1.9) * 4 - 2, .48];
      g.position.set(x, 0, z);
      g.scale.setScalar(s);
      g.userData.base = s;
      g.userData.id = id;
      const zones: Zone[] = ['forest', 'harbor', 'plaza', 'camp'];
      const fixed: Partial<Record<DecoId, Zone>> = {
        swing:'camp', lantern:'camp', 'star-banner':'camp', 'airship-flag':'camp', 'snow-lamp':'camp',
        seesaw:'forest', tunnel:'forest', blossom:'forest', maple:'forest',
        'whale-spray':'harbor', conveyor:'plaza',
      };
      g.userData.zone = fixed[id] ?? (DECO_SPOTS[id] ? 'plaza' : zones[((n % zones.length) + zones.length) % zones.length]);
      g.visible = g.userData.zone === this.zone;
      this.decos.set(id, g);
      this.scene.add(g);
      if (g.userData.zone !== 'plaza') {
        const display = g.clone();
        this.plazaDecorations.set(id, display);
        this.scene.add(display);
      }
    }
    const spots = [[-2.4, .2], [2.4, .1], [-1.8, 2.8], [1.8, 2.8]];
    [...this.plazaDecorations.values()].slice(-4).forEach((display, i) => {
      const [x, z] = spots[i];
      display.position.set(x, 0, z);
    });
    this.refreshDecorations();
  }

  private inviteToDecoration(toy: THREE.Group, kind = (toy.userData.id === 'swing' || toy.userData.id === 'seesaw'
    ? toy.userData.id : 'nearby') as 'swing' | 'seesaw' | 'nearby', feature?: string) {
    if (this.playground || this.bedtime) return;
    const { x, z } = toy.position;
    const offset = kind === 'seesaw' ? -.62 * toy.scale.x : kind === 'nearby' ? -.78 : 0;
    const tz = z + (kind === 'nearby' ? .58 : .38);
    const tx = x + offset;
    const actor = this.ground().filter(a => !a.board && a.grow >= 1 && (a.state === 'idle' || a.state === 'walk'))
      .sort((a, b) => Math.hypot(a.x - tx, a.z - tz) - Math.hypot(b.x - tx, b.z - tz))[0];
    if (!actor) return;
    actor.state = 'walk';
    actor.tx = tx;
    actor.tz = tz;
    this.playground = { toy, actor, kind, feature, age: 0 };
  }

  private updatePlayground(dt: number, time: number) {
    const play = this.playground;
    if (play) {
      const { actor, toy, kind, feature } = play;
      const seat = toy.getObjectByName('ride');
      if (!toy.visible || !this.actors.includes(actor) || actor.state === 'bed' || actor.state === 'asleep' ||
          actor.state === 'home' || actor.y > 0 || this.bedtime ||
          (feature && !this.stage?.features.some(f => f.root === toy)) || play.age > 4.6) {
        seat?.rotation.set(0, 0, 0);
        this.playground = undefined;
        this.playgroundWait = 4.5;
        if (actor.state === 'idle') actor.idle = 1;
        return;
      }
      if (actor.state === 'walk') return;
      if (play.age === 0 && feature) this.stage?.play(feature, time * 1000);
      play.age += dt;
      actor.idle = 1.5;
      const blend = Math.min(1, play.age * 2.7, Math.max(0, (4.6 - play.age) * 2.7));
      const sway = this.reduced ? 0 : Math.sin(play.age * 2.7) * blend;
      if (seat && kind !== 'nearby') {
        if (kind === 'swing') seat.rotation.x = sway * .31;
        else seat.rotation.z = sway * .22;
        this.playgroundPosition.set(kind === 'swing' ? 0 : -.62, kind === 'swing' ? -1.08 : .16, .04);
        seat.localToWorld(this.playgroundPosition);
        actor.root.position.lerp(this.playgroundPosition, blend);
        actor.legL.rotation.x = actor.legR.rotation.x = -1.08 * blend;
        actor.armL.rotation.x = actor.armR.rotation.x = -.45 * blend;
      } else if (!this.reduced) {
        actor.root.position.y += Math.max(0, sway) * .18;
        actor.head.rotation.z = sway * .12;
      }
      if (!this.reduced) actor.root.rotation.z = sway * .1;
      return;
    }
    if (this.bedtime || (this.playgroundWait -= dt) > 0) return;
    const toys = (['swing', 'seesaw'] as const).flatMap(id => {
      const toy = this.zone === 'plaza' ? this.plazaDecorations.get(id) : this.decos.get(id);
      return toy?.visible ? [toy] : [];
    });
    const features = this.stage?.features.filter(f => f.id === 'fountain' || f.id === 'windmill') ?? [];
    const index = this.playgroundIndex++ % (toys.length + features.length);
    if (index < toys.length) this.inviteToDecoration(toys[index]);
    else {
      const feature = features[index - toys.length];
      if (feature) this.inviteToDecoration(feature.root, 'nearby', feature.id);
    }
    this.playgroundWait = 4.5;
  }

  /** Photo stands from the device-only photo slots (object URLs). */
  setPhotos(urls: readonly string[]) {
    for (const [url, a] of this.photos) {
      if (urls.includes(url)) continue;
      this.leave(a);
      this.photos.delete(url);
      this.textures.get(url)?.dispose();
      this.textures.delete(url);
    }
    for (const url of urls) {
      if (this.photos.has(url)) continue;
      const tex = new THREE.TextureLoader().load(url);
      tex.colorSpace = THREE.SRGBColorSpace;
      this.textures.set(url, tex);
      const a = this.actorize(photoStand(this.kit, tex, url));
      this.photos.set(url, a);
      this.enter(a, undefined, true);
      this.after(500, () => this.jump(a));
    }
  }

  // ---------------------------------------------------------------- capsule drop
  drop(prize: Prize) {
    const [x, z] = prize.type === 'deco' ? [(DECO_SPOTS[prize.id]?.[0] ?? 2) * 0.6, (DECO_SPOTS[prize.id]?.[1] ?? -1) * 0.5 + 1] : this.freeSpot();
    const g = capsule(this.kit, CAPSULE_COLORS[this.drops.length % CAPSULE_COLORS.length]);
    g.position.set(x, 9, z);
    this.scene.add(g);
    this.drops.push({ g, y: 9, vy: 0, b: 0, rest: 0, prize, x, z });
  }

  get dropping() {
    return this.drops.length > 0;
  }

  private land(d: (typeof this.drops)[number]) {
    this.scene.remove(d.g);
    const p = d.prize;
    if (p.type === 'friend') {
      if (!this.roster.includes(p.id)) this.roster.push(p.id);
      const a = this.ground().find(actor => actor.id === p.id) ?? this.benchOrMake(p.id);
      this.bench.delete(p.id);
      // a new friend always gets in: someone else takes a break in the shop
      for (const o of this.actors) o.fresh = false;
      a.fresh = true;
      const out = this.visibleCast();
      if (out.length >= this.crowd && out.length) this.goHome(out.find((o) => o !== a) ?? out[0]);
      this.enter(a, [d.x, d.z], true);
      this.after(650, () => this.jump(a));
    } else if (p.type === 'deco') {
      this.setDecorations([p.id]);
      const g = this.zone === 'plaza' ? this.plazaDecorations.get(p.id) ?? this.decos.get(p.id) : this.decos.get(p.id);
      if (g?.visible) this.inviteToDecoration(g);
      if (g) g.userData.pop = 0;
    } else this.allJump();
    this.events.landed?.(p);
  }

  // ---------------------------------------------------------------- actions
  private after(ms: number, action: () => void) {
    const timer = setTimeout(() => {
      this.delays.delete(timer);
      if (!this.disposed) action();
    }, ms);
    this.delays.add(timer);
  }

  private jump(a: Actor) {
    if (a.state === 'asleep' || a.state === 'gone') return;
    if (a.fly) {
      if (a.loop <= 0) a.loop = 1;
      return;
    }
    if (a.y === 0 && a.grow >= 1) {
      a.vy = this.reduced ? 4.2 : 6.4;
      a.y = 0.001;
      a.sqx = 1.28;
      a.sqv = 0;
      a.wave = 0;
    }
  }

  allJump() {
    this.actors.forEach((a, i) => this.after(i * 90, () => this.jump(a)));
  }

  private goHome(a: Actor) {
    a.state = 'home';
    a.tx = DOOR.x;
    a.tz = DOOR.z;
  }

  private setEyes(a: Actor, open: number) {
    a.eyes.scale.y = Math.max(0.12, open);
  }

  setPhase(phase: Phase) {
    this.phase = phase;
    const night = phase === 'night';
    const eve = phase === 'evening';
    this.hemi.intensity = night ? this.zone === 'camp' ? .91 : .6 : eve ? 1.25 : 1.7;
    this.hemi.color.set(night ? 0x9fb4ff : eve ? 0xffd2a8 : 0xfff6e6);
    this.sun.intensity = night ? 0.7 : eve ? 1.9 : 2.6;
    this.sun.color.set(night ? 0x9fb4ff : eve ? 0xffb37a : 0xffffff);
    this.winMat.emissive.set(night || eve ? 0xffc45c : 0x000000);
    this.winMat.emissiveIntensity = night ? 1.3 : eve ? 0.6 : 0;
    this.moon.visible = night || eve;
    for (const s of this.stars) s.visible = night;
    for (const c of this.clouds) c.visible = !night;
  }

  /** Bedtime starts with the last guest and a few friends already beside the beds. */
  startBedtime(maxSleepers = 4, guest?: ChibiId): string[] {
    this.endNap();
    this.bedtime = true;
    this.stage?.setBedrolls(true);
    if (guest && !this.ground().some(a => a.id === guest)) this.enter(this.benchOrMake(guest));
    const cast = this.ground();
    const friends = cast.filter(a => a.id !== 'photo' && a.state !== 'home')
      .sort((a, b) => Number(b.id === guest) - Number(a.id === guest) || Number(!!b.fresh) - Number(!!a.fresh));
    const stay = [...friends.slice(0, guest ? 1 : 0), ...cast.filter(a => a.id === 'photo').slice(0, 1),
      ...friends.slice(guest ? 1 : 0)].slice(0, maxSleepers);
    const n = stay.length;
    stay.forEach((a, i) => {
      a.state = 'bed';
      a.bedX = (i - (n - 1) / 2) * Math.min(2.1, (this.halfW * 1.7) / Math.max(1, n - 1 || 1));
      a.bedZ = 1.6;
      a.x = a.tx = a.bedX;
      a.z = a.tz = a.bedZ;
      a.y = a.vy = 0;
    });
    for (const a of cast) if (!stay.includes(a)) this.leave(a);
    return stay.map((a) => a.name);
  }

  get awake(): number {
    return this.actors.filter((a) => a.state === 'bed').length;
  }

  wake() {
    this.endNap();
    this.bedtime = false;
    this.stage?.setBedrolls(false);
    this.setShutter(false);
    for (const a of [...this.actors]) {
      this.clearSleepSprite(a);
      if (a.blanket) a.blanket.visible = false;
      if (!a.fly) a.state = 'idle';
      this.setEyes(a, 1);
    }
    this.fillCrowd(true);
  }

  /** Restore an already-asleep night (app reopened after bedtime). */
  sleepAll() {
    for (const a of this.actors) {
      if (a.state !== 'bed') continue;
      a.x = a.tx = a.bedX ?? a.x;
      a.z = a.tz = a.bedZ ?? a.z;
      a.h = a.th = 0;
      this.tuck(a, true);
      if (a.blanket) a.blanket.scale.y = .75 * a.scale;
    }
    for (const a of [...this.actors]) if (a.state === 'home') this.leave(a);
  }

  private clearSleepSprite(a: Actor) {
    if (!a.zzz) return;
    a.root.remove(a.zzz);
    a.zzz.material.dispose();
    a.zzz = undefined;
  }

  private tuck(a: Actor, silent = false) {
    a.state = 'asleep';
    this.setEyes(a, .12);
    a.head.rotation.x = .35;
    a.head.rotation.z = .26;
    if (a.blanket) {
      a.blanket.visible = true;
      a.blanket.scale.y = this.awake ? 0.001 : .75 * a.scale;
    }
    const z = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.zzzTex, transparent: true, depthWrite: false }));
    z.scale.set(0.9, 0.9, 1);
    z.position.set(0.7 * a.scale, 2.9 * a.scale, 0.3);
    a.root.add(z);
    a.zzz = z;
    if (!silent) this.events.tucked?.(a, this.awake);
  }

  // ---------------------------------------------------------------- input
  private pick(e: { clientX: number; clientY: number }): Actor | undefined {
    const r = this.canvas.getBoundingClientRect();
    this.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1));
    this.ray.setFromCamera(this.ndc, this.cam);
    let best: Actor | undefined;
    let bd = Infinity;
    for (const a of this.actors) {
      if (a.state === 'gone' || !a.root.visible) continue;
      this.sph.center.set(a.root.position.x, a.root.position.y + a.hitY, a.root.position.z);
      // an invisible sphere a size larger than the body: small fingers land a little off
      this.sph.radius = a.hitR * HIT_SLOP;
      if (this.ray.ray.intersectSphere(this.sph, this.tmp)) {
        const depth = this.tmp.distanceTo(this.cam.position);
        this.tmp.copy(this.sph.center).project(this.cam);
        const x = (this.tmp.x - this.ndc.x) * r.width / 2;
        const y = (this.tmp.y - this.ndc.y) * r.height / 2;
        const center = x * x + y * y;
        // A deliberate center tap takes precedence over a neighboring hit sphere.
        // Bedtime still prioritizes friends who are waiting for a blanket.
        const d = this.bedtime ? depth - (a.state === 'bed' ? 1000 : 0) :
          center < 144 ? center - 1000 : depth;
        if (d < bd) {
          bd = d;
          best = a;
        }
      }
    }
    return best;
  }

  private onDown = (e: PointerEvent) => {
    // any finger counts (a hand may rest on the screen edge); the edge itself does not
    if (!this.active || e.button !== 0 || !instantOk(e.clientX, e.clientY)) return;
    if (e.pointerType === 'mouse') this.mouseRelease = undefined;
    for (const id of this.pressed.keys()) if (id === e.pointerId || !guard.isActive(id)) this.pressed.delete(id);
    const a = this.pick(e);
    if (!a || a.state === 'asleep' || a.state === 'gone') return;
    this.pressed.set(e.pointerId, a);
    if (e.pointerType !== 'mouse') guard.claimPress(e.pointerId);
    // instant squish on press; the jump comes on release
    if (!a.fly) {
      a.sqx = 0.72;
      a.sqv = 0;
    }
    this.events.press?.(a.name);
  };

  private onCancel = (e: PointerEvent) => { this.pressed.delete(e.pointerId); };
  private clearPresses = () => {
    this.pressed.clear();
    this.mouseRelease = undefined;
  };

  private onRelease = (e: PointerEvent) => {
    if (!this.active) return;
    // The friend the finger landed on answers even if it walked on (or the finger
    // slid) before the release.
    const a = this.pressed.get(e.pointerId);
    if (!a) return;
    this.pressed.delete(e.pointerId);
    if (e.pointerType === 'mouse') {
      this.mouseRelease = { actor: a, id: e.pointerId, x: e.clientX, y: e.clientY, at: performance.now() };
    } else this.answer(a);
  };

  private onClick = (e: MouseEvent) => {
    const release = this.mouseRelease;
    this.mouseRelease = undefined;
    if (!this.active || !release || performance.now() - release.at >= 450) return;
    const id = (e as PointerEvent).pointerId;
    const samePress = id > 0 ? id === release.id :
      Math.abs(e.clientX - release.x) <= 2 && Math.abs(e.clientY - release.y) <= 2;
    if (samePress) {
      this.answer(release.actor);
    }
  };

  private answer(a: Actor) {
    if (this.bedtime) {
      if (a.state === 'bed' && a.y === 0) this.tuck(a);
      return;
    }
    if (a.state === 'gone' || a.state === 'home') return;
    this.jump(a);
    this.events.tap?.(a);
  }

  tapIndex(i: number) {
    const a = this.actors[i];
    if (!a) return;
    if (this.bedtime) {
      if (a.state === 'bed') this.tuck(a);
    } else {
      this.jump(a);
      this.events.tap?.(a);
    }
  }

  // ---------------------------------------------------------------- layout
  fit(w: number, h: number, inset: Inset) {
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    const ew = Math.max(1, w - inset.right);
    const eh = Math.max(1, h - inset.bottom);
    const aspect = ew / eh;
    const vfov = 40;
    const t = Math.tan(THREE.MathUtils.degToRad(vfov / 2));
    const halfW = aspect < 1 ? 4.1 : 5.6;
    const distW = halfW / (t * aspect);
    const distH = 9.2 / (2 * t);
    const dist = Math.max(distW, distH) * (this.zone === 'camp' ? 1.22 : 1);
    this.halfW = Math.min(4.2, halfW - 0.6);
    const dir = new THREE.Vector3(0, 0.52, 1).normalize();
    const target = new THREE.Vector3(0, this.zone === 'camp' ? 1.45 : 1.2, this.zone === 'camp' ? -1.25 : -.8);
    this.cam.position.copy(target).addScaledVector(dir, dist);
    this.cam.fov = vfov;
    this.cam.aspect = aspect;
    this.cam.far = dist + 60;
    this.cam.lookAt(target);
    this.cam.setViewOffset(ew, eh, 0, 0, w, h);
    this.cam.updateProjectionMatrix();
    // Object buttons are projected during layout, before the first render updates the camera.
    this.cam.updateMatrixWorld();
  }

  setActive(on: boolean) {
    if (!on && this.active) this.renderer.render(this.scene, this.cam);
    if (!on) this.clearPresses();
    this.active = on;
    this.visibility();
  }

  // ---------------------------------------------------------------- loop
  private visibility = () => {
    if (this.disposed || !this.active || document.hidden) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
      return;
    }
    if (!this.raf) {
      this.last = performance.now();
      this.fpsAt = this.last;
      this.frames = 0;
      this.raf = requestAnimationFrame(this.frame);
    }
  };

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    this.samples.push(now - this.last);
    if (this.samples.length >= 240) {
      const p95 = this.samples.sort((a, b) => a - b)[227];
      this.samples.length = 0;
      if (p95 > 20 && this.dpr > 1) {
        this.dpr = Math.max(1, this.dpr - .25);
        this.renderer.setPixelRatio(this.dpr);
      }
    }
    if (this.active && !this.bedtime) this.stage?.update(now);
    const dt = Math.max(0, Math.min(0.05, (now - (this.last || now)) / 1000));
    this.last = now;
    this.update(dt, now / 1000);
    this.renderer.render(this.scene, this.cam);
    this.frames++;
    if (now - this.fpsAt > 1000) {
      this.fps = Math.round((this.frames * 1000) / (now - this.fpsAt));
      this.frames = 0;
      this.fpsAt = now;
    }
  };

  private update(dt: number, t: number) {
    this.shutter.position.y = THREE.MathUtils.damp(this.shutter.position.y, this.shutterGoal, 5, dt);
    for (const slat of this.shutter.children) slat.visible = this.shutter.position.y + slat.position.y < 1.85;
    this.quilt.scale.y = THREE.MathUtils.damp(this.quilt.scale.y, .28, 5, dt);
    const slow = this.reduced ? 0.6 : 1;
    const night = this.phase === 'night';
    for (let i = 0; i < this.actors.length; i++) {
      const c = this.actors[i];
      if (c.grow < 1) {
        c.grow = Math.min(1, c.grow + dt * 2);
        const e = c.grow;
        c.size.scale.setScalar(c.scale * Math.max(0.001, e) * (1 + 0.3 * Math.sin(e * Math.PI)));
      }
      if (c.fly) {
        c.a += dt * 0.25 * slow;
        const rx = Math.min(5.6, this.halfW * 0.92 + 0.4);
        const hide = this.bedtime ? 1 : 0;
        const orbit = airshipOrbit(c.a, rx);
        c.root.position.set(orbit.x, 5.6 + hide * 6 + 0.25 * Math.sin(t * 1.7), orbit.z);
        c.root.rotation.y = orbit.rotY;
        if (c.loop > 0) {
          c.loop = Math.max(0, c.loop - dt * 1.1);
          c.root.rotation.z = (1 - c.loop) * Math.PI * 2;
        } else c.root.rotation.z = 0.1 * Math.sin(t * 1.3);
        if (c.prop) c.prop.rotation.x += dt * 16;
        continue;
      }
      // squash & stretch: 1-DOF spring, volume-preserving
      const acc = -150 * (c.sqx - 1) - 11 * c.sqv;
      c.sqv += acc * dt;
      c.sqx += c.sqv * dt;
      const q = Math.max(0.6, Math.min(1.45, c.sqx));
      const iq = 1 / Math.sqrt(q);
      c.sq.scale.set(iq, q, iq);
      if (c.y > 0) {
        c.vy -= 19 * dt;
        c.y += c.vy * dt;
        if (!this.reduced) c.spin += dt * 9.6;
        if (c.y <= 0) {
          c.y = 0;
          c.vy = 0;
          c.spin = 0;
          c.sqv = -5.5;
        }
      }
      let walking = false;
      const target = c.state === 'walk' || c.state === 'home' || c.state === 'bed';
      if (c.y === 0 && c.grow >= 1) {
        if (target) {
          const dx = c.tx - c.x;
          const dz = c.tz - c.z;
          const d = Math.hypot(dx, dz);
          if (d < 0.15) {
            if (c.state === 'home') {
              this.leave(c);
              i--;
              continue;
            }
            if (c.state === 'walk') {
              c.state = 'idle';
              c.idle = 1.2 + Math.random() * 2.8;
              c.th = (Math.random() - 0.5) * 0.6; // turn back toward the child
              if (Math.random() < 0.5) c.wave = 1.6;
            } else c.th = 0; // bed: face the child
          } else {
            walking = true;
            const sp = c.speed * slow * (c.state === 'home' ? 1.3 : 1);
            c.x += (dx / d) * sp * dt;
            c.z += (dz / d) * sp * dt;
            c.th = Math.atan2(dx, dz);
            c.ph += dt * sp * 6.5;
          }
        } else if (c.state === 'idle' && !this.bedtime && !night) {
          c.idle -= dt;
          if (c.idle <= 0) {
            c.tx = (Math.random() * 2 - 1) * this.halfW;
            c.tz = -1.4 + Math.random() * 4.4;
            c.state = 'walk';
          }
        }
      }
      const dh = Math.atan2(Math.sin(c.th - c.h), Math.cos(c.th - c.h));
      c.h += dh * Math.min(1, dt * 7);
      const sw = walking ? Math.sin(c.ph) : 0;
      const k = Math.min(1, dt * 12);
      const up = c.y > 0;
      const asleep = c.state === 'asleep';
      const az = up ? 2.7 : 0.28;
      let zR = az;
      c.legL.rotation.x += (sw * 0.75 - c.legL.rotation.x) * k;
      c.legR.rotation.x += (-sw * 0.75 - c.legR.rotation.x) * k;
      c.armL.rotation.x += ((up ? 0 : -sw * 0.5) - c.armL.rotation.x) * k;
      c.armR.rotation.x += ((up ? 0 : sw * 0.5) - c.armR.rotation.x) * k;
      if (!up && c.wave > 0) {
        c.wave -= dt;
        zR = 2.5 + 0.35 * Math.sin(t * 13);
      }
      c.armL.rotation.z += (-az - c.armL.rotation.z) * k;
      c.armR.rotation.z += (zR - c.armR.rotation.z) * k;
      // signature idle moves
      if (!walking && !up && c.state === 'idle') this.quirk(c, t + i);
      if (c.tail) c.tail.rotation.y = Math.sin(t * (c.quirk === 'tailwag' ? 9 : 3) + i) * (c.quirk === 'tailwag' ? 0.6 : 0.2);
      const drowsy = asleep || (night && !this.bedtime) ? 1 : c.state === 'bed' ? 0.25 : 0;
      c.head.rotation.z = asleep ? 0.35 : 0.06 * Math.sin(t * 1.6 + i);
      c.head.rotation.x += (drowsy * 0.35 + 0.04 * drowsy * Math.sin(t * 1.2 + i) - c.head.rotation.x) * Math.min(1, dt * 3);
      // blink (or sleep)
      c.blink -= dt;
      if (asleep) this.setEyes(c, 0.12);
      else if (c.blink < 0.12) {
        this.setEyes(c, 0.15);
        if (c.blink < 0) c.blink = 2 + Math.random() * 3.5;
      } else this.setEyes(c, 1);
      if (asleep) {
        c.sq.scale.set(1.08, 0.82 + 0.03 * Math.sin(t * 1.8 + i), 1.08); // slow breathing
        if (c.blanket && c.blanket.scale.y < 0.75 * c.scale) c.blanket.scale.y = Math.min(0.75 * c.scale, c.blanket.scale.y + dt * 2.5);
        if (c.zzz) {
          c.zzz.position.y = 2.6 * c.scale + 0.25 * Math.sin(t * 1.5 + i);
          (c.zzz.material as THREE.SpriteMaterial).opacity = 0.65 + 0.35 * Math.sin(t * 1.5 + i);
        }
      }
      const bob = walking ? Math.abs(Math.sin(c.ph)) * (c.board ? 0.28 : 0.08) : 0.015 * Math.sin(t * 2.2 + i);
      c.root.position.set(c.x, c.y + bob, c.z);
      c.root.rotation.y = (c.board ? 0 : c.h) + c.spin;
      c.root.rotation.z = 0;
      c.shadow.position.y = 0.03 - (c.y + bob);
      const ss = 0.8 * c.scale * c.grow * (1 - 0.35 * Math.min(1, c.y / 2));
      c.shadow.scale.set(Math.max(0.001, ss), Math.max(0.001, ss), 1);
    }
    // gentle separation: friends step aside when too close
    const g = this.ground();
    for (let i = 0; i < g.length; i++) {
      const c = g[i];
      // sleepers stay put; friends walking home slip through so nobody gets stuck at the door
      if (c === this.playground?.actor || c.state === 'asleep' || c.state === 'bed' || c.state === 'home') continue;
      for (let j = i + 1; j < g.length; j++) {
        const o = g[j];
        if (o === this.playground?.actor || o.state === 'asleep' || o.state === 'bed' || o.state === 'home') continue;
        const ex = o.x - c.x;
        const ez = o.z - c.z;
        const ed = Math.hypot(ex, ez);
        const mn = 0.95 * (c.scale + o.scale);
        if (ed < mn && ed > 0.001) {
          const pu = (mn - ed) / 2 / ed;
          c.x -= ex * pu;
          c.z -= ez * pu;
          o.x += ex * pu;
          o.z += ez * pu;
        }
      }
    }
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.vy -= 24 * dt;
      d.y += d.vy * dt;
      if (d.y <= 0.55) {
        d.y = 0.55;
        if (d.b < 2) {
          d.vy = -d.vy * 0.45;
          d.b++;
        } else {
          d.vy = 0;
          d.rest += dt;
        }
      } else d.g.rotation.z += dt * 4;
      d.g.position.y = d.y;
      if (d.rest > 0.35) {
        this.drops.splice(i, 1);
        this.land(d);
      }
    }
    for (const g2 of [...this.decos.values(), ...this.plazaDecorations.values()]) {
      if (!g2.visible) continue;
      const base = g2.userData.base as number;
      if (typeof g2.userData.pop === 'number') {
        g2.userData.pop = Math.min(1, g2.userData.pop + dt * 1.8);
        const e = g2.userData.pop;
        g2.scale.setScalar(base * Math.max(0.001, e) * (1 + 0.35 * Math.sin(e * Math.PI)));
        if (e >= 1) delete g2.userData.pop;
      }
      g2.rotation.y = 0.15 * Math.sin(t * 0.7 + base * 9);
      const age = t - Number(g2.userData.played ?? -Infinity);
      const playing = age < 1.5 && age >= 0;
      g2.rotation.z = playing && this.playground?.toy !== g2 && !this.reduced ? Math.sin(age * 9) * (1 - age / 1.5) * .31 : 0;
    }
    this.updatePlayground(dt, t);
    for (const m of this.puffs) {
      const p = (m.userData.p = (m.userData.p + dt * 0.22) % 1);
      const s = (0.14 + 0.3 * p) * (1 - p * p * p);
      m.position.y = 4.1 + p * 1.8;
      m.position.x = 1.3 + p * 0.5;
      m.scale.setScalar(Math.max(0.001, s));
    }
    for (const [n, c] of this.clouds.entries()) {
      c.position.x += dt * (0.12 + n * 0.04);
      if (c.position.x > 13) c.position.x = -13;
    }
    for (const s of this.stars) s.scale.setScalar(0.8 + 0.25 * Math.sin(t * 1.4 + s.userData.tw));
    // 入れかわり パレード: when more friends live here than may be out, swap one now and then
    if (!this.bedtime && !night) {
      this.parade -= dt;
      if (this.parade <= 0) {
        this.parade = 16 + Math.random() * 8;
        const out = this.visibleCast();
        const waiting = this.roster.filter((id) => !out.some((a) => a.id === id));
        if (waiting.length && out.length >= this.crowd) {
          const leaving = out.filter((a) => (a.state === 'idle' || a.state === 'walk') && !a.fresh);
          if (leaving.length) {
            this.goHome(leaving[Math.floor(Math.random() * leaving.length)]);
            setTimeout(() => {
              if (!this.bedtime) this.fillCrowd(true);
            }, 2600);
          }
        }
      }
    }
  }

  private quirk(c: Actor, t: number) {
    switch (c.quirk) {
      case 'tray': c.armR.rotation.x = -0.9; break;
      case 'trunk': c.head.rotation.x = -0.15 + 0.1 * Math.sin(t * 2); break;
      case 'flap': c.armL.rotation.z = -0.6 - 0.5 * Math.abs(Math.sin(t * 9)); c.armR.rotation.z = 0.6 + 0.5 * Math.abs(Math.sin(t * 9)); break;
      case 'waddle': c.sq.rotation.z = 0.12 * Math.sin(t * 5); break;
      case 'sniff': c.head.rotation.x = 0.08 * Math.sin(t * 12); break;
      case 'chest': c.sq.rotation.x = -0.08; break;
      case 'stomp': c.head.rotation.y = 0.15 * Math.sin(t * 1.3); break;
      default: c.sq.rotation.set(0, 0, 0);
    }
  }

  // ---------------------------------------------------------------- diagnostics (tests)
  debug() {
    const gl = this.renderer.getContext();
    let gpu = '';
    try {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      gpu = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    } catch {
      /* ignore */
    }
    const info = this.renderer.info.render;
    return {
      zone: this.zone, geometries: this.renderer.info.memory.geometries, textures: this.renderer.info.memory.textures,
      webgl2: typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext,
      gpu,
      calls: info.calls,
      triangles: info.triangles,
      fps: this.fps,
      phase: this.phase,
      bedtime: this.bedtime,
      shutterClosed: this.shutter.position.y < .24,
      names: this.actors.filter((a) => a.state !== 'gone').map((a) => a.name),
      ids: this.actors.filter((a) => a.state !== 'gone').map((a) => a.id),
      photos: this.photos.size,
      decos: [...this.decos.keys()],
      sleeping: this.actors.filter((a) => a.state === 'asleep').length,
      beds: this.actors.flatMap((a, i) => (a.state === 'bed' ? [i] : [])),
      grounded: this.actors.flatMap((a, i) => (!a.fly && a.state !== 'gone' && a.grow >= 1 ? [i] : [])),
      waitingForBed: this.awake,
      dropping: this.drops.length,
      playground: this.playground && this.playground.age > 0
        ? this.playground.feature ?? this.playground.kind : null,
      states: this.actors.map((a) => `${a.name}:${a.state}:${a.x.toFixed(1)},${a.z.toFixed(1)},${a.y.toFixed(1)}`),
    };
  }

  /** Screen position (CSS px) above an actor's head, for tests and overlays. */
  screenOf(i: number): [number, number, string] | undefined {
    const a = this.actors[i];
    if (!a) return undefined;
    return [...this.project(new THREE.Vector3(a.root.position.x, a.root.position.y + a.hitY, a.root.position.z)), a.name];
  }

  private project(point: THREE.Vector3): [number, number] {
    const v = point.project(this.cam);
    const r = this.canvas.getBoundingClientRect();
    return [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height];
  }

  get count() {
    return this.actors.filter((a) => a.state !== 'gone').length;
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.delays.forEach(clearTimeout);
    this.delays.clear();
    document.removeEventListener('visibilitychange', this.visibility);
    this.stage?.dispose();
    for (const actor of this.bench.values()) this.scene.add(actor.root);
    this.kit.disposeTree(this.scene);
    this.zzzTex.dispose();
    this.textures.forEach(texture => texture.dispose());
    cancelAnimationFrame(this.raf);
    this.canvas.removeEventListener('pointerdown', this.onDown);
    this.canvas.removeEventListener('click', this.onClick);
    window.removeEventListener('pointerup', this.onRelease);
    window.removeEventListener('pointercancel', this.onCancel);
    this.canvas.removeEventListener('lostpointercapture', this.onCancel);
    window.removeEventListener('blur', this.clearPresses);
    window.removeEventListener('pagehide', this.clearPresses);
    document.removeEventListener('visibilitychange', this.clearPresses);
    this.renderer.dispose();
  }
}

export const ALL_CHIBI = chibiIds;
