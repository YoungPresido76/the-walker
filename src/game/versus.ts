import {
  applyInput,
  buildArena,
  cellIndex,
  distanceField,
  rayPlayer,
  rayWorld,
  sees,
  type Arena,
} from "./arena";
import { sounds } from "./audio";
import { EYE_HEIGHT, GUNS, MAX_HP, MODES, MOVE_SPEED, RESPAWN_SECONDS, TEAM_COLORS } from "./config";
import { follow, type Walker } from "./enemies";
import type { Game } from "./game";
import { Gun, hitPoint, makeTracer, spreadDirections, viewMuzzle, worldMuzzle } from "./gun";
import { GameInput } from "./input";
import type { Message, PlayerRow } from "./protocol";
import { freshMatch, useGame } from "./store";
import type { LobbyPlayer, MapId, PlayerState, Pose, Tracer, Vec3, VersusMode } from "./types";

export interface MatchSetup {
  mode: VersusMode;
  map: MapId;
  seed: number;
  players: LobbyPlayer[];
  myId: number;
}

export interface Transport {
  /** Host: sends to every guest. Guest: sends to the host. */
  broadcast(message: Message): void;
}

interface Actor extends PlayerState {
  /** Smoothed values used for drawing other players. */
  view: Pose;
  respawnIn: number;
  lastShotAt: number;
  movedAt: number;
}

interface BotBrain extends Walker {
  gun: Gun;
  reaction: number;
}

const SYNC_SECONDS = 1 / 25;
/** Bots hit softer and slower to react than people. */
const BOT_DAMAGE = 0.55;

/** Duel, team and free-for-all matches. The host decides hits and scores. */
export class Versus implements Game {
  readonly input = new GameInput();
  readonly gun: Gun;
  arena: Arena;
  pose: Pose;
  tracers: Tracer[] = [];
  actors: Actor[];
  time = 0;
  lastShot = -1;

  private winner: number | null = null;
  private sinceSync = 0;
  private readonly bots = new Map<number, BotBrain>();

  constructor(
    private readonly setup: MatchSetup,
    private readonly host: boolean,
    private readonly transport: Transport,
  ) {
    this.arena = buildArena(setup.map, setup.seed);
    this.actors = setup.players.map((player, index): Actor => {
      const spawn = this.spawnFor(player, index);
      return { ...player, ...spawn, view: { ...spawn }, hp: MAX_HP, kills: 0, deaths: 0, respawnIn: 0, lastShotAt: -1, movedAt: -1 };
    });
    const me = this.actor(setup.myId);
    this.gun = new Gun(me?.gun ?? "rifle");
    this.pose = me ? { x: me.x, z: me.z, yaw: me.yaw, pitch: 0 } : { x: 0, z: 0, yaw: 0, pitch: 0 };
    for (const a of this.actors) if (a.bot) this.addBot(a);
    useGame.setState({
      ...freshMatch(),
      ammo: this.gun.ammo,
      board: this.snapshot(),
      screen: "playing",
      mode: setup.mode,
      map: setup.map,
      seed: setup.seed,
      myId: setup.myId,
    });
  }

  private spawnFor(player: LobbyPlayer, index: number): Pose {
    // Teammates start at neighbouring corners.
    const slot = this.setup.mode === "teams" ? (player.team === 0 ? [0, 2] : [1, 3])[Math.floor(index / 2)] : index;
    return { ...(this.arena.spawns[slot ?? 0] as Pose) };
  }

  private actor(id: number): Actor | undefined {
    return this.actors.find((a) => a.id === id);
  }

  private addBot(a: Actor): void {
    this.bots.set(a.id, { x: a.x, z: a.z, yaw: a.yaw, moving: false, target: null, gun: new Gun(a.gun), reaction: 0.6 });
  }

  step(dt: number): void {
    this.time += dt;
    const input = this.input.sample();
    const me = this.actor(this.setup.myId);
    const alive = !!me && me.hp > 0 && this.winner === null;

    applyInput(this.arena, this.pose, input, dt, alive);
    this.tracers = this.tracers.filter((t) => this.time - t.born < t.life);

    this.gun.tick(dt);
    if (alive) {
      if ((input.reload || this.gun.ammo === 0) && this.gun.reload()) sounds.reload();
      if (input.firing && this.gun.fire()) this.fire();
    }
    if (me) Object.assign(me, this.pose);

    if (this.host && this.winner === null) {
      for (const a of this.actors) {
        if (a.hp <= 0) this.tickRespawn(a, dt);
        else if (a.bot) this.tickBot(a, dt);
      }
    }

    for (const a of this.actors) if (a.id !== this.setup.myId) this.smooth(a, dt);

    this.sinceSync += dt;
    if (this.sinceSync >= SYNC_SECONDS) {
      this.sinceSync = 0;
      if (this.host) this.sync();
      else this.transport.broadcast({ k: "pose", ...this.pose });
    }

    const state = useGame.getState();
    const reloading = this.gun.reloadLeft > 0;
    if (state.ammo !== this.gun.ammo || state.reloading !== reloading) useGame.setState({ ammo: this.gun.ammo, reloading });
  }

  /** `from` is the sender's player id, or -1 for the host. */
  receive(message: Message, from: number): void {
    if (this.host) {
      const sender = this.actor(from);
      if (!sender) return;
      if (message.k === "pose" && sender.hp > 0) {
        Object.assign(sender, { x: message.x, z: message.z, yaw: message.yaw, pitch: message.pitch });
      } else if (message.k === "shot") {
        this.resolve(sender, message.dirs);
      }
      return;
    }
    if (message.k === "state") this.applyState(message.rows, message.winner);
    else if (message.k === "fx") this.showShot(message.by, message.to);
    else if (message.k === "spawn") this.place(message.id, message);
  }

  restart(): void {
    if (!this.host) return;
    this.winner = null;
    this.gun.refill();
    this.tracers = [];
    this.actors.forEach((a, index) => {
      a.hp = MAX_HP;
      a.kills = 0;
      a.deaths = 0;
      const spawn = this.spawnFor(a, index);
      this.place(a.id, spawn);
      this.transport.broadcast({ k: "spawn", id: a.id, ...spawn });
    });
    useGame.setState({ winner: null, hp: MAX_HP });
    this.sync();
  }

  /** A guest disconnected: a bot takes over so the match continues. */
  replaceWithBot(id: number): void {
    const a = this.actor(id);
    if (!a) return;
    a.bot = true;
    a.name = `${a.name} (bot)`;
    this.addBot(a);
    this.sync();
  }

  private fire(): void {
    this.lastShot = this.time;
    sounds.shot(this.gun.id);
    const dirs = spreadDirections(this.pose, this.gun.spec);
    const me = this.actor(this.setup.myId);
    if (!me) return;
    if (this.host) {
      this.resolve(me, dirs);
      return;
    }
    // Guests draw their own bolts at once; the host decides the damage.
    const origin: Vec3 = [this.pose.x, EYE_HEIGHT, this.pose.z];
    const muzzle = viewMuzzle(this.pose, this.gun.spec);
    for (const dir of dirs) {
      const end = hitPoint(origin, dir, rayWorld(this.arena, origin, dir));
      this.tracers.push(makeTracer(muzzle, end, this.colour(me.team), this.time));
    }
    this.transport.broadcast({ k: "shot", dirs });
  }

  private colour(team: number): string {
    return TEAM_COLORS[team % TEAM_COLORS.length] as string;
  }

  /** Host only: works out what one trigger pull hit. */
  private resolve(shooter: Actor, dirs: Vec3[]): void {
    if (this.winner !== null || shooter.hp <= 0) return;
    const spec = GUNS[shooter.gun];
    // Slack absorbs network jitter.
    if (this.time - shooter.lastShotAt < spec.interval * 0.5) return;
    shooter.lastShotAt = this.time;

    const origin: Vec3 = [shooter.x, EYE_HEIGHT, shooter.z];
    const ends: Vec3[] = [];
    for (const raw of dirs.slice(0, spec.pellets)) {
      const length = Math.hypot(...raw);
      if (length === 0) continue;
      const dir: Vec3 = [raw[0] / length, raw[1] / length, raw[2] / length];
      let distance = rayWorld(this.arena, origin, dir);
      let victim: Actor | null = null;
      for (const a of this.actors) {
        if (a.team === shooter.team || a.hp <= 0) continue;
        const hit = rayPlayer(origin, dir, a);
        if (hit !== null && hit < distance) {
          distance = hit;
          victim = a;
        }
      }
      ends.push(hitPoint(origin, dir, distance));
      if (victim) this.damage(shooter, victim, spec.damage * (shooter.bot ? BOT_DAMAGE : 1));
    }
    this.showShot(shooter.id, ends);
    this.transport.broadcast({ k: "fx", by: shooter.id, to: ends });
  }

  private damage(shooter: Actor, victim: Actor, amount: number): void {
    if (victim.hp <= 0) return;
    victim.hp = Math.max(0, Math.round(victim.hp - amount));
    if (shooter.id === this.setup.myId) this.feedbackHit();
    if (victim.id === this.setup.myId) this.feedbackHurt(victim.hp);
    if (victim.hp > 0) return;
    victim.deaths += 1;
    victim.respawnIn = RESPAWN_SECONDS;
    shooter.kills += 1;
    const teamKills = this.actors.filter((a) => a.team === shooter.team).reduce((sum, a) => sum + a.kills, 0);
    if (teamKills >= MODES[this.setup.mode].target) this.finish(shooter.team);
    this.sync();
  }

  private feedbackHit(): void {
    sounds.hit();
    useGame.setState((s) => ({ hits: s.hits + 1 }));
  }

  private feedbackHurt(hp: number): void {
    sounds.hurt();
    useGame.setState((s) => ({ hp, hurts: s.hurts + 1 }));
  }

  private finish(team: number): void {
    this.winner = team;
    if (this.actor(this.setup.myId)?.team === team) sounds.win();
    else sounds.lose();
    useGame.setState({ winner: team });
  }

  private showShot(by: number, ends: Vec3[]): void {
    const shooter = this.actor(by);
    if (!shooter) return;
    const mine = by === this.setup.myId;
    // Guests already drew their own bolts.
    if (mine && !this.host) return;
    const muzzle = mine ? viewMuzzle(this.pose, this.gun.spec) : worldMuzzle(shooter.view);
    for (const end of ends) this.tracers.push(makeTracer(muzzle, end, this.colour(shooter.team), this.time));
    if (mine) return;
    shooter.lastShotAt = this.time;
    const distance = Math.hypot(shooter.x - this.pose.x, shooter.z - this.pose.z);
    sounds.shot(shooter.gun, Math.max(0.1, 1 - distance / 30) * 0.7);
  }

  private place(id: number, pose: Pose): void {
    const a = this.actor(id);
    if (!a) return;
    const spot = { x: pose.x, z: pose.z, yaw: pose.yaw, pitch: 0 };
    Object.assign(a, spot);
    a.view = { ...spot };
    if (id === this.setup.myId) {
      this.pose = { ...spot };
      this.gun.refill();
    }
    const bot = this.bots.get(id);
    if (bot) Object.assign(bot, { x: spot.x, z: spot.z, target: null });
  }

  private tickRespawn(a: Actor, dt: number): void {
    a.respawnIn -= dt;
    if (a.respawnIn > 0) return;
    a.hp = MAX_HP;
    // Pick the corner farthest from the nearest opponent.
    const enemies = this.actors.filter((o) => o.team !== a.team && o.hp > 0);
    const score = (p: Pose): number => Math.min(...enemies.map((o) => Math.hypot(o.x - p.x, o.z - p.z)), 999);
    const best = [...this.arena.spawns].sort((p, q) => score(q) - score(p))[0] as Pose;
    this.place(a.id, best);
    this.transport.broadcast({ k: "spawn", id: a.id, ...best, pitch: 0 });
    if (a.id === this.setup.myId) useGame.setState({ hp: MAX_HP });
    this.sync();
  }

  private tickBot(a: Actor, dt: number): void {
    const bot = this.bots.get(a.id);
    if (!bot) return;
    bot.gun.tick(dt);
    const target = this.actors
      .filter((o) => o.team !== a.team && o.hp > 0)
      .sort((p, q) => Math.hypot(p.x - a.x, p.z - a.z) - Math.hypot(q.x - a.x, q.z - a.z))[0];
    if (!target) return;
    const distance = Math.hypot(target.x - a.x, target.z - a.z);
    const visible = sees(this.arena, a, target);
    bot.moving = false;
    if (!visible || distance > 9) {
      const field = distanceField(this.arena, cellIndex(this.arena, target.x, target.z));
      follow(this.arena, bot, target, field, MOVE_SPEED * 0.5 * dt);
    }
    bot.reaction = visible ? bot.reaction - dt : 0.6;
    if (bot.gun.ammo === 0) bot.gun.reload();
    a.x = bot.x;
    a.z = bot.z;
    if (!visible) {
      a.yaw = bot.yaw + Math.PI;
      return;
    }
    a.yaw = Math.atan2(a.x - target.x, a.z - target.z);
    if (bot.reaction > 0 || !bot.gun.fire()) return;
    const aim: Pose = {
      x: a.x,
      z: a.z,
      yaw: a.yaw + (Math.random() - 0.5) * 0.12,
      pitch: Math.atan2(1.1 - EYE_HEIGHT, distance) + (Math.random() - 0.5) * 0.08,
    };
    this.resolve(a, spreadDirections(aim, bot.gun.spec));
  }

  private smooth(a: Actor, dt: number): void {
    const blend = Math.min(1, dt * 16);
    const dx = a.x - a.view.x;
    const dz = a.z - a.view.z;
    if (Math.hypot(dx, dz) > 0.04) a.movedAt = this.time;
    a.view.x += dx * blend;
    a.view.z += dz * blend;
    a.view.yaw += Math.atan2(Math.sin(a.yaw - a.view.yaw), Math.cos(a.yaw - a.view.yaw)) * blend;
    a.view.pitch += (a.pitch - a.view.pitch) * blend;
  }

  private snapshot(): PlayerState[] {
    return this.actors.map(({ view: _view, respawnIn: _r, lastShotAt: _l, movedAt: _m, ...state }) => ({ ...state }));
  }

  private sync(): void {
    if (!this.host) return;
    const rows = this.actors.map((a): PlayerRow => [a.id, a.x, a.z, a.yaw, a.pitch, a.hp, a.kills, a.deaths]);
    this.transport.broadcast({ k: "state", rows, winner: this.winner });
    this.publishBoard();
  }

  private publishBoard(): void {
    const board = useGame.getState().board;
    const changed = this.actors.some((a, i) => {
      const old = board[i];
      return !old || old.hp !== a.hp || old.kills !== a.kills || old.deaths !== a.deaths || old.bot !== a.bot;
    });
    if (changed) useGame.setState({ board: this.snapshot() });
  }

  private applyState(rows: PlayerRow[], winner: number | null): void {
    for (const [id, x, z, yaw, pitch, hp, kills, deaths] of rows) {
      const a = this.actor(id);
      if (!a) continue;
      if (id === this.setup.myId) {
        if (hp < a.hp) this.feedbackHurt(hp);
        else if (hp !== a.hp) useGame.setState({ hp });
        if (kills > a.kills) sounds.hit();
      } else {
        if (hp < a.hp) useGame.setState((s) => ({ hits: s.hits + 1 }));
        Object.assign(a, { x, z, yaw, pitch });
      }
      Object.assign(a, { hp, kills, deaths });
    }
    if (winner !== this.winner) {
      this.winner = winner;
      if (winner !== null) this.finish(winner);
      else useGame.setState({ winner: null });
    }
    this.publishBoard();
  }
}
