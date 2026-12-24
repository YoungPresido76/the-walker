import { ARENA_HALF, PLAYER_HEIGHT, PLAYER_RADIUS, SHOT_RANGE } from "./constants";
import type { Pose, Vec3 } from "./types";

export interface Box {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
}

/** Cover blocks, mirrored through the centre so neither side has an advantage. */
const HALF_COVER: Box[] = [
  { x: -8, z: -9, w: 6, d: 1.2, h: 2.4 },
  { x: 9, z: -12, w: 2.4, d: 2.4, h: 3.2 },
  { x: -13, z: -2, w: 1.2, d: 6, h: 2.4 },
  { x: -4, z: -3.5, w: 2, d: 2, h: 1.1 },
  { x: 8, z: -3, w: 1.2, d: 5, h: 2.4 },
];

export const BOXES: Box[] = [
  ...HALF_COVER,
  ...HALF_COVER.map((b) => ({ ...b, x: -b.x, z: -b.z })),
  { x: 0, z: 0, w: 3, d: 3, h: 4 },
];

export const SPAWNS: Pose[] = [
  { x: -16, z: 16, yaw: -Math.PI / 4, pitch: 0 },
  { x: 16, z: -16, yaw: (3 * Math.PI) / 4, pitch: 0 },
  { x: -16, z: -16, yaw: (-3 * Math.PI) / 4, pitch: 0 },
  { x: 16, z: 16, yaw: Math.PI / 4, pitch: 0 },
];

function blocked(x: number, z: number): boolean {
  const limit = ARENA_HALF - PLAYER_RADIUS;
  if (Math.abs(x) > limit || Math.abs(z) > limit) return true;
  return BOXES.some(
    (b) => Math.abs(x - b.x) < b.w / 2 + PLAYER_RADIUS && Math.abs(z - b.z) < b.d / 2 + PLAYER_RADIUS,
  );
}

/** Moves one axis at a time so players slide along walls. */
export function moveWithCollision(x: number, z: number, dx: number, dz: number): { x: number; z: number } {
  const nextX = blocked(x + dx, z) ? x : x + dx;
  const nextZ = blocked(nextX, z + dz) ? z : z + dz;
  return { x: nextX, z: nextZ };
}

export function direction(yaw: number, pitch: number): Vec3 {
  const flat = Math.cos(pitch);
  return [-Math.sin(yaw) * flat, Math.sin(pitch), -Math.cos(yaw) * flat];
}

export function pointAlong(origin: Vec3, dir: Vec3, t: number): Vec3 {
  return [origin[0] + dir[0] * t, origin[1] + dir[1] * t, origin[2] + dir[2] * t];
}

/** Slab test. Returns the entry distance, or null when the ray misses. */
function rayBox(origin: Vec3, dir: Vec3, min: Vec3, max: Vec3): number | null {
  let near = 0;
  let far = Infinity;
  for (let axis = 0; axis < 3; axis += 1) {
    const o = origin[axis] as number;
    const d = dir[axis] as number;
    const lo = min[axis] as number;
    const hi = max[axis] as number;
    if (Math.abs(d) < 1e-8) {
      if (o < lo || o > hi) return null;
      continue;
    }
    const a = (lo - o) / d;
    const b = (hi - o) / d;
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
    if (near > far) return null;
  }
  return near;
}

/** Distance to the first wall, cover block or floor hit. */
export function rayWorld(origin: Vec3, dir: Vec3): number {
  let best = SHOT_RANGE;
  for (const b of BOXES) {
    const t = rayBox(origin, dir, [b.x - b.w / 2, 0, b.z - b.d / 2], [b.x + b.w / 2, b.h, b.z + b.d / 2]);
    if (t !== null && t < best) best = t;
  }
  if (dir[1] < 0) best = Math.min(best, -origin[1] / dir[1]);
  for (const axis of [0, 2] as const) {
    const d = dir[axis];
    if (d !== 0) best = Math.min(best, ((d > 0 ? ARENA_HALF : -ARENA_HALF) - origin[axis]) / d);
  }
  return Math.max(0, best);
}

export function rayPlayer(origin: Vec3, dir: Vec3, target: Pose): number | null {
  return rayBox(
    origin,
    dir,
    [target.x - PLAYER_RADIUS, 0, target.z - PLAYER_RADIUS],
    [target.x + PLAYER_RADIUS, PLAYER_HEIGHT, target.z + PLAYER_RADIUS],
  );
}
