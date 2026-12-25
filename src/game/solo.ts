import { applyInput, buildArena, cellIndex, cellPosition, direction, distanceField, pointAlong, rayBox, rayWorld, type Arena } from "./arena";
import { sounds } from "./audio";
import { EYE_HEIGHT, MAX_HP, PLAYER_HEIGHT, PLAYER_RADIUS, TEAM_COLORS, WAVES } from "./config";
import { ENEMY_STATS, updateEnemy, type Attack, type Enemy } from "./enemies";
import type { Game } from "./game";
import { Gun, hitPoint, makeTracer, spreadDirections, viewMuzzle } from "./gun";
import { GameInput } from "./input";
import { freshMatch, useGame } from "./store";
import type { EnemyKind, GunId, MapId, Pose, Tracer, Vec3 } from "./types";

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

/** Single player: clear waves of robots that hunt you through the maze. */
export class Solo implements Game {
  readonly input = new GameInput();
  readonly gun: Gun;
  arena: Arena;
  pose: Pose = { x: 0, z: 0, yaw: 0, pitch: 0 };
  tracers: Tracer[] = [];
  enemies: Enemy[] = [];
  bolts: Bolt[] = [];
  time = 0;
  lastShot = -1;

  private queue: EnemyKind[] = [];
  private spawnIn = 0;
  private nextId = 0;
  private wave = 1;
  private hp = MAX_HP;

  constructor(
    private readonly map: MapId,
    gun: GunId,
  ) {
    this.gun = new Gun(gun);
    this.arena = buildArena(map, 1);
  }

  restart(): void {
    const seed = Math.floor(Math.random() * 0xffffffff);
    this.arena = buildArena(this.map, seed);
    this.pose = { ...(this.arena.spawns[0] as Pose) };
    this.tracers = [];
    this.enemies = [];
    this.bolts = [];
    this.wave = 1;
    this.hp = MAX_HP;
    this.queue = waveKinds(1);
    this.spawnIn = 2;
    this.lastShot = -1;
    this.gun.refill();
    useGame.setState({ ...freshMatch(), ammo: this.gun.ammo, screen: "playing", mode: "solo", map: this.map, seed });
  }

  step(dt: number): void {
    this.time += dt;
    const input = this.input.sample();
    const playing = useGame.getState().winner === null;
    applyInput(this.arena, this.pose, input, dt, playing);
    this.tracers = this.tracers.filter((t) => this.time - t.born < t.life);
    if (!playing) return;

    this.gun.tick(dt);
    if ((input.reload || this.gun.ammo === 0) && this.gun.reload()) sounds.reload();
    if (input.firing && this.gun.fire()) this.fire();
    this.spawn(dt);
    this.updateEnemies(dt);
    this.updateBolts(dt);
    this.advanceWave();
    this.publishAmmo();
  }

  private publishAmmo(): void {
    const state = useGame.getState();
    const reloading = this.gun.reloadLeft > 0;
    if (state.ammo !== this.gun.ammo || state.reloading !== reloading) {
      useGame.setState({ ammo: this.gun.ammo, reloading });
    }
  }

  private fire(): void {
    this.lastShot = this.time;
    sounds.shot(this.gun.id);
    const origin: Vec3 = [this.pose.x, EYE_HEIGHT, this.pose.z];
    const muzzle = viewMuzzle(this.pose, this.gun.spec);
    let landed = false;
    for (const dir of spreadDirections(this.pose, this.gun.spec)) {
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
      this.tracers.push(makeTracer(muzzle, hitPoint(origin, dir, distance), TEAM_COLORS[0], this.time));
      if (!victim) continue;
      landed = true;
      victim.hp -= this.gun.spec.damage;
      if (victim.hp <= 0) victim.deadFor = 0;
    }
    if (landed) {
      sounds.hit();
      useGame.setState((s) => ({ hits: s.hits + 1 }));
    }
  }

  private spawn(dt: number): void {
    this.spawnIn -= dt;
    if (this.spawnIn > 0) return;
    const kind = this.queue.shift();
    if (!kind) return;
    this.spawnIn = SPAWN_GAP;
    const field = distanceField(this.arena, cellIndex(this.arena, this.pose.x, this.pose.z));
    const far = field.flatMap((d, i) => (d >= 4 && d <= 10 ? [i] : []));
    const options = far.length > 0 ? far : field.flatMap((d, i) => (d > 1 ? [i] : []));
    const cell = options[Math.floor(Math.random() * options.length)] ?? 0;
    const { x, z } = cellPosition(this.arena, cell);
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
    const field = distanceField(this.arena, cellIndex(this.arena, this.pose.x, this.pose.z));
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
    const dir = direction(Math.atan2(enemy.x - this.pose.x, enemy.z - this.pose.z), Math.atan2(1.1 - height, distance));
    this.bolts.push({
      position: pointAlong([enemy.x, height, enemy.z], dir, stats.radius),
      velocity: [dir[0] * stats.boltSpeed, dir[1] * stats.boltSpeed, dir[2] * stats.boltSpeed],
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
    if (useGame.getState().winner !== null) return;
    this.hp = Math.max(0, this.hp - damage);
    sounds.hurt();
    useGame.setState((s) => ({ hp: this.hp, hurts: s.hurts + 1, winner: this.hp === 0 ? 1 : null }));
    if (this.hp === 0) sounds.lose();
  }

  private advanceWave(): void {
    if (this.queue.length > 0 || this.enemies.length > 0 || useGame.getState().winner !== null) return;
    if (this.wave === WAVES) {
      sounds.win();
      useGame.setState({ winner: 0 });
      return;
    }
    this.wave += 1;
    this.hp = MAX_HP;
    this.queue = waveKinds(this.wave);
    this.spawnIn = BREAK_SECONDS;
    this.bolts = [];
    useGame.setState({ wave: this.wave, hp: MAX_HP });
  }

  private publishEnemies(): void {
    useGame.setState({ enemies: this.enemies.map(({ id, kind }) => ({ id, kind })) });
  }
}
