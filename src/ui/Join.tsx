import { useState, type JSX } from "react";
import { joinLan, joinOnline, leave } from "../game/controller";
import { ReadCode, ShareCode } from "./Codes";
import { Button, Card, describeError, Panel } from "./shared";

export function Join(): JSX.Element {
  const [kind, setKind] = useState<"online" | "lan">("online");
  const [code, setCode] = useState("");
  const [reply, setReply] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const attempt = async (work: () => Promise<void>): Promise<void> => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (e) {
      setError(describeError(e));
    }
    setBusy(false);
  };

  return (
    <Panel title="Join match" onBack={() => leave()}>
      <div className="grid grid-cols-2 gap-2">
        <Card selected={kind === "online"} title="Online" blurb="Enter a room code" onClick={() => setKind("online")} />
        <Card selected={kind === "lan"} title="Local Wi-Fi" blurb="Scan the host's QR" onClick={() => setKind("lan")} />
      </div>

      {kind === "online" && (
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void attempt(() => joinOnline(code));
          }}
        >
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            maxLength={5}
            placeholder="ROOM CODE"
            autoCapitalize="characters"
            autoComplete="off"
            className="field text-center text-3xl tracking-[0.4em]"
          />
          <button type="submit" className="btn btn-pink" disabled={busy || code.length !== 5}>
            {busy ? "Connecting…" : "Join"}
          </button>
        </form>
      )}

      {kind === "lan" && !reply && (
        <ReadCode busy={busy} onCode={(value) => void attempt(async () => setReply(await joinLan(value)))} />
      )}
      {kind === "lan" && reply && (
        <>
          <p className="text-center text-slate-300">Show this reply to the host.</p>
          <ShareCode code={reply} />
          <Button tone="plain" onClick={() => setReply(null)}>
            Scan again
          </Button>
        </>
      )}

      {error && (
        <p role="alert" className="text-center text-rose-300">
          {error}
        </p>
      )}
    </Panel>
  );
}
