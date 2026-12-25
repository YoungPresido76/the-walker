import type { JSX } from "react";
import { CHARACTERS, GUNS, keysOf } from "../game/config";
import { saveLoadout, useGame } from "../game/store";
import type { CharacterId, GunId } from "../game/types";
import { Button, Card } from "./shared";

function Meter({ label, value }: { label: string; value: number }): JSX.Element {
  return (
    <div className="flex items-center gap-2 text-xs uppercase text-slate-400">
      <span className="w-14">{label}</span>
      <span className="h-1.5 flex-1 bg-white/10">
        <span className="block h-full bg-cyan-300" style={{ width: `${Math.round(Math.min(1, value) * 100)}%` }} />
      </span>
    </div>
  );
}

export function Loadout(): JSX.Element {
  const character = useGame((s) => s.character);
  const gun = useGame((s) => s.gun);
  const spec = GUNS[gun];

  const choose = (next: { character?: CharacterId; gun?: GunId }): void => {
    useGame.setState(next);
    saveLoadout({ character, gun, ...next });
  };

  return (
    <div className="flex h-full justify-end">
      <div className="flex h-full w-full flex-col gap-2 overflow-y-auto bg-slate-950/80 p-3 landscape:w-[58%]">
        <h2 className="text-xl font-bold uppercase tracking-widest text-cyan-200">Character</h2>
        <div className="grid grid-cols-5 gap-1">
          {keysOf(CHARACTERS).map((id) => (
            <Card key={id} selected={id === character} title={CHARACTERS[id].name} onClick={() => choose({ character: id })} />
          ))}
        </div>
        <h2 className="text-xl font-bold uppercase tracking-widest text-cyan-200">Gun</h2>
        <div className="grid grid-cols-2 gap-1">
          {keysOf(GUNS).map((id) => (
            <Card key={id} selected={id === gun} title={GUNS[id].name} blurb={GUNS[id].blurb} onClick={() => choose({ gun: id })} />
          ))}
        </div>
        <Meter label="Damage" value={(spec.damage * spec.pellets) / 80} />
        <Meter label="Rate" value={0.11 / spec.interval} />
        <Meter label="Ammo" value={spec.magazine / 30} />
        <Button onClick={() => useGame.setState({ screen: "home" })}>Done</Button>
      </div>
    </div>
  );
}
