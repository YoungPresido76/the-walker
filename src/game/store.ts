import { create } from "zustand";
import { MAX_HP } from "./constants";
import type { MatchSnapshot, PlayerIndex } from "./types";

export type Screen = "menu" | "host" | "join" | "playing";

export interface GameState extends MatchSnapshot {
  screen: Screen;
  me: PlayerIndex;
  /** Both devices build the maze from this. */
  seed: number;
  error: string | null;
}

export const initialState: GameState = {
  screen: "menu",
  me: 0,
  seed: 0,
  error: null,
  hp: [MAX_HP, MAX_HP],
  score: [0, 0],
  winner: null,
};

export const useGame = create<GameState>()(() => initialState);
