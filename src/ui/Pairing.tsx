import { useEffect, useState, type JSX } from "react";
import { joinGame, leave, startHost, submitReply } from "../game/controller";
import { QrCode } from "./QrCode";
import { QrScanner } from "./QrScanner";

const button =
  "border border-cyan-400/60 bg-cyan-400/10 px-5 py-3 font-semibold uppercase tracking-widest text-cyan-100 hover:bg-cyan-400/25 disabled:opacity-40";

const describe = (error: unknown): string => (error instanceof Error ? error.message : "Something went wrong.");

function ShareCode({ code }: { code: string }): JSX.Element {
  const [copied, setCopied] = useState(false);
  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className="flex w-full flex-col items-center gap-3">
      <QrCode value={code} />
      <button type="button" className={button} onClick={() => void copy()}>
        {copied ? "Copied" : "Copy code"}
      </button>
      <textarea readOnly value={code} rows={2} className="w-full bg-black/40 p-2 font-mono text-xs text-slate-400" />
    </div>
  );
}

function ReadCode({ onCode, busy }: { onCode: (code: string) => void; busy: boolean }): JSX.Element {
  const [text, setText] = useState("");
  const [scanKey, setScanKey] = useState(0);
  return (
    <div className="flex w-full flex-col items-center gap-3">
      <QrScanner key={scanKey} onCode={onCode} />
      <button type="button" className="text-sm text-cyan-300 underline" onClick={() => setScanKey((k) => k + 1)}>
        Restart camera
      </button>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Or paste the code here"
        rows={2}
        className="w-full select-text border border-slate-600 bg-black/40 p-2 font-mono text-xs"
      />
      <button type="button" className={button} disabled={busy || text.trim() === ""} onClick={() => onCode(text)}>
        Use pasted code
      </button>
    </div>
  );
}

export function Pairing({ role }: { role: "host" | "join" }): JSX.Element {
  const [code, setCode] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (role !== "host") return;
    let cancelled = false;
    startHost()
      .then((offer) => {
        if (!cancelled && offer) setCode(offer);
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(describe(e));
      });
    return () => {
      cancelled = true;
    };
  }, [role]);

  const handleCode = async (value: string): Promise<void> => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      if (role === "host") await submitReply(value);
      else setCode(await joinGame(value));
    } catch (e) {
      setError(describe(e));
      setBusy(false);
      return;
    }
    if (role === "join") setBusy(false);
  };

  return (
    <div className="mx-auto flex min-h-full w-full max-w-md flex-col items-center gap-4 p-4">
      <h2 className="text-2xl font-bold uppercase tracking-widest text-cyan-200">
        {role === "host" ? "Host a duel" : "Join a duel"}
      </h2>

      {role === "host" && !scanning && (
        <>
          <p className="text-center text-slate-300">Step 1: your rival taps Join and scans this.</p>
          {code ? <ShareCode code={code} /> : <p className="animate-pulse">Creating code…</p>}
          <button type="button" className={button} disabled={!code} onClick={() => setScanning(true)}>
            Next: scan their reply
          </button>
        </>
      )}

      {role === "host" && scanning && (
        <>
          <p className="text-center text-slate-300">Step 2: scan the reply code on your rival's screen.</p>
          {busy ? <p className="animate-pulse">Connecting…</p> : <ReadCode onCode={(v) => void handleCode(v)} busy={busy} />}
          <button type="button" className="text-sm text-cyan-300 underline" onClick={() => { setScanning(false); setBusy(false); }}>
            Show my code again
          </button>
        </>
      )}

      {role === "join" && !code && (
        <>
          <p className="text-center text-slate-300">Scan the host's code.</p>
          <ReadCode onCode={(v) => void handleCode(v)} busy={busy} />
        </>
      )}

      {role === "join" && code && (
        <>
          <p className="text-center text-slate-300">Show this reply to the host. The match starts once they scan it.</p>
          <ShareCode code={code} />
        </>
      )}

      {error && <p role="alert" className="text-center text-rose-300">{error}</p>}
      <button type="button" className="mt-2 text-slate-400 underline" onClick={() => leave()}>
        Back
      </button>
    </div>
  );
}
