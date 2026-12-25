import type { CharacterId, GunId, MapId, Mode, VersusMode } from "./types";

export const PLAYER_RADIUS = 0.45;
export const PLAYER_HEIGHT = 1.8;
export const EYE_HEIGHT = 1.55;
export const MOVE_SPEED = 7;
export const MAX_HP = 100;
export const RESPAWN_SECONDS = 3;
export const SHOT_RANGE = 80;
export const BOLT_SPEED = 60;
export const WAVES = 5;
export const MOUSE_SENSITIVITY = 0.0023;
export const TOUCH_SENSITIVITY = 0.006;
export const PITCH_LIMIT = 1.45;
export const TEAM_COLORS = ["#38e8ff", "#ff4fa3", "#8dff6a", "#ffc14d"] as const;

export interface GunSpec {
  name: string;
  blurb: string;
  file: string;
  damage: number;
  pellets: number;
  spread: number;
  interval: number;
  magazine: number;
  reload: number;
  /** First-person model scale and the model's own bounds along Z. */
  scale: number;
  centreZ: number;
  muzzleZ: number;
  muzzleY: number;
}

export const GUNS: Record<GunId, GunSpec> = {
  pistol: { name: "Sidearm", blurb: "Accurate and quick to reload", file: "blaster-c", damage: 24, pellets: 1, spread: 0.006, interval: 0.3, magazine: 12, reload: 1, scale: 0.3, centreZ: 0, muzzleZ: -0.238, muzzleY: 0.03 },
  rifle: { name: "Pulse Rifle", blurb: "Fast automatic fire", file: "blaster-d", damage: 13, pellets: 1, spread: 0.018, interval: 0.11, magazine: 30, reload: 1.6, scale: 0.24, centreZ: 0, muzzleZ: -0.454, muzzleY: 0.055 },
  scatter: { name: "Scatter", blurb: "Deadly up close", file: "blaster-b", damage: 10, pellets: 7, spread: 0.075, interval: 0.75, magazine: 6, reload: 1.8, scale: 0.34, centreZ: -0.05, muzzleZ: -0.26, muzzleY: 0.02 },
  sniper: { name: "Longshot", blurb: "Heavy hits, slow fire", file: "blaster-e", damage: 75, pellets: 1, spread: 0, interval: 1.1, magazine: 4, reload: 2.2, scale: 0.19, centreZ: 0.69, muzzleZ: 0, muzzleY: 0.02 },
};

export interface CharacterSpec {
  name: string;
  body: "medium" | "large" | "small" | "feminine";
  skin: string;
}

export const CHARACTERS: Record<CharacterId, CharacterSpec> = {
  nova: { name: "Nova", body: "feminine", skin: "cyborg" },
  ranger: { name: "Ranger", body: "large", skin: "adventurer" },
  rogue: { name: "Rogue", body: "medium", skin: "criminal-masculine" },
  bolt: { name: "Bolt", body: "small", skin: "skater-masculine" },
  vex: { name: "Vex", body: "feminine", skin: "skater-feminine" },
};

export interface MapSpec {
  name: string;
  blurb: string;
  size: number;
  loops: number;
  /** Radius in cells of the open hall in the middle, or 0 for none. */
  plaza: number;
  wall: "blue" | "yellow" | "green";
  floor: string;
  grid: string;
  sky: string;
  glow: string;
}

export const MAPS: Record<MapId, MapSpec> = {
  neon: { name: "Neon Grid", blurb: "Balanced corridors", size: 9, loops: 0.18, plaza: 0, wall: "blue", floor: "#111a36", grid: "#2f6bff", sky: "#070a18", glow: "#38e8ff" },
  reactor: { name: "Reactor", blurb: "Open core, many routes", size: 9, loops: 0.28, plaza: 1, wall: "yellow", floor: "#21170d", grid: "#ff9d2e", sky: "#160c06", glow: "#ffb13d" },
  verdant: { name: "Deep Vault", blurb: "Large and twisting", size: 11, loops: 0.1, plaza: 0, wall: "green", floor: "#0b1f19", grid: "#2bd99a", sky: "#04130e", glow: "#5dffb0" },
};

export interface ModeSpec {
  name: string;
  blurb: string;
  players: number;
  target: number;
}

export const MODES: Record<VersusMode, ModeSpec> = {
  duel: { name: "1v1 Duel", blurb: "First to 7", players: 2, target: 7 },
  teams: { name: "2v2 Teams", blurb: "First team to 15", players: 4, target: 15 },
  ffa: { name: "Free for all", blurb: "First to 10, up to 4", players: 4, target: 10 },
};

export const modeName = (mode: Mode): string => (mode === "solo" ? "AI survival" : MODES[mode].name);

/** Object.keys with the key type kept. */
export const keysOf = <K extends string>(record: Record<K, unknown>): K[] => Object.keys(record) as K[];
