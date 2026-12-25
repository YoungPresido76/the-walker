import { ARENA_HALF, CELL, centre, rayWorld, type Arena } from "./arena";
import { MAZE_SIZE } from "./maze";
import type { EnemyKind, Pose, Vec3 } from "./types";

export interface EnemyStats {
  hp: number;
  speed: number;
  range: number;
  damage: number;
  cooldown: number;
  radius: number;
  minY: number;
  maxY: number;
  /** Zero means a melee attacker. */
  boltSpeed: number;
}

export const ENEMY_STATS: Record<EnemyKind, EnemyStats> = {
  drone: { hp: 40, speed: 3.2, range: 14, damage: 7, cooldown: 1.7, radius: 0.55, minY: 0.9, maxY: 1.9, boltSpeed: 13 },
  walker: { hp: 60, speed: 3, range: 1.9, damage: 14, cooldown: 1.2, radius: 0.8, minY: 0, maxY: 1.5, boltSpeed: 0 },
  heavy: { hp: 160, speed: 1.8, range: 12, damage: 16, cooldown: 2.4, radius: 0.9, minY: 0, maxY: 2.4, boltSpeed: 11 },
};

const WINDUP_SECONDS = 0.45;

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  z: number;
  yaw: number;
  hp: number;
  cooldown: number;
  /** Seconds until the attack lands, or -1 when not attacking. */
  windup: number;
  /** Seconds since death, or -1 while alive. */
  deadFor: number;
  moving: boolean;
  target: { x: number; z: number } | null;
}

export interface Attack {
  enemy: Enemy;
  distance: number;
}

export const cellIndex = (x: number, z: number): number => {
  const clamp = (v: number): number => Math.max(0, Math.min(MAZE_SIZE - 1, Math.floor((v + ARENA_HALF) / CELL)));
  return clamp(z) * MAZE_SIZE + clamp(x);
};

export const cellPosition = (index: number): { x: number; z: number } => ({
  x: centre(index % MAZE_SIZE),
  z: centre(Math.floor(index / MAZE_SIZE)),
});

function neighbours(arena: Arena, index: number): number[] {
  const x = index % MAZE_SIZE;
  const z = Math.floor(index / MAZE_SIZE);
  const around: [number, number][] = [
    [x + 1, z],
    [x - 1, z],
    [x, z + 1],
    [x, z - 1],
  ];
  return around.filter(([a, b]) => arena.maze.isOpen(x, z, a, b)).map(([a, b]) => b * MAZE_SIZE + a);
}

/** Corridor distance from the start cell to every other cell. */
export function distanceField(arena: Arena, start: number): number[] {
  const distance = new Array<number>(MAZE_SIZE * MAZE_SIZE).fill(Infinity);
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

/** Advances one living enemy. Returns an attack on the frame it lands. */
export function updateEnemy(arena: Arena, enemy: Enemy, player: Pose, field: number[], dt: number): Attack | null {
  const stats = ENEMY_STATS[enemy.kind];
  const dx = player.x - enemy.x;
  const dz = player.z - enemy.z;
  const distance = Math.hypot(dx, dz);
  const toPlayer: Vec3 = distance > 0 ? [dx / distance, 0, dz / distance] : [0, 0, 1];
  const sees = rayWorld(arena, [enemy.x, 1.2, enemy.z], toPlayer) >= distance;
  enemy.cooldown = Math.max(0, enemy.cooldown - dt);
  enemy.moving = false;

  if (enemy.windup >= 0) {
    enemy.yaw = Math.atan2(dx, dz);
    enemy.windup -= dt;
    if (enemy.windup > 0) return null;
    enemy.windup = -1;
    enemy.cooldown = stats.cooldown;
    return sees ? { enemy, distance } : null;
  }

  if (sees && distance <= stats.range) {
    enemy.yaw = Math.atan2(dx, dz);
    if (enemy.cooldown === 0) enemy.windup = WINDUP_SECONDS;
    return null;
  }

  const here = cellIndex(enemy.x, enemy.z);
  const playerCell = cellIndex(player.x, player.z);
  if (here === playerCell) {
    enemy.target = null;
    step(enemy, player, stats.speed * dt);
    return null;
  }
  if (!enemy.target) {
    // Return to the middle of the cell first so corners are never clipped.
    enemy.target = cellPosition(here);
  }
  if (Math.hypot(enemy.target.x - enemy.x, enemy.target.z - enemy.z) < 0.05) {
    const next = neighbours(arena, here).sort((a, b) => (field[a] as number) - (field[b] as number))[0];
    if (next === undefined) return null;
    enemy.target = cellPosition(next);
  }
  step(enemy, enemy.target, stats.speed * dt);
  return null;
}

function step(enemy: Enemy, to: { x: number; z: number }, amount: number): void {
  const dx = to.x - enemy.x;
  const dz = to.z - enemy.z;
  const length = Math.hypot(dx, dz);
  if (length === 0) return;
  const move = Math.min(amount, length);
  enemy.x += (dx / length) * move;
  enemy.z += (dz / length) * move;
  enemy.yaw = Math.atan2(dx, dz);
  enemy.moving = true;
}
