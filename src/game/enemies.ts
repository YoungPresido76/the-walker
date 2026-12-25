import { cellIndex, cellPosition, neighbours, sees, type Arena } from "./arena";
import type { EnemyKind, Pose } from "./types";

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
  walker: { hp: 60, speed: 3.4, range: 1.9, damage: 14, cooldown: 1.2, radius: 0.8, minY: 0, maxY: 1.5, boltSpeed: 0 },
  heavy: { hp: 180, speed: 1.9, range: 12, damage: 16, cooldown: 2.4, radius: 0.9, minY: 0, maxY: 2.4, boltSpeed: 11 },
};

const WINDUP_SECONDS = 0.45;

export interface Walker {
  x: number;
  z: number;
  yaw: number;
  moving: boolean;
  target: { x: number; z: number } | null;
}

export interface Enemy extends Walker {
  id: number;
  kind: EnemyKind;
  hp: number;
  cooldown: number;
  /** Seconds until the attack lands, or -1 when not attacking. */
  windup: number;
  /** Seconds since death, or -1 while alive. */
  deadFor: number;
}

export interface Attack {
  enemy: Enemy;
  distance: number;
}

/** Walks one step along the corridors towards the goal. `field` is measured from the goal. */
export function follow(arena: Arena, walker: Walker, goal: { x: number; z: number }, field: number[], amount: number): void {
  const here = cellIndex(arena, walker.x, walker.z);
  if (here === cellIndex(arena, goal.x, goal.z)) {
    walker.target = null;
    step(walker, goal, amount);
    return;
  }
  // Return to the middle of the cell first so corners are never clipped.
  walker.target ??= cellPosition(arena, here);
  if (Math.hypot(walker.target.x - walker.x, walker.target.z - walker.z) < 0.05) {
    const next = neighbours(arena, here).sort((a, b) => (field[a] as number) - (field[b] as number))[0];
    if (next === undefined) return;
    walker.target = cellPosition(arena, next);
  }
  step(walker, walker.target, amount);
}

function step(walker: Walker, to: { x: number; z: number }, amount: number): void {
  const dx = to.x - walker.x;
  const dz = to.z - walker.z;
  const length = Math.hypot(dx, dz);
  if (length === 0) return;
  const move = Math.min(amount, length);
  walker.x += (dx / length) * move;
  walker.z += (dz / length) * move;
  walker.yaw = Math.atan2(dx, dz);
  walker.moving = true;
}

/** Advances one living robot. Returns an attack on the frame it lands. */
export function updateEnemy(arena: Arena, enemy: Enemy, player: Pose, field: number[], dt: number): Attack | null {
  const stats = ENEMY_STATS[enemy.kind];
  const dx = player.x - enemy.x;
  const dz = player.z - enemy.z;
  const distance = Math.hypot(dx, dz);
  const visible = sees(arena, enemy, player);
  enemy.cooldown = Math.max(0, enemy.cooldown - dt);
  enemy.moving = false;

  if (enemy.windup >= 0) {
    enemy.yaw = Math.atan2(dx, dz);
    enemy.windup -= dt;
    if (enemy.windup > 0) return null;
    enemy.windup = -1;
    enemy.cooldown = stats.cooldown;
    return visible ? { enemy, distance } : null;
  }

  if (visible && distance <= stats.range) {
    enemy.yaw = Math.atan2(dx, dz);
    if (enemy.cooldown === 0) enemy.windup = WINDUP_SECONDS;
    return null;
  }
  follow(arena, enemy, player, field, stats.speed * dt);
  return null;
}
