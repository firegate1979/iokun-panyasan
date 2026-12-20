import { describe, expect, it } from 'vitest';
import { Mesh, Scene, type BufferGeometry } from 'three';
import { ZoneStage } from './zones';

describe('zone ownership', () => {
  it('removes every previous zone and disposes its owned meshes across 100 returns', () => {
    const scene = new Scene();
    for (let n = 0; n < 100; n++) {
      for (const zone of ['plaza', 'forest', 'harbor', 'camp'] as const) {
        const stage = new ZoneStage(scene, zone);
        expect(scene.children).toHaveLength(1);
        const geometries = new Set<BufferGeometry>();
        scene.traverse(node => { if (node instanceof Mesh) geometries.add(node.geometry); });
        const disposed = new Set<BufferGeometry>();
        for (const geometry of geometries) geometry.addEventListener('dispose', () => disposed.add(geometry));
        for (const feature of stage.features) stage.play(feature.id, 1000);
        stage.update(1350);
        stage.dispose();
        expect(scene.children).toHaveLength(0);
        expect(disposed.size).toBe(geometries.size);
      }
    }
  });
});
