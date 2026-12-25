import { useState, type JSX } from "react";
import { CHARACTERS, GUNS, MAPS, modeName, MODES, TEAM_COLORS } from "../game/config";
import { acceptLanReply, createLanOffer, leave, startMatch } from "../game/controller";
import { useGame } from "../game/store";
import { ReadCode, ShareCode } from "./Codes";
import { Button, describeError, Panel } from "./shared";

/** Local hosts add players one at a time: show a code, then scan the reply. */
function AddLocalPlayer(): JSX.Element {
  const [offer, setOffer] = useState<string | null>(null);
  const [step, setStep] = useState<"idle" | "show" | "scan">("idle");
  const [error, setError] = useState<string | null>(null);
  const joined = useGame((s) => s.roster.length);
  const [waitingAt, setWaitingAt] = useState(joined);

  // The pairing steps close by themselves once the player appears.
  const active = step !== "idle" && joined <= waitingAt;

  const begin = async (): Promise<void> => {
    setError(null);
    setOffer(null);
    setWaitingAt(joined);
    setStep("show");
    try {
      setOffer(await createLanOffer());
    } catch (e) {
      setError(describeError(e));
    }
  };

  const reply = async (code: string): Promise<void> => {
    setError(null);
    try {
      await acceptLanReply(code);
    } catch (e) {
      setError(describeError(e));
    }
  };

  return (
    <div className="flex flex-col items-center gap-2">
      {!active && <Button onClick={() => void begin()}>Add a player by QR</Button>}
      {active && step === "show" && (
        <>
          <p className="text-slate-300">The other player taps Join, Local Wi-Fi, and scans this.</p>
          {offer ? <ShareCode code={offer} /> : <p className="animate-pulse">Creating code…</p>}
          <Button disabled={!offer} onClick={() => setStep("scan")}>
            Next: scan their reply
          </Button>
        </>
      )}
      {active && step === "scan" && (
        <>
          <ReadCode busy={false} onCode={(value) => void reply(value)} />
          <Button tone="plain" onClick={() => setStep("show")}>
            Show my code again
          </Button>
        </>
      )}
      {error && (
        <p role="alert" className="text-rose-300">
          {error}
        </p>
      )}
    </div>
  );
}

export function Lobby(): JSX.Element {
  const mode = useGame((s) => s.mode);
  const map = useGame((s) => s.map);
  const net = useGame((s) => s.net);
  const isHost = useGame((s) => s.isHost);
  const myId = useGame((s) => s.myId);
  const roster = useGame((s) => s.roster);
  const roomCode = useGame((s) => s.roomCode);
  const fillBots = useGame((s) => s.fillBots);
  const error = useGame((s) => s.error);
  const limit = mode === "solo" ? 1 : MODES[mode].players;

  return (
    <Panel title={`${modeName(mode)} · ${MAPS[map].name}`} onBack={() => leave()}>
      {isHost && net === "online" && (
        <div className="panel text-center">
          <p className="text-sm uppercase text-slate-400">Room code. Friends tap Join match and enter it.</p>
          <p className="text-4xl font-bold tracking-[0.4em] text-cyan-200">{roomCode ?? "·····"}</p>
        </div>
      )}

      <ul className="grid grid-cols-2 gap-2">
        {Array.from({ length: limit }, (_, id) => {
          const player = roster.find((p) => p.id === id);
          const team = mode === "teams" ? id % 2 : id;
          return (
            <li key={id} className="panel border-l-4" style={{ borderColor: TEAM_COLORS[team % TEAM_COLORS.length] }}>
              <span className="block font-bold uppercase">
                {player ? (id === myId ? "You" : player.name) : fillBots && isHost ? "Bot" : "Waiting…"}
                {mode === "teams" && ` · Team ${team + 1}`}
              </span>
              <span className="block text-xs text-slate-400">
                {player ? `${CHARACTERS[player.character].name} · ${GUNS[player.gun].name}` : "Empty slot"}
              </span>
            </li>
          );
        })}
      </ul>

      {isHost ? (
        <>
          {net === "lan" && roster.length < limit && <AddLocalPlayer />}
          <label className="flex items-center justify-center gap-2">
            <input type="checkbox" checked={fillBots} onChange={(e) => useGame.setState({ fillBots: e.target.checked })} />
            Fill empty slots with bots
          </label>
          <Button tone="pink" disabled={!fillBots && roster.length < 2} onClick={startMatch}>
            Start match
          </Button>
        </>
      ) : (
        <p className="animate-pulse text-center">Waiting for the host to start…</p>
      )}

      {error && (
        <p role="alert" className="text-center text-rose-300">
          {error}
        </p>
      )}
    </Panel>
  );
}
