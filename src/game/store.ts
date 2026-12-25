import { create } from "zustand";
import { CHARACTERS, GUNS, MAPS, MAX_HP } from "./config";
import type { CharacterId, EnemyRef, GunId, LobbyPlayer, MapId, Mode, NetKind, PlayerState } from "./types";

export type Screen = "intro" | "home" | "loadout" | "setup" | "join" | "lobby" | "playing";

export interface MatchState {
  hp: number;
  ammo: number;
  reloading: boolean;
  /** Winning team, or null while the match runs. In AI mode 0 means survived. */
  winner: number | null;
  board: PlayerState[];
  wave: number;
  enemies: EnemyRef[];
  /** Counters that restart the HUD animations. */
  hits: number;
  hurts: number;
}

export interface GameState extends MatchState {
  screen: Screen;
  character: CharacterId;
  gun: GunId;
  mode: Mode;
  map: MapId;
  net: NetKind;
  fillBots: boolean;
  isHost: boolean;
  myId: number;
  roster: LobbyPlayer[];
  roomCode: string | null;
  seed: number;
  /** True once the 3D models have loaded. */
  ready: boolean;
  error: string | null;
}

export const freshMatch = (): MatchState => ({
  hp: MAX_HP,
  ammo: 0,
  reloading: false,
  winner: null,
  board: [],
  wave: 1,
  enemies: [],
  hits: 0,
  hurts: 0,
});

interface Loadout {
  character: CharacterId;
  gun: GunId;
}

const STORAGE_KEY = "walker-loadout";

function savedLoadout(): Loadout {
  const fallback: Loadout = { character: "nova", gun: "rifle" };
  try {
    const value: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (typeof value !== "object" || value === null) return fallback;
    const { character, gun } = value as Record<string, unknown>;
    return {
      character: typeof character === "string" && character in CHARACTERS ? (character as CharacterId) : fallback.character,
      gun: typeof gun === "string" && gun in GUNS ? (gun as GunId) : fallback.gun,
    };
  } catch {
    return fallback;
  }
}

export function saveLoadout(loadout: Loadout): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(loadout));
  } catch {
    // Private windows may refuse storage.
  }
}

const firstMap: MapId = "neon";

export const useGame = create<GameState>()(() => ({
  ...freshMatch(),
  ...savedLoadout(),
  screen: "intro",
  mode: "solo",
  map: firstMap in MAPS ? firstMap : "neon",
  net: "online",
  fillBots: true,
  isHost: true,
  myId: 0,
  roster: [],
  roomCode: null,
  seed: 1,
  ready: false,
  error: null,
}));
