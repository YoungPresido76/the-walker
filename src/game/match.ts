import { rayPlayer, rayWorld, type Arena } from "./arena";
import { DAMAGE, FIRE_INTERVAL, MAX_HP, RESPAWN_SECONDS, SCORE_TO_WIN } from "./constants";
import type { MatchSnapshot, PlayerIndex, Pose, Vec3 } from "./types";

export interface ShotResult {
  distance: number;
  changed: boolean;
}

export const otherPlayer = (player: PlayerIndex): PlayerIndex => (player === 0 ? 1 : 0);

/** Rules that only the host runs, so both devices always agree on the score. */
export class Match {
  private hp: [number, number] = [MAX_HP, MAX_HP];
  private score: [number, number] = [0, 0];
  private winner: PlayerIndex | null = null;
  private respawnIn: [number, number] = [0, 0];
  private lastShot: [number, number] = [-Infinity, -Infinity];

  constructor(private arena: Arena) {}

  snapshot(): MatchSnapshot {
    return { hp: [this.hp[0], this.hp[1]], score: [this.score[0], this.score[1]], winner: this.winner };
  }

  shoot(shooter: PlayerIndex, origin: Vec3, dir: Vec3, target: Pose, now: number): ShotResult | null {
    if (this.winner !== null || this.hp[shooter] <= 0) return null;
    // Half the interval of slack absorbs network jitter.
    if (now - this.lastShot[shooter] < FIRE_INTERVAL * 0.5) return null;
    this.lastShot[shooter] = now;

    const victim = otherPlayer(shooter);
    const wall = rayWorld(this.arena, origin, dir);
    const body = this.hp[victim] > 0 ? rayPlayer(origin, dir, target) : null;
    if (body === null || body >= wall) return { distance: wall, changed: false };

    this.hp[victim] = Math.max(0, this.hp[victim] - DAMAGE);
    if (this.hp[victim] === 0) {
      this.score[shooter] += 1;
      this.respawnIn[victim] = RESPAWN_SECONDS;
      if (this.score[shooter] >= SCORE_TO_WIN) this.winner = shooter;
    }
    return { distance: body, changed: true };
  }

  /** Returns the players that respawn during this step. */
  tick(dt: number): PlayerIndex[] {
    const revived: PlayerIndex[] = [];
    if (this.winner !== null) return revived;
    for (const p of [0, 1] as const) {
      if (this.hp[p] > 0) continue;
      this.respawnIn[p] -= dt;
      if (this.respawnIn[p] <= 0) {
        this.hp[p] = MAX_HP;
        revived.push(p);
      }
    }
    return revived;
  }

  /** Picks the spawn farthest from the opponent. */
  spawnAwayFrom(opponent: Pose): number {
    let best = 0;
    let bestDistance = -1;
    this.arena.spawns.forEach((s, i) => {
      const distance = Math.hypot(s.x - opponent.x, s.z - opponent.z);
      if (distance > bestDistance) {
        best = i;
        bestDistance = distance;
      }
    });
    return best;
  }

  reset(arena: Arena): void {
    this.arena = arena;
    this.hp = [MAX_HP, MAX_HP];
    this.score = [0, 0];
    this.winner = null;
    this.respawnIn = [0, 0];
    this.lastShot = [-Infinity, -Infinity];
  }
}
