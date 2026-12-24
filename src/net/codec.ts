import type { Message, Vec3 } from "../game/types";

export interface Signal {
  type: "offer" | "answer";
  sdp: string;
}

const PREFIX = "WLK1.";

async function pipe(data: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const piped = new Blob([data as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(piped).arrayBuffer());
}

/** Compresses a connection description so it fits in a QR code. */
export async function encodeSignal(signal: Signal): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(signal));
  const packed = await pipe(bytes, new CompressionStream("deflate-raw"));
  const binary = Array.from(packed, (b) => String.fromCharCode(b)).join("");
  return PREFIX + btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

export async function decodeSignal(code: string, expected: Signal["type"]): Promise<Signal> {
  const clean = code.replace(/\s+/g, "");
  if (!clean.startsWith(PREFIX)) throw new Error("That is not a game code.");
  let value: unknown;
  try {
    const binary = atob(clean.slice(PREFIX.length).replaceAll("-", "+").replaceAll("_", "/"));
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    value = JSON.parse(new TextDecoder().decode(await pipe(bytes, new DecompressionStream("deflate-raw"))));
  } catch {
    throw new Error("The code is incomplete or damaged.");
  }
  if (!isRecord(value) || value.type !== expected || typeof value.sdp !== "string") {
    throw new Error(expected === "offer" ? "Scan the host's code, not a reply code." : "Scan the reply code from the other player.");
  }
  return { type: expected, sdp: value.sdp };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

const isNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isVec3 = (v: unknown): v is Vec3 => Array.isArray(v) && v.length === 3 && v.every(isNumber);
const isPair = (v: unknown): v is [number, number] => Array.isArray(v) && v.length === 2 && v.every(isNumber);
const isPlayer = (v: unknown): v is 0 | 1 => v === 0 || v === 1;

/** Validates everything that arrives from the other device. */
export function parseMessage(raw: string): Message | null {
  let m: unknown;
  try {
    m = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(m)) return null;
  switch (m.k) {
    case "pose":
      return isNumber(m.seq) && isNumber(m.x) && isNumber(m.z) && isNumber(m.yaw) && isNumber(m.pitch)
        ? { k: "pose", seq: m.seq, x: m.x, z: m.z, yaw: m.yaw, pitch: m.pitch }
        : null;
    case "fire":
      return isVec3(m.origin) && isVec3(m.dir) ? { k: "fire", origin: m.origin, dir: m.dir } : null;
    case "tracer":
      return isVec3(m.from) && isVec3(m.to) ? { k: "tracer", from: m.from, to: m.to } : null;
    case "snapshot":
      return isPair(m.hp) && isPair(m.score) && (m.winner === null || isPlayer(m.winner))
        ? { k: "snapshot", hp: m.hp, score: m.score, winner: m.winner }
        : null;
    case "spawn":
      return isPlayer(m.player) && isNumber(m.spawn) ? { k: "spawn", player: m.player, spawn: m.spawn } : null;
    case "maze":
      return isNumber(m.seed) ? { k: "maze", seed: m.seed } : null;
    case "rematch":
      return { k: "rematch" };
    default:
      return null;
  }
}
