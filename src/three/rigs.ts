// Character rigs. ChibiRig (two heads tall) and the mecha rig share the same
// five pivots (head, two arms, two legs) so every motion works for everyone.
import * as THREE from 'three';
import { AIRSHIP, CHIBI, ROBOT, type CastId, type ChibiId } from '../characters';
import type { DecoId } from '../logic/gacha';
import { bake, group, type Kit } from './kit';

export type Rig = {
  id: CastId | 'photo';
  name: string;
  root: THREE.Group;
  sq: THREE.Group; // squash & stretch pivot
  size: THREE.Group;
  shadow: THREE.Mesh;
  head: THREE.Group;
  eyes: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  tail?: THREE.Group;
  prop?: THREE.Group;
  blanket?: THREE.Mesh;
  scale: number;
  speed: number;
  hitR: number;
  hitY: number;
  fly?: boolean;
  board?: boolean;
  photoUrl?: string;
  quirk?: string;
};

function baseRig(kit: Kit, id: Rig['id'], name: string, scale: number): Rig {
  const root = new THREE.Group();
  const sq = group(root);
  const size = group(sq);
  size.scale.setScalar(scale);
  const shadow = kit.part(root, 'd', kit.basic(0x3b2a14, 0.2), [0.8 * scale, 0.8 * scale, 1], [0, 0.03, 0], [-Math.PI / 2, 0, 0]);
  shadow.userData.keep = true;
  const head = new THREE.Group();
  const eyes = new THREE.Group();
  return {
    id, name, root, sq, size, shadow, head, eyes,
    armL: new THREE.Group(), armR: new THREE.Group(), legL: new THREE.Group(), legR: new THREE.Group(),
    scale, speed: 1.05, hitR: 1.3 * scale, hitY: 1.3 * scale,
  };
}

function finish(r: Rig, kit: Kit) {
  for (const g of [r.size, r.head, r.armL, r.armR, r.legL, r.legR, r.tail]) {
    if (!g) continue;
    kit.bakeToon(g);
    bake(g);
  }
  if (r.eyes.children.length) {
    const center = r.eyes.children.reduce((sum, mesh) => sum + mesh.position.y, 0) / r.eyes.children.length;
    for (const mesh of r.eyes.children) mesh.position.y -= center;
    r.eyes.position.y = center;
    bake(r.eyes);
  }
  return r;
}

export function chibi(kit: Kit, key: ChibiId): Rig {
  const sp = CHIBI[key];
  const r = baseRig(kit, key, sp.name, sp.size ?? 1);
  r.quirk = sp.quirk;
  const g = r.size;
  const mc = kit.toon(sp.body);
  const mb = kit.toon(sp.belly);
  const eye = kit.gloss(0x2a1c14);
  const white = kit.basic(0xffffff);
  const cheek = kit.basic(0xff9aa2, 0.75);
  if (key === 'mouse') r.speed = 1.5;
  if (key === 'penguin') r.speed = 0.8;
  for (const sd of [-1, 1]) {
    const leg = group(g, [sd * 0.27, 0.44, 0]);
    kit.part(leg, 'c', mc, [0.17, 0.11, 0.19], [0, -0.16, 0.02]);
    kit.part(leg, 's', mb, [0.2, 0.11, 0.27], [0, -0.36, 0.09]);
    const arm = group(g, [sd * 0.58, 1.24, 0]);
    if (sp.wing) kit.part(arm, 's', mc, [0.1, 0.32, 0.22], [0, -0.26, 0]);
    else {
      kit.part(arm, 'c', mc, [0.125, 0.13, 0.125], [0, -0.24, 0]);
      kit.part(arm, 's', mb, [0.15, 0.15, 0.15], [0, -0.5, 0]);
    }
    if (sd < 0) { r.legL = leg; r.armL = arm; } else { r.legR = leg; r.armR = arm; }
  }
  if (sp.hat) {
    // こむぎ carries a tray of buns
    const tray = kit.part(r.armR, 'y', kit.gloss(0xd99547), [0.34, 0.05, 0.34], [0.05, -0.62, 0.22]);
    tray.userData.keep = true;
    kit.part(r.armR, 's', kit.gloss(0xe9a857), [0.16, 0.11, 0.16], [0.05, -0.55, 0.22]);
  }
  kit.part(g, 's', mc, [0.62, 0.62, 0.56], [0, 0.96, 0]);
  kit.part(g, 's', mb, [0.44, 0.46, 0.3], [0, 0.9, 0.32]);
  if (sp.scarf) kit.part(g, 't', kit.toon(sp.scarf), [0.4, 0.4, 0.36], [0, 1.46, 0], [Math.PI / 2, 0, 0]);
  if (sp.tail) {
    const tail = group(g, [0, 0.8, -0.5]);
    r.tail = tail;
    if (sp.tail === 2) {
      kit.part(tail, 'c', mc, [0.19, 0.2, 0.19], [0, 0.06, -0.22], [-0.9, 0, 0]);
      kit.part(tail, 's', kit.toon(0xffffff), [0.17, 0.17, 0.17], [0, 0.32, -0.54]);
    } else kit.part(tail, 's', sp.mane ? kit.toon(sp.mane) : mc, [0.14, 0.14, 0.14], [0, -0.1, -0.08]);
  }
  const h = group(g, [0, 1.98, 0]);
  r.head = h;
  h.add(r.eyes);
  if (sp.mane) kit.part(h, 't', kit.toon(sp.mane), [0.84, 0.8, 1], [0, 0, -0.08]);
  kit.part(h, 's', mc, [0.82, 0.74, 0.76], [0, 0, 0]);
  if (sp.face) kit.part(h, 's', kit.toon(sp.face), [0.62, 0.54, 0.4], [0, -0.06, 0.42]);
  const fz = sp.face ? 0.76 : 0.7;
  if (sp.topEyes) {
    for (const sd of [-1, 1]) {
      kit.part(h, 's', mc, [0.27, 0.27, 0.27], [sd * 0.34, 0.6, 0.22]);
      kit.part(h, 's', white, [0.18, 0.18, 0.14], [sd * 0.34, 0.64, 0.38]);
      kit.part(r.eyes, 's', eye, [0.085, 0.09, 0.06], [sd * 0.34, 0.65, 0.5]);
      kit.part(h, 's', cheek, [0.13, 0.085, 0.04], [sd * 0.5, -0.12, 0.57], [0, sd * 0.55, 0]);
    }
    kit.part(h, 'sm', eye, [1.9, 1.5, 1], [0, -0.08, 0.75]);
  } else {
    for (const sd of [-1, 1]) {
      kit.part(r.eyes, 's', eye, [0.085, 0.095, 0.06], [sd * 0.27, 0.06, fz]);
      kit.part(r.eyes, 's', white, [0.03, 0.03, 0.02], [sd * 0.27 + 0.03, 0.1, fz + 0.05]);
      kit.part(h, 's', cheek, [0.13, 0.085, 0.04], [sd * 0.48, -0.14, fz - 0.11], [0, sd * 0.55, 0]);
    }
  }
  if (sp.muzzle) {
    kit.part(h, 's', mb, [0.3, 0.22, 0.22], [0, -0.14, 0.62]);
    kit.part(h, 's', eye, [0.09, 0.065, 0.06], [0, -0.05, 0.82]);
    kit.part(h, 'sm', eye, [1, 1, 1], [0, -0.2, 0.82]);
  } else if (sp.snout) {
    kit.part(h, 'y', kit.toon(0xff9fb0), [0.2, 0.14, 0.16], [0, -0.1, 0.74], [Math.PI / 2, 0, 0]);
    for (const sd of [-1, 1]) kit.part(h, 's', eye, [0.035, 0.05, 0.02], [sd * 0.07, -0.1, 0.815]);
  } else if (sp.beak) kit.part(h, 'k', kit.gloss(0xff9a2e), [0.14, 0.24, 0.1], [0, -0.1, fz + 0.1], [Math.PI / 2, 0, 0]);
  else if (sp.trunk) {
    kit.part(h, 'c', mc, [0.15, 0.2, 0.15], [0, -0.3, 0.74], [0.55, 0, 0]);
    kit.part(h, 's', mc, [0.15, 0.15, 0.15], [0, -0.6, 0.93]);
  } else if (!sp.topEyes) kit.part(h, 'sm', eye, [1, 1, 1], [0, -0.2, 0.74]);
  if (sp.ear !== 'none' && sp.ear !== 'tuft') {
    for (const sd of [-1, 1]) {
      if (sp.ear === 'round') {
        kit.part(h, 's', mc, [0.24, 0.24, 0.14], [sd * 0.6, 0.56, 0]);
        kit.part(h, 's', mb, [0.13, 0.13, 0.08], [sd * 0.6, 0.56, 0.09]);
      } else if (sp.ear === 'long') {
        kit.part(h, 'c', mc, [0.13, 0.3, 0.09], [sd * 0.3, 1.12, 0], [0, 0, -sd * 0.14]);
        kit.part(h, 'c', kit.toon(0xffc2cb), [0.065, 0.22, 0.05], [sd * 0.3, 1.12, 0.06], [0, 0, -sd * 0.14]);
      } else if (sp.ear === 'flap') kit.part(h, 's', mc, [0.16, 0.54, 0.48], [sd * 0.9, 0.02, -0.06]);
      else if (sp.ear === 'point') {
        kit.part(h, 'k', mc, [0.24, 0.38, 0.16], [sd * 0.46, 0.76, 0], [0, 0, -sd * 0.3]);
        kit.part(h, 'k', mb, [0.12, 0.22, 0.08], [sd * 0.46, 0.72, 0.08], [0, 0, -sd * 0.3]);
      } else {
        kit.part(h, 's', mc, [0.4, 0.4, 0.12], [sd * 0.68, 0.6, -0.06]);
        kit.part(h, 's', kit.toon(0xffc2cb), [0.26, 0.26, 0.08], [sd * 0.68, 0.6, 0.02]);
      }
    }
  }
  if (sp.ear === 'tuft') {
    kit.part(h, 'k', kit.gloss(0xffc21a), [0.09, 0.26, 0.09], [0, 0.84, 0]);
    kit.part(h, 'k', kit.gloss(0xffc21a), [0.07, 0.2, 0.07], [0.13, 0.78, 0], [0, 0, -0.5]);
  }
  if (sp.hat) {
    const w = kit.toon(0xffffff);
    kit.part(h, 'y', w, [0.44, 0.24, 0.44], [0, 0.76, 0]);
    kit.part(h, 's', w, [0.36, 0.32, 0.36], [-0.24, 1.04, 0]);
    kit.part(h, 's', w, [0.36, 0.32, 0.36], [0.24, 1.04, 0]);
    kit.part(h, 's', w, [0.4, 0.36, 0.4], [0, 1.14, 0.04]);
  }
  addBlanket(kit, r, 0x9fc8ff);
  return finish(r, kit);
}

/** Mecha rig: same pivots, box body. Oven robot ごとごと. */
export function robot(kit: Kit): Rig {
  const r = baseRig(kit, 'robot', ROBOT.name, 0.92);
  r.speed = 0.6;
  r.quirk = 'stomp';
  const g = r.size;
  const steel = kit.gloss(0x6b7a99);
  const red = kit.gloss(0xe5604d);
  for (const sd of [-1, 1]) {
    const leg = group(g, [sd * 0.44, 0.74, 0]);
    kit.part(leg, 'y', steel, [0.2, 0.7, 0.2], [0, -0.3, 0]);
    kit.part(leg, 'rb', kit.gloss(0x44557a), [0.5, 0.22, 0.66], [0, -0.64, 0.08]);
    const arm = group(g, [sd * 1.0, 1.9, 0]);
    kit.part(arm, 'c', steel, [0.13, 0.2, 0.13], [0, -0.34, 0]);
    kit.part(arm, 's', kit.gloss(0xfff1d6), [0.25, 0.25, 0.25], [0, -0.76, 0]);
    if (sd < 0) { r.legL = leg; r.armL = arm; } else { r.legR = leg; r.armR = arm; }
  }
  const h = group(g, [0, 1.55, 0]);
  r.head = h;
  h.add(r.eyes);
  kit.part(h, 'rb', red, [1.75, 1.55, 1.3], [0, 0, 0]);
  const win = kit.part(h, 'rb', kit.gloss(0x3a2a1e, 0xff8a1e), [1.15, 0.66, 0.1], [0, -0.2, 0.64]);
  win.userData.keep = true;
  kit.part(h, 'c', kit.basic(0xffffff), [0.05, 0.34, 0.05], [0, 0.26, 0.74], [0, 0, Math.PI / 2]);
  for (const sd of [-1, 1]) {
    kit.part(h, 's', kit.basic(0xffffff), [0.17, 0.17, 0.1], [sd * 0.42, 0.52, 0.64]);
    kit.part(r.eyes, 's', kit.gloss(0x2a1c14), [0.08, 0.09, 0.06], [sd * 0.42, 0.52, 0.72]);
    kit.part(h, 's', kit.gloss(0xffd66b), [0.1, 0.1, 0.08], [sd * 0.72, -0.5, 0.66]);
  }
  kit.part(h, 'y', steel, [0.17, 0.44, 0.17], [0.5, 0.98, -0.2]);
  kit.part(h, 's', kit.gloss(0xe9a857), [0.3, 0.2, 0.3], [-0.4, 0.9, 0.1]);
  r.hitR = 1.45;
  r.hitY = 1.5;
  addBlanket(kit, r, 0xffd0a8, 1.3);
  return finish(r, kit);
}

/** Flying rig: crescent airship くるりごう. */
export function airship(kit: Kit): Rig {
  const r = baseRig(kit, 'airship', AIRSHIP.name, 1);
  r.fly = true;
  r.root.remove(r.shadow);
  const g = r.size;
  kit.part(g, 'cr', kit.gloss(0xffd66b), [1, 1, 1.5], [0, 0.5, 0]);
  const cab = group(g, [0, 0.02, 0]);
  kit.part(cab, 'c', kit.gloss(0x8fd6c4), [0.42, 0.3, 0.5], [0, 0, 0], [0, 0, Math.PI / 2]);
  for (const sd of [-1, 0, 1]) kit.part(cab, 's', kit.gloss(0xd9f1ff), [0.14, 0.14, 0.05], [sd * 0.36, 0.06, 0.49]);
  kit.part(cab, 'y', kit.gloss(0xff8fa0), [0.5, 0.08, 0.56], [0, 0.42, 0]);
  // a little bun passenger waving from the window
  kit.part(cab, 's', kit.gloss(0xe9a857), [0.16, 0.12, 0.16], [0, 0.3, 0.2]);
  r.prop = group(g, [-1.42, 0.72, 0]);
  kit.part(r.prop, 'b', kit.basic(0xffffff), [0.06, 0.9, 0.12], [0, 0, 0]);
  kit.part(r.prop, 'b', kit.basic(0xffffff), [0.06, 0.12, 0.9], [0, 0, 0]);
  kit.part(g, 's', kit.gloss(0xfff3a8, 0xffd23c), [0.16, 0.16, 0.16], [1.3, 0.86, 0]);
  r.hitR = 1.7;
  r.hitY = 0.4;
  bake(cab);
  return finish(r, kit);
}

/** Family photo stand: hops along with the friends, always facing you. */
export function photoStand(kit: Kit, texture: THREE.Texture, url: string): Rig {
  const r = baseRig(kit, 'photo', 'なかま', 1);
  r.board = true;
  r.photoUrl = url;
  r.speed = 1.1;
  const g = r.size;
  kit.part(g, 'y', kit.gloss(0xffb85c), [0.55, 0.14, 0.4], [0, 0.07, 0]);
  kit.part(g, 'y', kit.gloss(0xffb85c), [0.06, 0.6, 0.06], [0, 0.4, -0.05]);
  const h = group(g, [0, 1.35, 0]);
  r.head = h;
  h.add(r.eyes);
  kit.part(h, 'y', kit.gloss(0xffb85c), [1.1, 0.1, 1.1], [0, 0, -0.06], [Math.PI / 2, 0, 0]);
  kit.part(h, 'y', kit.basic(0xffffff), [1.0, 0.1, 1.0], [0, 0, -0.02], [Math.PI / 2, 0, 0]);
  const photo = kit.part(h, 'd', new THREE.MeshBasicMaterial({ map: texture }), [0.92, 0.92, 1], [0, 0, 0.04]);
  photo.userData.keep = true;
  for (const sd of [-1, 1]) {
    // little bun ears so the stand reads as a friend
    kit.part(h, 's', kit.gloss(0xe9a857), [0.2, 0.17, 0.12], [sd * 0.78, 0.74, -0.04]);
  }
  r.hitR = 1.25;
  r.hitY = 1.3;
  addBlanket(kit, r, 0xffe08a, 1.1);
  return finish(r, kit);
}

function addBlanket(kit: Kit, r: Rig, color: number, w = 1) {
  const b = kit.part(r.root, 'h', kit.toon(color), [0.95 * w * r.scale, 0.75 * r.scale, 0.85 * r.scale], [0, 0.02, 0.15]);
  b.visible = false;
  b.userData.keep = true;
  r.blanket = b;
}

/** Big bread decorations won from capsules. */
export function decoration(kit: Kit, id: DecoId): THREE.Group {
  const g = new THREE.Group();
  const crust = kit.gloss(0xd99547);
  const light = kit.gloss(0xf0bd76);
  switch (id) {
    case 'croissant':
      for (let i = 0; i < 5; i++) {
        const a = -0.9 + i * 0.45;
        kit.part(g, 's', i % 2 ? light : crust, [0.42 - Math.abs(i - 2) * 0.08, 0.32 - Math.abs(i - 2) * 0.05, 0.36], [Math.sin(a) * 0.9, 0.35, -Math.cos(a) * 0.5 + 0.5]);
      }
      break;
    case 'donut':
      kit.part(g, 't', crust, [0.55, 0.55, 0.7], [0, 0.6, 0]);
      kit.part(g, 't', kit.gloss(0xff9ac0), [0.56, 0.56, 0.45], [0, 0.66, 0.06]);
      for (let i = 0; i < 6; i++) kit.part(g, 'c', kit.gloss([0xffffff, 0x8fd6c4, 0xfff3a8][i % 3]), [0.03, 0.05, 0.03], [Math.cos(i) * 0.55, 0.66 + Math.sin(i) * 0.55, 0.25], [0, 0, i]);
      break;
    case 'melonpan':
      kit.part(g, 'h', kit.gloss(0xf3d36b), [0.7, 0.45, 0.7], [0, 0.05, 0]);
      for (let i = -1; i <= 1; i++) {
        kit.part(g, 'b', kit.gloss(0xe0b84a), [1.2, 0.03, 0.04], [0, 0.36 - Math.abs(i) * 0.06, i * 0.3], [0, Math.PI / 4, 0]);
        kit.part(g, 'b', kit.gloss(0xe0b84a), [1.2, 0.03, 0.04], [0, 0.36 - Math.abs(i) * 0.06, i * 0.3], [0, -Math.PI / 4, 0]);
      }
      break;
    case 'baguette':
      kit.part(g, 'c', crust, [0.22, 1.1, 0.22], [0, 0.3, 0], [0, 0, Math.PI / 2.4]);
      for (let i = -1; i <= 1; i++) kit.part(g, 'c', light, [0.06, 0.12, 0.05], [i * 0.4, 0.3 + i * 0.13, 0.2], [0, 0, 0.6]);
      break;
    case 'pretzel':
      kit.part(g, 't', crust, [0.4, 0.4, 0.5], [-0.22, 0.6, 0]);
      kit.part(g, 't', crust, [0.4, 0.4, 0.5], [0.22, 0.6, 0]);
      for (let i = 0; i < 5; i++) kit.part(g, 's', kit.basic(0xffffff), [0.03, 0.03, 0.03], [Math.cos(i * 1.3) * 0.4 - 0.1, 0.6 + Math.sin(i * 1.3) * 0.35, 0.16]);
      break;
    case 'cupcake':
      kit.part(g, 'y', kit.gloss(0x8fd6c4), [0.38, 0.4, 0.38], [0, 0.2, 0]);
      kit.part(g, 's', kit.gloss(0xfff1f5), [0.45, 0.32, 0.45], [0, 0.48, 0]);
      kit.part(g, 's', kit.gloss(0xff5a6a), [0.1, 0.1, 0.1], [0, 0.82, 0]);
      break;
    case 'swing': {
      for (const x of [-.64, .64]) kit.part(g, 'y', crust, [.09, 1.74, .09], [x, .87, 0]);
      kit.part(g, 'b', crust, [1.43, .11, .13], [0, 1.7, 0]);
      const seat = group(g, [0, 1.68, 0]);
      seat.name = 'ride';
      for (const x of [-.28, .28]) kit.part(seat, 'y', light, [.035, 1.16, .035], [x, -.57, 0]);
      kit.part(seat, 'rb', kit.toon(0xffcb71), [.75, .14, .45], [0, -1.17, 0]);
      bake(seat);
      break;
    }
    case 'seesaw': {
      kit.part(g, 'p', crust, [.49, .58, .49], [0, .31, 0]);
      const seat = group(g, [0, .57, 0]);
      seat.name = 'ride';
      kit.part(seat, 'rb', kit.toon(0xdb8f92), [1.65, .14, .34], [0, 0, 0]);
      for (const x of [-.62, .62]) kit.part(seat, 'rb', light, [.34, .11, .38], [x, .09, 0]);
      bake(seat);
      break;
    }
    case 'tunnel':
      kit.part(g, 't', kit.toon(0x7295c3), [.63, .63, 1.46], [0, .65, 0]);
      kit.part(g, 't', kit.toon(0xa8d6dd), [.67, .67, .55], [0, .65, .4]);
      break;
    case 'conveyor':
      kit.part(g, 'rb', kit.toon(0xb49aa2), [1.38, .27, .56], [0, .39, 0]);
      for (const x of [-.49, 0, .49]) kit.part(g, 'y', kit.toon(0xffc673), [.13, .6, .13], [x, .48, 0], [Math.PI / 2, 0, 0]);
      for (const x of [-.5, .5]) kit.part(g, 'rb', crust, [.16, .4, .42], [x, .21, 0]);
      break;
    case 'whale-spray':
      kit.part(g, 's', kit.toon(0x74bdda), [.89, .38, .55], [0, .39, 0]);
      kit.part(g, 's', kit.toon(0xa9dfec), [.31, .18, .48], [-.79, .55, 0], [0, 0, -.52]);
      for (const side of [-1, 0, 1]) kit.part(g, 's', kit.basic(0xbeebff), [.075, .23, .075], [side * .19, 1.03 - Math.abs(side) * .14, 0], [0, 0, -side * .32]);
      break;
    case 'lantern':
    case 'snow-lamp': {
      const snow = id === 'snow-lamp';
      kit.part(g, 'y', crust, [.37,.13,.37], [0,.11,0]);
      kit.part(g, 'rb', kit.basic(snow ? 0xc7e8ff : 0xffdc91), [.6,.68,.6], [0,.49,0]);
      kit.part(g, 'p', kit.toon(snow ? 0xf1f7ff : 0xd17b5b), [.43,.36,.43], [0,.99,0]);
      break;
    }
    case 'blossom':
    case 'maple': {
      kit.part(g, 'y', crust, [.1, 1.06, .1], [0, .53, 0]);
      const leaves = kit.toon(id === 'blossom' ? 0xffb8d4 : 0xef9350);
      for (let i = 0; i < 5; i++) {
        const a = i * Math.PI * .4;
        kit.part(g, 's', leaves, [.34, .26, .34], [Math.cos(a) * .29, 1.13, Math.sin(a) * .29]);
      }
      break;
    }
    case 'star-pan':
    case 'flower-pan':
      for (let i = 0; i < 5; i++) {
        const a = i * Math.PI * .4;
        kit.part(g, id === 'star-pan' ? 'k' : 's', light, [.25, .45, .25],
          [Math.cos(a) * .36, .35, Math.sin(a) * .36], [Math.PI / 2, 0, a - Math.PI / 2]);
      }
      kit.part(g, 's', crust, [.41, .26, .38], [0, .32, 0]);
      break;
    case 'moon-pan':
      for (let i = 0; i < 6; i++) {
        const a = (i - 2.5) * .43;
        kit.part(g, 's', light, [.25, .26, .23], [-Math.cos(a) * .45, .35, Math.sin(a) * .72]);
      }
      break;
    default: {
      const prop = ['fountain', 'windmill', 'slide', 'picnic', 'lighthouse', 'sandcastle'].indexOf(id);
      const topping = ['strawberry', 'chocolate', 'cheese', 'melon', 'honey', 'berry', 'chestnut', 'celebration'].indexOf(id);
      if (prop >= 0) {
        const colors = [0x69cbe6, 0xf08770, 0x80b96e, 0xfb9ca7, 0xe05d50, 0xecca89];
        const trim = kit.toon(colors[prop]);
        const shape = ['y', 'p', 'rb', 'b', 'y', 'rb'] as const;
        kit.part(g, shape[prop], trim, [1.0, [0.3, 1.1, .27, .09, 1.5, .6][prop], .82], [0,.48,0]);
        kit.part(g, 's', light, [.22,.23,.22], [0,.83,0]);
      } else if (id.endsWith('-pan') || topping >= 0) {
        const shape = id === 'triangle-pan' ? 'p' : id === 'square-pan' ? 'rb' : 's';
        kit.part(g, shape, topping >= 0 ? kit.gloss([0xf67482, 0x975a3e, 0xffd56a, 0x8ada8d, 0xffba58, 0x8e75b8, 0xa5714d, 0xf89aca][topping]) : crust,
          [.65,.44,.63], [0,.44,0]);
      } else if (id === 'gold-wheel' || id === 'silver-wheel') {
        kit.part(g, 't', kit.gloss(id === 'gold-wheel' ? 0xeeb75a : 0xbcc9de), [.56,.56,.5], [0,.61,0]);
      } else {
        kit.part(g, 'y', light, [.06,1.12,.06], [0,.56,0]);
        kit.part(g, 'rb', kit.gloss(id === 'truck-flag' ? 0xf38854 : 0x81c5a8), [.65,.4,.08], [.3,.91,0]);
      }
    }
  }
  const shadow = kit.part(g, 'd', kit.basic(0x3b2a14, 0.18), [0.7, 0.7, 1], [0, 0.02, 0], [-Math.PI / 2, 0, 0]);
  shadow.userData.keep = true;
  kit.bakeToon(g);
  bake(g);
  return g;
}

/** A falling capsule (top half coloured, bottom half clear). */
export function capsule(kit: Kit, color: number): THREE.Group {
  const g = new THREE.Group();
  kit.part(g, 'h', kit.gloss(color), [0.55, 0.55, 0.55], [0, 0, 0]);
  kit.part(g, 'h', kit.basic(0xffffff, 0.55), [0.55, 0.55, 0.55], [0, 0, 0], [Math.PI, 0, 0]);
  kit.part(g, 't', kit.gloss(0xffffff), [0.47, 0.47, 0.3], [0, 0, 0], [Math.PI / 2, 0, 0]);
  return g;
}
