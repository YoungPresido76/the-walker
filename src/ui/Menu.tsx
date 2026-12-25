import type { CSSProperties, JSX } from "react";
import { startSolo } from "../game/controller";
import { useGame } from "../game/store";
import { requestLandscape } from "../platform";

const frame: CSSProperties = {
  borderImageSource: `url(${import.meta.env.BASE_URL}assets/ui/frame.png)`,
};

export function Menu(): JSX.Element {
  const error = useGame((s) => s.error);
  const go = (screen: "host" | "join"): void => {
    void requestLandscape();
    useGame.setState({ screen, error: null });
  };
  const solo = (): void => {
    void requestLandscape();
    startSolo();
  };

  return (
    <div className="mx-auto grid min-h-full max-w-3xl content-center gap-4 p-4 sm:gap-6">
      <header>
        <p className="text-sm uppercase tracking-[0.4em] text-pink-400">Maze shooter</p>
        <h1 className="text-5xl font-bold uppercase tracking-wider text-cyan-200 sm:text-7xl">The Walker</h1>
        <p className="mt-2 text-slate-300">Fight robots alone, or duel a friend on the same Wi-Fi or hotspot.</p>
      </header>
      <div className="grid gap-3 sm:grid-cols-3">
        <button type="button" onClick={solo} className="frame bg-emerald-400/10 p-4 text-left hover:bg-emerald-400/20" style={frame}>
          <span className="block text-2xl font-bold uppercase">AI mode</span>
          <span className="text-slate-400">Survive 5 waves</span>
        </button>
        <button type="button" onClick={() => go("host")} className="frame bg-cyan-400/10 p-4 text-left hover:bg-cyan-400/20" style={frame}>
          <span className="block text-2xl font-bold uppercase">Host</span>
          <span className="text-slate-400">Create a match code</span>
        </button>
        <button type="button" onClick={() => go("join")} className="frame bg-pink-400/10 p-4 text-left hover:bg-pink-400/20" style={frame}>
          <span className="block text-2xl font-bold uppercase">Join</span>
          <span className="text-slate-400">Scan a rival's code</span>
        </button>
      </div>
      <p className="text-sm text-slate-500">
        Computer: WASD to move, mouse to aim, click or Space to fire. Phone: left stick to move, drag the right side to aim.
      </p>
      {error && <p role="alert" className="text-rose-300">{error}</p>}
    </div>
  );
}
