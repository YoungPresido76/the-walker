import type { JSX } from "react";
import { sounds, unlockAudio } from "../game/audio";
import { useGame } from "../game/store";
import { requestLandscape } from "../platform";

export function Intro(): JSX.Element {
  const enter = (): void => {
    unlockAudio();
    sounds.win();
    void requestLandscape();
    useGame.setState({ screen: "home" });
  };
  return (
    <button type="button" className="intro grid h-full w-full place-content-center justify-items-center gap-4 p-6" onClick={enter}>
      <span className="intro-line" />
      <span className="intro-title">The Walker</span>
      <span className="intro-sub">Maze combat protocol</span>
      <span className="intro-line" />
      <span className="intro-tap">Tap to enter</span>
    </button>
  );
}
