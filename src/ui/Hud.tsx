import { useEffect, useState, type JSX } from "react";
import { MAX_HP, PLAYER_COLORS, WAVES } from "../game/constants";
import { getGame, leave } from "../game/controller";
import { useGame } from "../game/store";
import { isTouch, requestLandscape } from "../platform";
import { TouchControls } from "./TouchControls";

export function Hud(): JSX.Element {
  const me = useGame((s) => s.me);
  const mode = useGame((s) => s.mode);
  const ready = useGame((s) => s.ready);
  const hp = useGame((s) => s.hp);
  const score = useGame((s) => s.score);
  const winner = useGame((s) => s.winner);
  const wave = useGame((s) => s.wave);
  const enemiesLeft = useGame((s) => s.enemies.length);
  const hits = useGame((s) => s.hits);
  const [touch] = useState(isTouch);
  const [locked, setLocked] = useState(false);
  const enemy = me === 0 ? 1 : 0;
  // Changes whenever one of your shots lands.
  const hitKey = mode === "solo" ? hits : hp[enemy];
  const hasHit = mode === "solo" ? hits > 0 : hp[enemy] < MAX_HP;

  useEffect(() => {
    const update = (): void => setLocked(document.pointerLockElement !== null);
    update();
    document.addEventListener("pointerlockchange", update);
    return () => document.removeEventListener("pointerlockchange", update);
  }, []);

  return (
    <>
      {hp[me] < MAX_HP && <div key={hp[me]} className="hurt" />}
      <img
        src={`${import.meta.env.BASE_URL}assets/ui/crosshair.png`}
        alt=""
        className="pointer-events-none absolute left-1/2 top-1/2 h-10 w-10 -translate-x-1/2 -translate-y-1/2"
      />
      {hasHit && <div key={hitKey} className="hitmarker">✕</div>}
      {touch && winner === null && <TouchControls />}

      <div className="pointer-events-none absolute inset-x-0 top-2 flex items-center justify-center gap-4 text-2xl font-bold">
        {mode === "solo" ? (
          <span>
            Wave {wave}/{WAVES} · {enemiesLeft} hostile
          </span>
        ) : (
          <>
            <span style={{ color: PLAYER_COLORS[me] }}>You {score[me]}</span>
            <span className="text-slate-500">:</span>
            <span style={{ color: PLAYER_COLORS[enemy] }}>{score[enemy]} Rival</span>
          </>
        )}
      </div>

      <div className="pointer-events-none absolute left-3 top-3 h-3 w-40 border border-slate-500 bg-black/50">
        <div className="h-full" style={{ width: `${(hp[me] / MAX_HP) * 100}%`, background: PLAYER_COLORS[me] }} />
      </div>

      <button type="button" className="absolute right-3 top-3 border border-slate-500 bg-black/40 px-3 py-1 text-sm" onClick={() => leave()}>
        Leave
      </button>

      {!ready && <p className="absolute inset-0 grid place-content-center text-2xl">Loading…</p>}

      {ready && !touch && !locked && winner === null && (
        <p className="pointer-events-none absolute inset-x-0 bottom-8 text-center text-xl">
          Click to {mode === "solo" ? "start" : "aim"} · Esc releases the mouse
        </p>
      )}

      {mode === "duel" && hp[me] <= 0 && winner === null && (
        <p className="pointer-events-none absolute inset-x-0 top-1/3 text-center text-3xl font-bold text-rose-300">
          Down. Respawning…
        </p>
      )}

      {winner !== null && (
        <div className="absolute inset-0 grid place-content-center justify-items-center gap-4 bg-black/70">
          <h2 className="text-5xl font-bold uppercase">{winner === me ? "Victory" : "Defeat"}</h2>
          <button type="button" className="border border-cyan-300 px-6 py-3 uppercase" onClick={() => getGame()?.restart()}>
            {mode === "solo" ? "Play again" : "Rematch"}
          </button>
        </div>
      )}

      {touch && (
        <div className="rotate-notice">
          <p className="text-2xl font-bold">Turn your phone sideways</p>
          <button type="button" className="border border-cyan-300 px-6 py-3 uppercase" onClick={() => void requestLandscape()}>
            Go fullscreen
          </button>
          <button type="button" className="text-slate-400 underline" onClick={() => leave()}>
            Leave
          </button>
        </div>
      )}
    </>
  );
}
