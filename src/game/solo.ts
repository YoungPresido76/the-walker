import { buildArena, direction, pointAlong, rayBox, rayWorld, type Arena } from "./arena";
import { DAMAGE, EYE_HEIGHT, FIRE_INTERVAL, MAX_HP, PLAYER_HEIGHT, PLAYER_RADIUS, TRACER_SECONDS, WAVES } from "./constants";
import { cellIndex, cellPosition, distanceField, ENEMY_STATS, updateEnemy, type Attack, type Enemy } from "./enemies";
import type { Game } from "./game";
import { GameInput } from "./input";
import { applyInput } from "./movement";
import { initialState, useGame } from "./store";
import type { EnemyKind, Pose, Tracer, Vec3 } from "./types";

export interface Bolt {
  position: Vec3;
  velocity: Vec3;
  damage: number;
  age: number;
}

const SPAWN_GAP = 1.2;
const BREAK_SECONDS = 3;
const CORPSE_SECONDS = 1;

function waveKinds(wave: number): EnemyKind[] {
  return Array.from({ length: wave + 2 }, (_, i): EnemyKind => {
    if (wave >= 3 && i === wave + 1) return "heavy";
    return wave >= 2 && i % 2 === 1 ? "walker" : "drone";
  });
}

/** Single-player mode: clear waves of robots that hunt you through the maze. */
export class Solo implements Game {
  readonly input = new GameInput();
  arena: Arena = buildArena(1);
  pose: Pose = { x: 0, z: 0, yaw: 0, pitch: 0 };
  tracers: Tracer[] = [];
  enemies: Enemy[] = [];
  bolts: Bolt[] = [];
  time = 0;
  lastShot = -1;

  private queue: EnemyKind[] = [];
  private spawnIn = 0;
  private cooldown = 0;
  private nextId = 0;
  private wave = 1;

  restart(): void {
    const seed = Math.floor(Math.random() * 0xffffffff);
    this.arena = buildArena(seed);
    this.pose = { ...(this.arena.spawns[0] as Pose) };
    this.tracers = [];
    this.enemies = [];
    this.bolts = [];
    this.wave = 1;
    this.queue = waveKinds(1);
    this.spawnIn = 2;
    this.cooldown = 0;
    this.lastShot = -1;
    useGame.setState((s) => ({ ...initialState, ready: s.ready, screen: "playing", mode: "solo", seed }));
  }

  step(dt: number): void {
    this.time += dt;
    const input = this.input.sample();
    const playing = useGame.getState().winner === null;
    applyInput(this.arena, this.pose, input, dt, playing);
    this.tracers = this.tracers.filter((t) => this.time - t.born < TRACER_SECONDS);
    if (!playing) return;

    this.cooldown = Math.max(0, this.cooldown - dt);
    if (input.firing && this.cooldown === 0) {
      this.cooldown = FIRE_INTERVAL;
      this.fire();
    }
    this.spawn(dt);
    this.updateEnemies(dt);
    this.updateBolts(dt);
    this.advanceWave();
  }

  private fire(): void {
    this.lastShot = this.time;
    const origin: Vec3 = [this.pose.x, EYE_HEIGHT, this.pose.z];
    const dir = direction(this.pose.yaw, this.pose.pitch);
    let distance = rayWorld(this.arena, origin, dir);
    let victim: Enemy | null = null;
    for (const enemy of this.enemies) {
      if (enemy.deadFor >= 0) continue;
      const { radius, minY, maxY } = ENEMY_STATS[enemy.kind];
      const hit = rayBox(origin, dir, [enemy.x - radius, minY, enemy.z - radius], [enemy.x + radius, maxY, enemy.z + radius]);
      if (hit !== null && hit < distance) {
        distance = hit;
        victim = enemy;
      }
    }
    this.tracers.push({
      from: [origin[0], origin[1] - 0.2, origin[2]],
      to: pointAlong(origin, dir, distance),
      by: 0,
      born: this.time,
    });
    if (!victim) return;
    victim.hp -= DAMAGE;
    if (victim.hp <= 0) victim.deadFor = 0;
    useGame.setState((s) => ({ hits: s.hits + 1 }));
  }

  private spawn(dt: number): void {
    this.spawnIn -= dt;
    if (this.spawnIn > 0) return;
    const kind = this.queue.shift();
    if (!kind) return;
    this.spawnIn = SPAWN_GAP;
    const field = distanceField(this.arena, cellIndex(this.pose.x, this.pose.z));
    const far = field.flatMap((d, i) => (d >= 4 && d <= 10 ? [i] : []));
    const options = far.length > 0 ? far : field.flatMap((d, i) => (d > 1 ? [i] : []));
    const cell = options[Math.floor(Math.random() * options.length)] ?? 0;
    const { x, z } = cellPosition(cell);
    this.nextId += 1;
    this.enemies.push({
      id: this.nextId,
      kind,
      x,
      z,
      yaw: 0,
      hp: ENEMY_STATS[kind].hp,
      cooldown: 0.5,
      windup: -1,
      deadFor: -1,
      moving: false,
      target: null,
    });
    this.publishEnemies();
  }

  private updateEnemies(dt: number): void {
    const field = distanceField(this.arena, cellIndex(this.pose.x, this.pose.z));
    for (const enemy of this.enemies) {
      if (enemy.deadFor >= 0) {
        enemy.deadFor += dt;
        continue;
      }
      const attack = updateEnemy(this.arena, enemy, this.pose, field, dt);
      if (attack) this.attack(attack);
    }
    const remaining = this.enemies.filter((e) => e.deadFor < CORPSE_SECONDS);
    if (remaining.length !== this.enemies.length) {
      this.enemies = remaining;
      this.publishEnemies();
    }
  }

  private attack({ enemy, distance }: Attack): void {
    const stats = ENEMY_STATS[enemy.kind];
    if (stats.boltSpeed === 0) {
      if (distance <= stats.range + 0.3) this.hurt(stats.damage);
      return;
    }
    const height = enemy.kind === "heavy" ? 1.9 : 1.4;
    const dx = this.pose.x - enemy.x;
    const dy = 1.1 - height;
    const dz = this.pose.z - enemy.z;
    const scale = stats.boltSpeed / Math.max(0.001, Math.hypot(dx, dy, dz));
    this.bolts.push({
      position: [enemy.x, height, enemy.z],
      velocity: [dx * scale, dy * scale, dz * scale],
      damage: stats.damage,
      age: 0,
    });
  }

  private updateBolts(dt: number): void {
    this.bolts = this.bolts.filter((bolt) => {
      bolt.age += dt;
      const speed = Math.hypot(...bolt.velocity);
      const dir: Vec3 = [bolt.velocity[0] / speed, bolt.velocity[1] / speed, bolt.velocity[2] / speed];
      if (rayWorld(this.arena, bolt.position, dir) <= speed * dt || bolt.age > 4) return false;
      bolt.position = pointAlong(bolt.position, dir, speed * dt);
      const [x, y, z] = bolt.position;
      if (Math.hypot(x - this.pose.x, z - this.pose.z) < PLAYER_RADIUS + 0.1 && y < PLAYER_HEIGHT) {
        this.hurt(bolt.damage);
        return false;
      }
      return true;
    });
  }

  private hurt(damage: number): void {
    const hp = Math.max(0, useGame.getState().hp[0] - damage);
    useGame.setState({ hp: [hp, 0], winner: hp === 0 ? 1 : null });
  }

  private advanceWave(): void {
    if (this.queue.length > 0 || this.enemies.length > 0 || useGame.getState().winner !== null) return;
    if (this.wave === WAVES) {
      useGame.setState({ winner: 0 });
      return;
    }
    this.wave += 1;
    this.queue = waveKinds(this.wave);
    this.spawnIn = BREAK_SECONDS;
    this.bolts = [];
    useGame.setState({ wave: this.wave, hp: [MAX_HP, 0] });
  }

  private publishEnemies(): void {
    useGame.setState({ enemies: this.enemies.map(({ id, kind }) => ({ id, kind })) });
  }
}
