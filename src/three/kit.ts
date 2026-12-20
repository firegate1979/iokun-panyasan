// Shared geometry/material kit for procedural characters. Every mesh uses one
// of a handful of unit primitives; static parts are merged per pivot so a
// character costs only a few draw calls.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type GeoKey = 's' | 'c' | 'y' | 'k' | 'b' | 't' | 'd' | 'p' | 'sm' | 'h' | 'cr' | 'rb';

export class Kit {
  readonly G: Record<GeoKey, THREE.BufferGeometry>;
  private mats = new Map<string, THREE.Material>();
  private gradient: THREE.DataTexture;
  private vertexToon: THREE.MeshToonMaterial;

  constructor() {
    const G = {
      s: new THREE.SphereGeometry(1, 20, 14),
      c: new THREE.CapsuleGeometry(1, 1, 5, 14),
      y: new THREE.CylinderGeometry(1, 1, 1, 22),
      k: new THREE.ConeGeometry(1, 1, 18),
      b: new THREE.BoxGeometry(1, 1, 1),
      t: new THREE.TorusGeometry(1, 0.3, 10, 24),
      d: new THREE.CircleGeometry(1, 28),
      p: new THREE.ConeGeometry(1, 1, 4),
      sm: new THREE.TorusGeometry(0.1, 0.022, 6, 12, Math.PI),
      h: new THREE.SphereGeometry(1, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      cr: new THREE.TorusGeometry(1.2, 0.36, 12, 28, Math.PI * 1.15),
      rb: roundedBox(1, 1, 1, 0.18),
    };
    G.p.rotateY(Math.PI / 4);
    G.sm.rotateZ(Math.PI);
    G.cr.rotateZ(Math.PI * 0.925);
    this.G = G;
    // 4-step toon ramp
    this.gradient = new THREE.DataTexture(new Uint8Array([120, 185, 232, 255]), 4, 1, THREE.RedFormat);
    this.gradient.minFilter = this.gradient.magFilter = THREE.NearestFilter;
    this.gradient.needsUpdate = true;
    this.vertexToon = new THREE.MeshToonMaterial({ gradientMap: this.gradient, vertexColors: true });
  }

  toon(color: number) {
    const k = 't' + color;
    let m = this.mats.get(k);
    if (!m) this.mats.set(k, (m = new THREE.MeshToonMaterial({ color, gradientMap: this.gradient })));
    return m;
  }

  /** Fresh-baked clear-coat gloss for eyes, noses, buns and machines. */
  gloss(color: number, emissive = 0) {
    const k = `g${color}_${emissive}`;
    let m = this.mats.get(k);
    if (!m) {
      m = new THREE.MeshPhysicalMaterial({
        color, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.18,
        emissive, emissiveIntensity: emissive ? 1 : 0,
      });
      this.mats.set(k, m);
    }
    return m;
  }

  basic(color: number, opacity = 1) {
    const k = `b${color}_${opacity}`;
    let m = this.mats.get(k);
    if (!m) {
      m = new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
      this.mats.set(k, m);
    }
    return m;
  }

  disposeTree(root: THREE.Object3D) {
    const geometries = new Set<THREE.BufferGeometry>(Object.values(this.G));
    root.traverse(object => {
      if (object instanceof THREE.Mesh) geometries.add(object.geometry);
    });
    geometries.forEach(geometry => geometry.dispose());
    this.mats.forEach(material => material.dispose());
    this.gradient.dispose();
    this.vertexToon.dispose();
  }

  /** Batch differently colored opaque parts while preserving each animated pivot. */
  bakeToon(pivot: THREE.Object3D) {
    const parts = pivot.children.filter((child): child is THREE.Mesh<THREE.BufferGeometry, THREE.MeshToonMaterial> =>
      child instanceof THREE.Mesh && child.material instanceof THREE.MeshToonMaterial && !child.userData.keep);
    if (parts.length < 2) return;
    const geometries = parts.map(mesh => {
      mesh.updateMatrix();
      const geo = mesh.geometry.clone().applyMatrix4(mesh.matrix);
      const color = new Float32Array(geo.attributes.position.count * 3);
      const { r, g, b } = mesh.material.color;
      for (let i = 0; i < color.length; i += 3) {
        color[i] = r;
        color[i + 1] = g;
        color[i + 2] = b;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(color, 3));
      return geo;
    });
    const merged = mergeGeometries(geometries, false);
    geometries.forEach(geo => geo.dispose());
    if (!merged) return;
    pivot.remove(...parts);
    pivot.add(new THREE.Mesh(merged, this.vertexToon));
  }

  part(parent: THREE.Object3D, g: GeoKey, m: THREE.Material, s: readonly number[], p: readonly number[], r?: readonly number[]) {
    const o = new THREE.Mesh(this.G[g], m);
    o.scale.set(s[0], s[1], s[2]);
    o.position.set(p[0], p[1], p[2]);
    if (r) o.rotation.set(r[0], r[1], r[2]);
    parent.add(o);
    return o;
  }
}

export function group(parent: THREE.Object3D, p?: readonly number[]) {
  const g = new THREE.Group();
  if (p) g.position.set(p[0], p[1], p[2]);
  parent.add(g);
  return g;
}

function roundedBox(w: number, h: number, d: number, r: number) {
  // A softened box: a box geometry whose vertices are pulled toward a rounded shape.
  const g = new THREE.BoxGeometry(w, h, d, 6, 6, 6);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  const inner = new THREE.Vector3(w / 2 - r, h / 2 - r, d / 2 - r);
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const c = new THREE.Vector3(
      Math.max(-inner.x, Math.min(inner.x, v.x)),
      Math.max(-inner.y, Math.min(inner.y, v.y)),
      Math.max(-inner.z, Math.min(inner.z, v.z)),
    );
    const dir = v.clone().sub(c);
    if (dir.lengthSq() > 0) v.copy(c.add(dir.normalize().multiplyScalar(r)));
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

/**
 * Merge the direct Mesh children of `g` that share a material into one mesh
 * each (child groups — pivots, eyes — are left alone).
 */
export function bake(g: THREE.Object3D) {
  const meshes = g.children.filter((c): c is THREE.Mesh => (c as THREE.Mesh).isMesh && !c.userData.keep);
  const byMat = new Map<THREE.Material, THREE.Mesh[]>();
  for (const m of meshes) {
    const mat = m.material as THREE.Material;
    if (!byMat.has(mat)) byMat.set(mat, []);
    byMat.get(mat)!.push(m);
  }
  for (const [mat, list] of byMat) {
    if (list.length < 2) continue;
    const geos = list.map((m) => {
      m.updateMatrix();
      const geo = m.geometry.clone().applyMatrix4(m.matrix);
      // keep attribute sets identical for merging
      for (const name of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(name)) geo.deleteAttribute(name);
      return geo.index ? geo : geo.setIndex([...Array(geo.attributes.position.count).keys()]);
    });
    const merged = mergeGeometries(geos, false);
    geos.forEach((x) => x.dispose());
    if (!merged) continue;
    for (const m of list) g.remove(m);
    const one = new THREE.Mesh(merged, mat);
    one.userData.baked = true;
    g.add(one);
  }
}
