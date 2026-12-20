/** Single source of truth for which way vehicles face and travel (v2.0.2). */

/** On the 2D ride screens every vehicle travels toward screen +x (left -> right). */
export const RIDE_TRAVEL_X = 1;

/** Screen-space facing of the finished 2D art (+1 = nose/chimney points right). */
export const ART_FACING: Record<'train' | 'truck' | 'airship', 1 | -1> = { train: 1, truck: 1, airship: 1 };

/** Local direction of the airship's nose (propeller side) in its rig, on the x axis. */
export const AIRSHIP_NOSE_X = -1;

/** Orbit of the 3D airship くるりごう: position plus the rotation.y that points its nose along the path. */
export function airshipOrbit(a: number, rx: number) {
  return {
    x: rx * Math.cos(a),
    z: -3 + 2.2 * Math.sin(a),
    rotY: -a + Math.PI / 2,
  };
}

/** Velocity (d/da) of the orbit above, in the x/z plane. */
export function airshipVelocity(a: number, rx: number) {
  return { x: -rx * Math.sin(a), z: 2.2 * Math.cos(a) };
}

/** World-space direction of a rig's local +x axis after rotation.y = r. */
export function localXToWorld(r: number) {
  return { x: Math.cos(r), z: -Math.sin(r) };
}
