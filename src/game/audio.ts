import type { GunId } from "./types";

/** Every sound is synthesised, so there are no audio files to load. */
let context: AudioContext | null = null;

export function unlockAudio(): void {
  try {
    context ??= new AudioContext();
    void context.resume();
  } catch {
    context = null;
  }
}

function tone(type: OscillatorType, from: number, to: number, seconds: number, volume: number, delay = 0): void {
  if (!context || context.state !== "running") return;
  const start = context.currentTime + delay;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(from, start);
  oscillator.frequency.exponentialRampToValueAtTime(to, start + seconds);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + seconds);
}

export const sounds = {
  shot(gun: GunId, volume = 1): void {
    if (gun === "pistol") tone("square", 720, 140, 0.12, 0.09 * volume);
    else if (gun === "rifle") tone("sawtooth", 900, 220, 0.08, 0.07 * volume);
    else if (gun === "scatter") {
      tone("sawtooth", 260, 40, 0.25, 0.16 * volume);
      tone("square", 520, 60, 0.18, 0.08 * volume);
    } else {
      tone("sawtooth", 1600, 90, 0.4, 0.12 * volume);
    }
  },
  hit: (): void => tone("triangle", 1500, 900, 0.07, 0.12),
  hurt: (): void => tone("sawtooth", 180, 60, 0.2, 0.14),
  reload(): void {
    tone("square", 300, 260, 0.05, 0.06);
    tone("square", 520, 480, 0.05, 0.06, 0.22);
  },
  click: (): void => tone("triangle", 640, 880, 0.06, 0.07),
  win(): void {
    [523, 659, 784, 1047].forEach((f, i) => tone("triangle", f, f, 0.25, 0.12, i * 0.14));
  },
  lose(): void {
    [392, 330, 262].forEach((f, i) => tone("sawtooth", f, f * 0.95, 0.3, 0.08, i * 0.18));
  },
};
