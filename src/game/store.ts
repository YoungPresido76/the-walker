import { create } from "zustand";
import { MAX_HP } from "./constants";
import type { EnemyRef, MatchSnapshot, Mode, PlayerIndex } from "./types";

export type Screen = "menu" | "host" | "join" | "playing";

export interface GameState extends MatchSnapshot {
  screen: Screen;
  me: PlayerIndex;
  /** Both devices build the maze from this. */
  seed: number;
  error: string | null;
  mode: Mode;
  /** True once the 3D models have loaded. */
  ready: boolean;
  wave: number;
  enemies: EnemyRef[];
  hits: number;
}

export const initialState: GameState = {
  screen: "menu",
  me: 0,
  seed: 0,
  error: null,
  mode: "duel",
  ready: false,
  wave: 1,
  enemies: [],
  hits: 0,
  hp: [MAX_HP, MAX_HP],
  score: [0, 0],
  winner: null,
};

export const useGame = create<GameState>()(() => initialState);
