import { useEffect, type JSX } from "react";
import { getSession } from "./game/controller";
import { useGame } from "./game/store";
import { GameScene } from "./scene/GameScene";
import { Hud } from "./ui/Hud";
import { Menu } from "./ui/Menu";
import { Pairing } from "./ui/Pairing";

function Match(): JSX.Element {
  const winner = useGame((s) => s.winner);

  useEffect(() => getSession()?.input.attach(), []);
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
  return (
    <main
      className="screen h-full overflow-y-auto"
      style={{ backgroundImage: `url(${import.meta.env.BASE_URL}assets/ui/menu-bg.jpg)` }}
    >
      {screen === "menu" ? <Menu /> : <Pairing key={screen} role={screen} />}
    </main>
  );
}
