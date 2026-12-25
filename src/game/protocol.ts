import { CHARACTERS, GUNS, MAPS, MODES } from "./config";
import type { CharacterId, GunId, LobbyPlayer, MapId, Pose, Vec3, VersusMode } from "./types";

export type PlayerRow = [id: number, x: number, z: number, yaw: number, pitch: number, hp: number, kills: number, deaths: number];

export type Message =
  | { k: "hello"; character: CharacterId; gun: GunId }
  | { k: "lobby"; you: number; mode: VersusMode; map: MapId; players: LobbyPlayer[] }
  | { k: "start"; you: number; mode: VersusMode; map: MapId; seed: number; players: LobbyPlayer[] }
  | ({ k: "pose" } & Pose)
  | { k: "shot"; dirs: Vec3[] }
  | { k: "fx"; by: number; to: Vec3[] }
  | { k: "state"; rows: PlayerRow[]; winner: number | null }
  | ({ k: "spawn"; id: number } & Pose);

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const isNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isVec3 = (v: unknown): v is Vec3 => Array.isArray(v) && v.length === 3 && v.every(isNumber);
const isVecList = (v: unknown): v is Vec3[] => Array.isArray(v) && v.length <= 12 && v.every(isVec3);
const isKey = <T extends string>(record: Record<T, unknown>, v: unknown): v is T =>
  typeof v === "string" && Object.prototype.hasOwnProperty.call(record, v);
const isRow = (v: unknown): v is PlayerRow => Array.isArray(v) && v.length === 8 && v.every(isNumber);

const isPlayer = (v: unknown): v is LobbyPlayer =>
  isRecord(v) &&
  isNumber(v.id) &&
  typeof v.name === "string" &&
  isNumber(v.team) &&
  isKey(CHARACTERS, v.character) &&
  isKey(GUNS, v.gun) &&
  typeof v.bot === "boolean";

/** Validates everything that arrives from another device. */
export function parseMessage(raw: string): Message | null {
  let m: unknown;
  try {
    m = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(m)) return null;
  const pose = isNumber(m.x) && isNumber(m.z) && isNumber(m.yaw) && isNumber(m.pitch)
    ? { x: m.x, z: m.z, yaw: m.yaw, pitch: m.pitch }
    : null;
  const roster = Array.isArray(m.players) && m.players.length <= 4 && m.players.every(isPlayer) ? m.players : null;
  switch (m.k) {
    case "hello":
      return isKey(CHARACTERS, m.character) && isKey(GUNS, m.gun) ? { k: "hello", character: m.character, gun: m.gun } : null;
    case "lobby":
      return isNumber(m.you) && isKey(MODES, m.mode) && isKey(MAPS, m.map) && roster
        ? { k: "lobby", you: m.you, mode: m.mode, map: m.map, players: roster }
        : null;
    case "start":
      return isNumber(m.you) && isKey(MODES, m.mode) && isKey(MAPS, m.map) && isNumber(m.seed) && roster
        ? { k: "start", you: m.you, mode: m.mode, map: m.map, seed: m.seed, players: roster }
        : null;
    case "pose":
      return pose ? { k: "pose", ...pose } : null;
    case "shot":
      return isVecList(m.dirs) ? { k: "shot", dirs: m.dirs } : null;
    case "fx":
      return isNumber(m.by) && isVecList(m.to) ? { k: "fx", by: m.by, to: m.to } : null;
    case "state":
      return Array.isArray(m.rows) && m.rows.every(isRow) && (m.winner === null || isNumber(m.winner))
        ? { k: "state", rows: m.rows, winner: m.winner }
        : null;
    case "spawn":
      return pose && isNumber(m.id) ? { k: "spawn", id: m.id, ...pose } : null;
    default:
      return null;
  }
}
