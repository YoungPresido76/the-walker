import type { PeerLink } from "../net/peer";
import { buildArena, direction, moveWithCollision, pointAlong, rayWorld, type Arena } from "./arena";
import {
  EYE_HEIGHT,
  FIRE_INTERVAL,
  MOVE_SPEED,
  PITCH_LIMIT,
  POSE_INTERVAL,
  TRACER_SECONDS,
} from "./constants";
import { GameInput } from "./input";
import { Match, otherPlayer } from "./match";
import { useGame } from "./store";
import type { MatchSnapshot, Message, PlayerIndex, Pose, Tracer, Vec3 } from "./types";

/** Per-match simulation. Lives outside React so frames never trigger renders. */
export class Session {
  readonly input = new GameInput();
  readonly me: PlayerIndex;
  pose: Pose;
  /** Smoothed opponent pose used for drawing. */
  remote: Pose;
  tracers: Tracer[] = [];
  time = 0;

  private arena: Arena;
  private seed: number;
  private remoteTarget: Pose;
  private remoteSeq = -1;
  private seq = 0;
  private sincePose = 0;
  private cooldown = 0;
  private readonly match: Match | null;

  constructor(
    private readonly link: PeerLink,
    host: boolean,
    seed: number,
  ) {
    this.me = host ? 0 : 1;
    this.seed = seed;
    this.arena = buildArena(seed);
    this.match = host ? new Match(this.arena) : null;
    this.pose = { ...(this.arena.spawns[this.me] as Pose) };
    this.remote = { ...(this.arena.spawns[otherPlayer(this.me)] as Pose) };
    this.remoteTarget = { ...this.remote };
  }

  step(dt: number): void {
    this.time += dt;
    const input = this.input.sample();
    const state = useGame.getState();
    const alive = state.hp[this.me] > 0 && state.winner === null;

    this.pose.yaw += input.lookYaw;
    this.pose.pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, this.pose.pitch + input.lookPitch));

    if (alive) {
      const sin = Math.sin(this.pose.yaw);
      const cos = Math.cos(this.pose.yaw);
      const distance = MOVE_SPEED * dt;
      const next = moveWithCollision(
        this.arena,
        this.pose.x,
        this.pose.z,
        (input.moveX * cos - input.moveY * sin) * distance,
        (-input.moveX * sin - input.moveY * cos) * distance,
      );
      this.pose.x = next.x;
      this.pose.z = next.z;
    }

    this.cooldown = Math.max(0, this.cooldown - dt);
    if (alive && input.firing && this.cooldown === 0) {
      this.cooldown = FIRE_INTERVAL;
      this.fire();
    }

    this.smoothRemote(dt);

    this.sincePose += dt;
    if (this.sincePose >= POSE_INTERVAL) {
      this.sincePose = 0;
      this.seq += 1;
      this.link.sendFast({ k: "pose", seq: this.seq, ...this.pose });
    }

    if (this.match) {
      for (const player of this.match.tick(dt)) {
        const opponent = player === 0 ? this.remoteTarget : this.pose;
        const spawn = this.match.spawnAwayFrom(opponent);
        this.spawn(player, spawn);
        this.link.send({ k: "spawn", player, spawn });
        this.publish();
      }
    }

    this.tracers = this.tracers.filter((t) => this.time - t.born < TRACER_SECONDS);
  }

  receive(message: Message): void {
    switch (message.k) {
      case "pose":
        if (message.seq <= this.remoteSeq) return;
        this.remoteSeq = message.seq;
        this.remoteTarget = { x: message.x, z: message.z, yaw: message.yaw, pitch: message.pitch };
        return;
      case "fire":
        if (this.match) this.resolveShot(1, message.origin, message.dir, this.pose);
        return;
      case "tracer":
        this.addTracer(message.from, message.to, otherPlayer(this.me));
        return;
      case "snapshot":
        if (!this.match) useGame.setState({ hp: message.hp, score: message.score, winner: message.winner });
        return;
      case "spawn":
        if (!this.match) this.spawn(message.player, message.spawn);
        return;
      case "maze":
        if (!this.match) this.loadMaze(message.seed);
        return;
      case "rematch":
        if (this.match) this.rematch();
        return;
    }
  }

  rematch(): void {
    if (!this.match) {
      this.link.send({ k: "rematch" });
      return;
    }
    if (this.match.snapshot().winner === null) return;
    // A fresh maze for every rematch.
    this.loadMaze((this.seed + 1) >>> 0);
    this.link.send({ k: "maze", seed: this.seed });
    this.match.reset(this.arena);
    for (const player of [0, 1] as const) {
      this.spawn(player, player);
      this.link.send({ k: "spawn", player, spawn: player });
    }
    this.publish();
  }

  close(): void {
    this.link.close();
  }

  private fire(): void {
    const origin: Vec3 = [this.pose.x, EYE_HEIGHT, this.pose.z];
    const dir = direction(this.pose.yaw, this.pose.pitch);
    if (this.match) {
      this.resolveShot(0, origin, dir, this.remoteTarget);
    } else {
      this.addTracer(origin, pointAlong(origin, dir, rayWorld(this.arena, origin, dir)), this.me);
      this.link.send({ k: "fire", origin, dir });
    }
  }

  /** Host only. */
  private resolveShot(shooter: PlayerIndex, origin: Vec3, dir: Vec3, target: Pose): void {
    const result = this.match?.shoot(shooter, origin, dir, target, this.time);
    if (!result) return;
    const end = pointAlong(origin, dir, result.distance);
    this.addTracer(origin, end, shooter);
    if (shooter === 0) this.link.send({ k: "tracer", from: origin, to: end });
    if (result.changed) this.publish();
  }

  private publish(): void {
    if (!this.match) return;
    const snapshot: MatchSnapshot = this.match.snapshot();
    useGame.setState(snapshot);
    this.link.send({ k: "snapshot", ...snapshot });
  }

  private addTracer(from: Vec3, to: Vec3, by: PlayerIndex): void {
    // Start below the eye so your own bolt is visible.
    this.tracers.push({ from: [from[0], from[1] - 0.25, from[2]], to, by, born: this.time });
  }

  private loadMaze(seed: number): void {
    this.seed = seed;
    this.arena = buildArena(seed);
    useGame.setState({ seed });
  }

  private spawn(player: PlayerIndex, index: number): void {
    const point = this.arena.spawns[index];
    if (!point) return;
    if (player === this.me) {
      this.pose = { ...point };
    } else {
      this.remote = { ...point };
      this.remoteTarget = { ...point };
    }
  }

  private smoothRemote(dt: number): void {
    const blend = Math.min(1, dt * 18);
    const turn = Math.atan2(
      Math.sin(this.remoteTarget.yaw - this.remote.yaw),
      Math.cos(this.remoteTarget.yaw - this.remote.yaw),
    );
    this.remote.x += (this.remoteTarget.x - this.remote.x) * blend;
    this.remote.z += (this.remoteTarget.z - this.remote.z) * blend;
    this.remote.yaw += turn * blend;
    this.remote.pitch += (this.remoteTarget.pitch - this.remote.pitch) * blend;
  }
}
