import { useState, type JSX } from "react";
import { MAX_HP, PLAYER_COLORS } from "../game/constants";
import { getSession, leave } from "../game/controller";
import { useGame } from "../game/store";
import { TouchControls } from "./TouchControls";

export function Hud(): JSX.Element {
  const me = useGame((s) => s.me);
  const hp = useGame((s) => s.hp);
  const score = useGame((s) => s.score);
  const winner = useGame((s) => s.winner);
  const [touch] = useState(() => window.matchMedia("(pointer: coarse)").matches);
  const enemy = me === 0 ? 1 : 0;

  return (
    <>
      <img
        src={`${import.meta.env.BASE_URL}assets/ui/crosshair.png`}
        alt=""
        className="pointer-events-none absolute left-1/2 top-1/2 h-10 w-10 -translate-x-1/2 -translate-y-1/2"
      />
      {touch && winner === null && <TouchControls />}

      <div className="pointer-events-none absolute inset-x-0 top-3 flex items-center justify-center gap-4 text-3xl font-bold">
        <span style={{ color: PLAYER_COLORS[me] }}>You {score[me]}</span>
        <span className="text-slate-500">:</span>
        <span style={{ color: PLAYER_COLORS[enemy] }}>{score[enemy]} Rival</span>
      </div>

      <div className="pointer-events-none absolute left-1/2 top-14 h-2 w-48 -translate-x-1/2 bg-white/15">
        <div className="h-full" style={{ width: `${(hp[me] / MAX_HP) * 100}%`, background: PLAYER_COLORS[me] }} />
      </div>

      <button type="button" className="absolute right-3 top-3 border border-slate-500 bg-black/40 px-3 py-1 text-sm" onClick={() => leave()}>
        Leave
      </button>

      {!touch && winner === null && (
        <p className="pointer-events-none absolute bottom-4 inset-x-0 text-center text-sm text-slate-400">
          Click to aim · Esc releases the mouse
        </p>
      )}

      {hp[me] <= 0 && winner === null && (
        <p className="pointer-events-none absolute inset-x-0 top-1/3 text-center text-3xl font-bold text-rose-300">
          Down. Respawning…
        </p>
      )}

      {winner !== null && (
        <div className="absolute inset-0 grid place-content-center justify-items-center gap-4 bg-black/70">
          <h2 className="text-5xl font-bold uppercase">{winner === me ? "Victory" : "Defeat"}</h2>
          <button type="button" className="border border-cyan-300 px-6 py-3 uppercase" onClick={() => getSession()?.rematch()}>
            Rematch
          </button>
        </div>
      )}
    </>
  );
}
