import type { ButtonHTMLAttributes, JSX, ReactNode } from "react";
import { sounds } from "../game/audio";

export function Button({
  tone = "cyan",
  className = "",
  onClick,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: "cyan" | "pink" | "plain" }): JSX.Element {
  return (
    <button
      type="button"
      className={`btn btn-${tone} ${className}`}
      onClick={(event) => {
        sounds.click();
        onClick?.(event);
      }}
      {...props}
    />
  );
}

export function Card({
  selected,
  title,
  blurb,
  onClick,
}: {
  selected: boolean;
  title: string;
  blurb?: string;
  onClick: () => void;
}): JSX.Element {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={`card ${selected ? "card-on" : ""}`}
      onClick={() => {
        sounds.click();
        onClick();
      }}
    >
      <span className="block font-bold uppercase leading-tight">{title}</span>
      {blurb && <span className="block text-xs text-slate-400">{blurb}</span>}
    </button>
  );
}

export function Panel({ title, onBack, children }: { title: string; onBack: () => void; children: ReactNode }): JSX.Element {
  return (
    <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col gap-3 p-3 sm:p-5">
      <header className="flex items-center justify-between gap-3">
        <h2 className="text-2xl font-bold uppercase tracking-widest text-cyan-200">{title}</h2>
        <Button tone="plain" onClick={onBack}>
          Back
        </Button>
      </header>
      {children}
    </div>
  );
}

export const describeError = (error: unknown): string => (error instanceof Error ? error.message : "Something went wrong.");
