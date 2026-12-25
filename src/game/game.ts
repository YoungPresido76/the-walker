import type { Arena } from "./arena";
import type { Gun } from "./gun";
import type { GameInput } from "./input";
import type { Pose, Tracer } from "./types";

/** What the renderer and HUD need from any game mode. */
export interface Game {
  readonly input: GameInput;
  readonly gun: Gun;
  arena: Arena;
  pose: Pose;
  tracers: Tracer[];
  time: number;
  /** Game time of the local player's last shot, for recoil. */
  lastShot: number;
  step(dt: number): void;
  restart(): void;
}
