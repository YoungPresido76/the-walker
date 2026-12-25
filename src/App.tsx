import { useEffect, type JSX } from "react";
import { getGame } from "./game/controller";
import { useGame, type Screen } from "./game/store";
import { GameScene } from "./scene/GameScene";
import { MenuScene } from "./scene/MenuScene";
import { Home } from "./ui/Home";
import { Hud } from "./ui/Hud";
import { Intro } from "./ui/Intro";
import { Join } from "./ui/Join";
import { Loadout } from "./ui/Loadout";
import { Lobby } from "./ui/Lobby";
import { Setup } from "./ui/Setup";

const SCREENS: Record<Exclude<Screen, "playing">, () => JSX.Element> = {
  intro: Intro,
  home: Home,
  loadout: Loadout,
  setup: Setup,
  join: Join,
  lobby: Lobby,
};

function Match(): JSX.Element {
  const winner = useGame((s) => s.winner);

  useEffect(() => getGame()?.input.attach(), []);
  useEffect(() => {
    if (winner !== null && document.pointerLockElement) document.exitPointerLock();
  }, [winner]);

  const lockPointer = (target: HTMLElement): void => {
    if (winner === null && window.matchMedia("(pointer: fine)").matches) void target.requestPointerLock();
  };

  return (
    <main className="game-root relative h-full w-full">
      <div className="h-full w-full" onClick={(e) => lockPointer(e.currentTarget)}>
        <GameScene />
      </div>
      <Hud />
    </main>
  );
}

export function App(): JSX.Element {
  const screen = useGame((s) => s.screen);
  if (screen === "playing") return <Match />;
  const Current = SCREENS[screen];
  return (
    <main className="relative h-full">
      <div className="absolute inset-0">
        <MenuScene />
      </div>
      <div className={`absolute inset-0 overflow-y-auto ${screen === "loadout" ? "" : "bg-slate-950/65"}`}>
        <Current />
      </div>
    </main>
  );
}
