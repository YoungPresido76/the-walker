import type { CSSProperties, JSX } from "react";
import { sounds } from "../game/audio";
import { CHARACTERS, GUNS } from "../game/config";
import { startSolo } from "../game/controller";
import { useGame, type Screen } from "../game/store";
import { requestLandscape } from "../platform";

const frame: CSSProperties = { borderImageSource: `url(${import.meta.env.BASE_URL}assets/ui/frame.png)` };

function Tile({ title, blurb, onClick }: { title: string; blurb: string; onClick: () => void }): JSX.Element {
  return (
    <button
      type="button"
      className="frame text-left"
      style={frame}
      onClick={() => {
        sounds.click();
        void requestLandscape();
        onClick();
      }}
    >
      <span className="block text-xl font-bold uppercase leading-tight">{title}</span>
      <span className="block text-sm text-slate-300">{blurb}</span>
    </button>
  );
}

export function Home(): JSX.Element {
  const error = useGame((s) => s.error);
  const character = useGame((s) => s.character);
  const gun = useGame((s) => s.gun);
  const go = (screen: Screen): void => useGame.setState({ screen, error: null });

  return (
    <div className="mx-auto grid min-h-full max-w-4xl content-center items-center gap-4 p-4 landscape:grid-cols-[1fr_1.2fr]">
      <header>
        <h1 className="title">The Walker</h1>
        <p className="text-slate-300">
          {CHARACTERS[character].name} · {GUNS[gun].name}
        </p>
        {error && (
          <p role="alert" className="mt-2 text-rose-300">
            {error}
          </p>
        )}
      </header>
      <div className="grid grid-cols-2 gap-2">
        <Tile
          title="AI mode"
          blurb="Survive 5 waves"
          onClick={() => {
            useGame.setState({ mode: "solo", screen: "setup", error: null });
          }}
        />
        <Tile title="Loadout" blurb="Character and gun" onClick={() => go("loadout")} />
        <Tile
          title="Host match"
          blurb="1v1, 2v2, free for all"
          onClick={() => {
            useGame.setState({ mode: "duel", screen: "setup", error: null });
          }}
        />
        <Tile title="Join match" blurb="Room code or QR" onClick={() => go("join")} />
        <button type="button" className="col-span-2 text-sm text-slate-400 underline" onClick={startSolo}>
          Quick start: fight robots now
        </button>
      </div>
    </div>
  );
}
