import type { JSX } from "react";
import { keysOf, MAPS, MODES } from "../game/config";
import { hostGame, startSolo } from "../game/controller";
import { useGame } from "../game/store";
import { Button, Card, Panel } from "./shared";

/** Choose the map and, when hosting, the match type and connection. */
export function Setup(): JSX.Element {
  const mode = useGame((s) => s.mode);
  const map = useGame((s) => s.map);
  const net = useGame((s) => s.net);

  return (
    <Panel title={mode === "solo" ? "AI mode" : "Host match"} onBack={() => useGame.setState({ screen: "home" })}>
      {mode !== "solo" && (
        <>
          <div className="grid grid-cols-3 gap-2">
            {keysOf(MODES).map((id) => (
              <Card key={id} selected={id === mode} title={MODES[id].name} blurb={MODES[id].blurb} onClick={() => useGame.setState({ mode: id })} />
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Card selected={net === "online"} title="Online" blurb="Play anywhere with a room code" onClick={() => useGame.setState({ net: "online" })} />
            <Card selected={net === "lan"} title="Local Wi-Fi" blurb="Same network, pair by QR" onClick={() => useGame.setState({ net: "lan" })} />
          </div>
        </>
      )}
      <div className="grid grid-cols-3 gap-2">
        {keysOf(MAPS).map((id) => (
          <Card key={id} selected={id === map} title={MAPS[id].name} blurb={MAPS[id].blurb} onClick={() => useGame.setState({ map: id })} />
        ))}
      </div>
      <Button tone="pink" onClick={() => (mode === "solo" ? startSolo() : void hostGame(mode, net))}>
        {mode === "solo" ? "Start" : "Open lobby"}
      </Button>
    </Panel>
  );
}
