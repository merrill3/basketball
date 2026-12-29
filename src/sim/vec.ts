export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export const vec = (x = 0, y = 0, z = 0): Vec3 => ({ x, y, z });

export const clone = (a: Vec3): Vec3 => ({ x: a.x, y: a.y, z: a.z });

export function set(out: Vec3, x: number, y: number, z: number): Vec3 {
  out.x = x;
  out.y = y;
  out.z = z;
  return out;
}

export const copy = (out: Vec3, a: Vec3): Vec3 => set(out, a.x, a.y, a.z);

/** Distance along the ground. */
export const flatDistance = (a: Vec3, b: Vec3): number => Math.hypot(a.x - b.x, a.z - b.z);

export const distance = (a: Vec3, b: Vec3): number =>
  Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

export const clamp = (v: number, lo: number, hi: number): number =>
  v < lo ? lo : v > hi ? hi : v;

export const clamp01 = (v: number): number => clamp(v, 0, 1);

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Eases from 0 to 1 with a soft start and stop. */
export const smooth = (t: number): number => {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
};

/** Goes from 0 to 1 at an even pace, but gets going and stops over this share of the way. */
export function easeBoth(t: number, share: number): number {
  const c = clamp01(t);
  const most = 1 / (1 - share);
  if (c < share) return (most * c * c) / (2 * share);
  if (c > 1 - share) return 1 - (most * (1 - c) ** 2) / (2 * share);
  return most * (c - share / 2);
}

/** Wraps an angle into -PI..PI. */
export function wrapAngle(a: number): number {
  let r = a % (Math.PI * 2);
  if (r > Math.PI) r -= Math.PI * 2;
  if (r < -Math.PI) r += Math.PI * 2;
  return r;
}

export const radians = (degrees: number): number => (degrees * Math.PI) / 180;

/**
 * Yaw for a direction along the ground. Yaw 0 looks toward the hoop end (-z),
 * which matches how Three.js rotates an object around y.
 */
export const yawOf = (dx: number, dz: number): number => Math.atan2(-dx, -dz);

export const forwardX = (yaw: number): number => -Math.sin(yaw);
export const forwardZ = (yaw: number): number => -Math.cos(yaw);
/** The direction to the right of a body facing `yaw`. */
export const rightX = (yaw: number): number => Math.cos(yaw);
export const rightZ = (yaw: number): number => -Math.sin(yaw);
