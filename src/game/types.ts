export type PlayerIndex = 0 | 1;
export type Vec3 = [number, number, number];

export interface Pose {
  x: number;
  z: number;
  yaw: number;
  pitch: number;
}

export interface MatchSnapshot {
  hp: [number, number];
  score: [number, number];
  winner: PlayerIndex | null;
}

export interface Tracer {
  from: Vec3;
  to: Vec3;
  by: PlayerIndex;
  born: number;
}

export type Message =
  | ({ k: "pose"; seq: number } & Pose)
  | { k: "fire"; origin: Vec3; dir: Vec3 }
  | { k: "tracer"; from: Vec3; to: Vec3 }
  | ({ k: "snapshot" } & MatchSnapshot)
  | { k: "spawn"; player: PlayerIndex; spawn: number }
  | { k: "rematch" }
  | { k: "maze"; seed: number };

export type Mode = "duel" | "solo";
export type EnemyKind = "drone" | "walker" | "heavy";

export interface EnemyRef {
  id: number;
  kind: EnemyKind;
}
