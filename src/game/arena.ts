import { MAPS, PITCH_LIMIT, PLAYER_HEIGHT, PLAYER_RADIUS, SHOT_RANGE, MOVE_SPEED } from "./config";
import type { InputSample } from "./input";
import { generateMaze, random, type Maze } from "./maze";
import type { MapId, Pose, Vec3 } from "./types";

export const CELL = 4;
export const WALL_HEIGHT = 4;
export const WALL_THICKNESS = 1;

export interface Wall {
  x: number;
  z: number;
  /** True when the wall runs along the X axis. */
  alongX: boolean;
}

export interface Prop {
  kind: "crate" | "barrel";
  x: number;
  z: number;
  yaw: number;
}

export interface Box {
  min: Vec3;
  max: Vec3;
}

export interface Arena {
  map: MapId;
  half: number;
  walls: Wall[];
  props: Prop[];
  boxes: Box[];
  spawns: Pose[];
  maze: Maze;
}

const box = (x: number, z: number, w: number, d: number, h: number): Box => ({
  min: [x - w / 2, 0, z - d / 2],
  max: [x + w / 2, h, z + d / 2],
});

export const cellIndex = (arena: Arena, x: number, z: number): number => {
  const size = arena.maze.size;
  const clamp = (v: number): number => Math.max(0, Math.min(size - 1, Math.floor((v + arena.half) / CELL)));
  return clamp(z) * size + clamp(x);
};

export const cellPosition = (arena: Arena, index: number): { x: number; z: number } => {
  const size = arena.maze.size;
  return {
    x: -arena.half + (index % size) * CELL + CELL / 2,
    z: -arena.half + Math.floor(index / size) * CELL + CELL / 2,
  };
};

export function neighbours(arena: Arena, index: number): number[] {
  const size = arena.maze.size;
  const x = index % size;
  const z = Math.floor(index / size);
  const around: [number, number][] = [
    [x + 1, z],
    [x - 1, z],
    [x, z + 1],
    [x, z - 1],
  ];
  return around.filter(([a, b]) => arena.maze.isOpen(x, z, a, b)).map(([a, b]) => b * size + a);
}

/** Corridor distance from the start cell to every other cell. */
export function distanceField(arena: Arena, start: number): number[] {
  const distance = new Array<number>(arena.maze.size ** 2).fill(Infinity);
  distance[start] = 0;
  const queue = [start];
  for (let head = 0; head < queue.length; head += 1) {
    const cell = queue[head] as number;
    for (const next of neighbours(arena, cell)) {
      if (distance[next] === Infinity) {
        distance[next] = (distance[cell] as number) + 1;
        queue.push(next);
      }
    }
  }
  return distance;
}

export function buildArena(map: MapId, seed: number): Arena {
  const spec = MAPS[map];
  const size = spec.size;
  const maze = generateMaze(seed, size, spec.loops, spec.plaza);
  const half = (size * CELL) / 2;
  const centre = (cell: number): number => -half + cell * CELL + CELL / 2;
  const walls: Wall[] = [];
  for (let line = 0; line <= size; line += 1) {
    const at = -half + line * CELL;
    const outer = line === 0 || line === size;
    for (let cell = 0; cell < size; cell += 1) {
      if (outer || !maze.isOpen(cell, line - 1, cell, line)) walls.push({ x: centre(cell), z: at, alongX: true });
      if (outer || !maze.isOpen(line - 1, cell, line, cell)) walls.push({ x: at, z: centre(cell), alongX: false });
    }
  }
  const boxes = walls.map((w) =>
    box(w.x, w.z, w.alongX ? CELL : WALL_THICKNESS, w.alongX ? WALL_THICKNESS : CELL, WALL_HEIGHT),
  );

  const last = size - 1;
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

  // Crates and barrels sit in dead ends, mirrored like the maze itself.
  const next = random(seed ^ 0x5bd1e995);
  const arena: Arena = { map, half, walls, props: [], boxes, spawns, maze };
  const cornerCells = corners.map(([x, z]) => z * size + x);
  const total = size * size;
  for (let cell = 0; cell < Math.floor(total / 2); cell += 1) {
    if (cornerCells.includes(cell) || neighbours(arena, cell).length !== 1 || next() > 0.75) continue;
    const kind: Prop["kind"] = next() < 0.6 ? "crate" : "barrel";
    const offsetX = next() < 0.5 ? -0.9 : 0.9;
    const offsetZ = next() < 0.5 ? -0.9 : 0.9;
    const yaw = next() * 0.6;
    for (const [index, sign] of [
      [cell, 1],
      [total - 1 - cell, -1],
    ] as const) {
      const at = cellPosition(arena, index);
      const prop: Prop = { kind, x: at.x + offsetX * sign, z: at.z + offsetZ * sign, yaw };
      arena.props.push(prop);
      const width = kind === "crate" ? 1.2 : 0.75;
      arena.boxes.push(box(prop.x, prop.z, width, width, kind === "crate" ? 1.2 : 1.1));
    }
  }
  return arena;
}

function blocked(arena: Arena, x: number, z: number): boolean {
  return arena.boxes.some(
    (b) =>
      x > b.min[0] - PLAYER_RADIUS &&
      x < b.max[0] + PLAYER_RADIUS &&
      z > b.min[2] - PLAYER_RADIUS &&
      z < b.max[2] + PLAYER_RADIUS,
  );
}

/** Moves one axis at a time so players slide along walls. */
export function moveWithCollision(arena: Arena, x: number, z: number, dx: number, dz: number): { x: number; z: number } {
  const nextX = blocked(arena, x + dx, z) ? x : x + dx;
  const nextZ = blocked(arena, nextX, z + dz) ? z : z + dz;
  return { x: nextX, z: nextZ };
}

export function applyInput(arena: Arena, pose: Pose, input: InputSample, dt: number, canMove: boolean): void {
  pose.yaw += input.lookYaw;
  pose.pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, pose.pitch + input.lookPitch));
  if (!canMove) return;
  const sin = Math.sin(pose.yaw);
  const cos = Math.cos(pose.yaw);
  const distance = MOVE_SPEED * dt;
  const next = moveWithCollision(
    arena,
    pose.x,
    pose.z,
    (input.moveX * cos - input.moveY * sin) * distance,
    (-input.moveX * sin - input.moveY * cos) * distance,
  );
  pose.x = next.x;
  pose.z = next.z;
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

/** Distance to the first wall, prop or floor hit. */
export function rayWorld(arena: Arena, origin: Vec3, dir: Vec3): number {
  let best = SHOT_RANGE;
  for (const b of arena.boxes) {
    const t = rayBox(origin, dir, b.min, b.max);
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

export function sees(arena: Arena, from: { x: number; z: number }, to: { x: number; z: number }): boolean {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const length = Math.hypot(dx, dz);
  return length === 0 || rayWorld(arena, [from.x, 1.4, from.z], [dx / length, 0, dz / length]) >= length;
}
