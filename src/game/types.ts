export type Vec3 = [number, number, number];

export interface Pose {
  x: number;
  z: number;
  yaw: number;
  pitch: number;
}

export type Mode = "solo" | "duel" | "teams" | "ffa";
export type VersusMode = Exclude<Mode, "solo">;
export type NetKind = "online" | "lan";
export type MapId = "neon" | "reactor" | "verdant";
export type GunId = "pistol" | "rifle" | "scatter" | "sniper";
export type CharacterId = "nova" | "ranger" | "rogue" | "bolt" | "vex";
export type EnemyKind = "drone" | "walker" | "heavy";

export interface EnemyRef {
  id: number;
  kind: EnemyKind;
}

/** A player as listed in the lobby and at the start of a match. */
export interface LobbyPlayer {
  id: number;
  name: string;
  team: number;
  character: CharacterId;
  gun: GunId;
  bot: boolean;
}

export interface PlayerState extends LobbyPlayer, Pose {
  hp: number;
  kills: number;
  deaths: number;
}

export interface Tracer {
  from: Vec3;
  to: Vec3;
  color: string;
  born: number;
  life: number;
}
