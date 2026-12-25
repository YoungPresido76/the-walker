import { PLAYER_HEIGHT, PLAYER_RADIUS, SHOT_RANGE } from "./constants";
import { generateMaze, MAZE_SIZE, type Maze } from "./maze";
import type { Pose, Vec3 } from "./types";

export const CELL = 4;
export const WALL_HEIGHT = 4;
export const WALL_THICKNESS = 1;
export const ARENA_HALF = (MAZE_SIZE * CELL) / 2;

export interface Wall {
  x: number;
  z: number;
  /** True when the wall runs along the X axis. */
  alongX: boolean;
  outer: boolean;
}

export interface Arena {
  walls: Wall[];
  spawns: Pose[];
  maze: Maze;
}

export const centre = (cell: number): number => -ARENA_HALF + cell * CELL + CELL / 2;

export function buildArena(seed: number): Arena {
  const maze = generateMaze(seed);
  const walls: Wall[] = [];
  for (let line = 0; line <= MAZE_SIZE; line += 1) {
    const at = -ARENA_HALF + line * CELL;
    const outer = line === 0 || line === MAZE_SIZE;
    for (let cell = 0; cell < MAZE_SIZE; cell += 1) {
      if (outer || !maze.isOpen(cell, line - 1, cell, line)) {
        walls.push({ x: centre(cell), z: at, alongX: true, outer });
      }
      if (outer || !maze.isOpen(line - 1, cell, line, cell)) {
        walls.push({ x: at, z: centre(cell), alongX: false, outer });
      }
    }
  }

  const last = MAZE_SIZE - 1;
  const corners: [number, number][] = [
    [0, last],
    [last, 0],
    [0, 0],
    [last, last],
  ];
  const spawns = corners.map(([cx, cz]): Pose => {
    // Face down an open corridor.
    const inwardX = cx === 0 ? 1 : -1;
    const openX = maze.isOpen(cx, cz, cx + inwardX, cz);
    const yaw = openX ? (inwardX === 1 ? -Math.PI / 2 : Math.PI / 2) : cz === 0 ? Math.PI : 0;
    return { x: centre(cx), z: centre(cz), yaw, pitch: 0 };
  });

  return { walls, spawns, maze };
}

const halfX = (wall: Wall): number => (wall.alongX ? CELL : WALL_THICKNESS) / 2;
const halfZ = (wall: Wall): number => (wall.alongX ? WALL_THICKNESS : CELL) / 2;

function blocked(arena: Arena, x: number, z: number): boolean {
  return arena.walls.some(
    (w) => Math.abs(x - w.x) < halfX(w) + PLAYER_RADIUS && Math.abs(z - w.z) < halfZ(w) + PLAYER_RADIUS,
  );
}

/** Moves one axis at a time so players slide along walls. */
export function moveWithCollision(
  arena: Arena,
  x: number,
  z: number,
  dx: number,
  dz: number,
): { x: number; z: number } {
  const nextX = blocked(arena, x + dx, z) ? x : x + dx;
  const nextZ = blocked(arena, nextX, z + dz) ? z : z + dz;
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
export function rayBox(origin: Vec3, dir: Vec3, min: Vec3, max: Vec3): number | null {
  let near = 0;
  let far = Infinity;
  for (const axis of [0, 1, 2] as const) {
    const o = origin[axis];
    const d = dir[axis];
    if (Math.abs(d) < 1e-8) {
      if (o < min[axis] || o > max[axis]) return null;
      continue;
    }
    const a = (min[axis] - o) / d;
    const b = (max[axis] - o) / d;
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
    if (near > far) return null;
  }
  return near;
}

/** Distance to the first wall or floor hit. */
export function rayWorld(arena: Arena, origin: Vec3, dir: Vec3): number {
  let best = SHOT_RANGE;
  for (const w of arena.walls) {
    const t = rayBox(
      origin,
      dir,
      [w.x - halfX(w), 0, w.z - halfZ(w)],
      [w.x + halfX(w), WALL_HEIGHT, w.z + halfZ(w)],
    );
    if (t !== null && t < best) best = t;
  }
  if (dir[1] < 0) best = Math.min(best, -origin[1] / dir[1]);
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
