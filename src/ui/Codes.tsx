import { useState, type JSX } from "react";
import { QrCode } from "./QrCode";
import { QrScanner } from "./QrScanner";
import { Button } from "./shared";

export function ShareCode({ code }: { code: string }): JSX.Element {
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
    <div className="flex w-full flex-col items-center gap-2">
      <QrCode value={code} />
      <Button onClick={() => void copy()}>{copied ? "Copied" : "Copy code"}</Button>
      <textarea readOnly value={code} rows={2} className="field w-full text-xs" />
    </div>
  );
}

export function ReadCode({ onCode, busy }: { onCode: (code: string) => void; busy: boolean }): JSX.Element {
  const [text, setText] = useState("");
  const [scanKey, setScanKey] = useState(0);
  return (
    <div className="flex w-full flex-col items-center gap-2">
      <QrScanner key={scanKey} onCode={onCode} />
      <button type="button" className="text-sm text-cyan-300 underline" onClick={() => setScanKey((k) => k + 1)}>
        Restart camera
      </button>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Or paste the code here"
        rows={2}
        className="field w-full text-xs"
      />
      <Button disabled={busy || text.trim() === ""} onClick={() => onCode(text)}>
        Use pasted code
      </Button>
    </div>
  );
}
