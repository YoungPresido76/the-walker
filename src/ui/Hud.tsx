import { useEffect, useState, type JSX } from "react";
import { GUNS, MAX_HP, MODES, TEAM_COLORS, WAVES } from "../game/config";
import { getGame, leave } from "../game/controller";
import { useGame } from "../game/store";
import { isTouch, requestLandscape } from "../platform";
import { Button } from "./shared";
import { TouchControls } from "./TouchControls";

function Scoreboard(): JSX.Element | null {
  const mode = useGame((s) => s.mode);
  const board = useGame((s) => s.board);
  const myId = useGame((s) => s.myId);
  if (mode === "solo") return null;

  const rows =
    mode === "teams"
      ? [0, 1].map((team) => ({
          key: team,
          team,
          label: board.find((p) => p.id === myId)?.team === team ? "Your team" : "Enemy team",
          kills: board.filter((p) => p.team === team).reduce((sum, p) => sum + p.kills, 0),
        }))
      : [...board]
          .sort((a, b) => b.kills - a.kills)
          .map((p) => ({ key: p.id, team: p.team, label: p.id === myId ? "You" : p.name, kills: p.kills }));

  return (
    <div className="flex gap-3 text-lg font-bold">
      {rows.map((row) => (
        <span key={row.key} style={{ color: TEAM_COLORS[row.team % TEAM_COLORS.length] }}>
          {row.label} {row.kills}
        </span>
      ))}
      <span className="text-slate-400">/ {MODES[mode].target}</span>
    </div>
  );
}

export function Hud(): JSX.Element {
  const mode = useGame((s) => s.mode);
  const ready = useGame((s) => s.ready);
  const hp = useGame((s) => s.hp);
  const ammo = useGame((s) => s.ammo);
  const reloading = useGame((s) => s.reloading);
  const winner = useGame((s) => s.winner);
  const wave = useGame((s) => s.wave);
  const enemiesLeft = useGame((s) => s.enemies.length);
  const hits = useGame((s) => s.hits);
  const hurts = useGame((s) => s.hurts);
  const isHost = useGame((s) => s.isHost);
  const myId = useGame((s) => s.myId);
  const board = useGame((s) => s.board);
  const loadoutGun = useGame((s) => s.gun);
  const [touch] = useState(isTouch);
  const [locked, setLocked] = useState(false);
  const me = board.find((p) => p.id === myId);
  const gun = GUNS[mode === "solo" ? loadoutGun : (me?.gun ?? loadoutGun)];
  const myTeam = mode === "solo" ? 0 : (me?.team ?? 0);

  useEffect(() => {
    const update = (): void => setLocked(document.pointerLockElement !== null);
    update();
    document.addEventListener("pointerlockchange", update);
    return () => document.removeEventListener("pointerlockchange", update);
  }, []);

  return (
    <>
      {hurts > 0 && <div key={`hurt${hurts}`} className="hurt" />}
      <img
        src={`${import.meta.env.BASE_URL}assets/ui/crosshair.png`}
        alt=""
        className="pointer-events-none absolute left-1/2 top-1/2 h-9 w-9 -translate-x-1/2 -translate-y-1/2"
      />
      {hits > 0 && (
        <div key={`hit${hits}`} className="hitmarker">
          ✕
        </div>
      )}
      {touch && winner === null && <TouchControls />}

      <div className="pointer-events-none absolute inset-x-0 top-2 flex justify-center">
        {mode === "solo" ? (
          <span className="text-xl font-bold">
            Wave {wave}/{WAVES} · {enemiesLeft} hostile
          </span>
        ) : (
          <Scoreboard />
        )}
      </div>

      <div className="pointer-events-none absolute left-3 top-9">
        <div className="h-3 w-40 border border-slate-500 bg-black/50">
          <div
            className="h-full transition-[width]"
            style={{ width: `${(hp / MAX_HP) * 100}%`, background: hp > 30 ? "#5dffb0" : "#ff5a6e" }}
          />
        </div>
        <span className="text-sm font-bold">{hp} HP</span>
      </div>

      <div className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 text-center">
        <p className="text-3xl font-bold leading-none">
          {reloading ? <span className="animate-pulse text-amber-300">Reloading</span> : ammo}
          {!reloading && <span className="text-lg text-slate-400"> / {gun.magazine}</span>}
        </p>
        <p className="text-xs uppercase tracking-widest text-slate-400">
          {gun.name}
          {!touch && " · R to reload"}
        </p>
      </div>

      <button type="button" className="absolute right-3 top-9 border border-slate-500 bg-black/40 px-3 py-1 text-sm" onClick={() => leave()}>
        Leave
      </button>

      {!ready && <p className="absolute inset-0 grid place-content-center bg-slate-950 text-2xl">Loading…</p>}

      {ready && !touch && !locked && winner === null && (
        <p className="pointer-events-none absolute inset-x-0 bottom-20 text-center text-xl">
          Click to {mode === "solo" ? "start" : "aim"} · Esc releases the mouse
        </p>
      )}

      {mode !== "solo" && hp <= 0 && winner === null && (
        <p className="pointer-events-none absolute inset-x-0 top-1/3 text-center text-3xl font-bold text-rose-300">
          Down. Respawning…
        </p>
      )}

      {winner !== null && (
        <div className="absolute inset-0 grid place-content-center justify-items-center gap-3 bg-black/75 p-3">
          <h2 className="title">{winner === myTeam ? "Victory" : "Defeat"}</h2>
          {board.length > 0 && (
            <table className="text-left">
              <tbody>
                {[...board]
                  .sort((a, b) => b.kills - a.kills)
                  .map((p) => (
                    <tr key={p.id} style={{ color: TEAM_COLORS[p.team % TEAM_COLORS.length] }}>
                      <td className="pr-6">{p.id === myId ? "You" : p.name}</td>
                      <td className="pr-4">{p.kills} kills</td>
                      <td>{p.deaths} deaths</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}
          {mode === "solo" || isHost ? (
            <Button onClick={() => getGame()?.restart()}>Play again</Button>
          ) : (
            <p className="text-slate-400">The host can start a rematch.</p>
          )}
          <Button tone="plain" onClick={() => leave()}>
            Main menu
          </Button>
        </div>
      )}

      {touch && (
        <div className="rotate-notice">
          <p className="text-2xl font-bold">Turn your phone sideways</p>
          <Button onClick={() => void requestLandscape()}>Go fullscreen</Button>
          <button type="button" className="text-slate-400 underline" onClick={() => leave()}>
            Leave
          </button>
        </div>
      )}
    </>
  );
}
