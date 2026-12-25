import { LanLink, primeCamera } from "../net/lan";
import type { Link } from "../net/link";
import { hostRoom, joinRoom, type Room } from "../net/online";
import { sounds } from "./audio";
import { CHARACTERS, keysOf, GUNS, MODES } from "./config";
import type { Game } from "./game";
import { parseMessage, type Message } from "./protocol";
import { Solo } from "./solo";
import { freshMatch, useGame } from "./store";
import type { LobbyPlayer, NetKind, VersusMode } from "./types";
import { Versus } from "./versus";

/** Owns the connections, the lobby and whichever game is running. */
let versus: Versus | null = null;
let solo: Solo | null = null;
let room: Room | null = null;
let hostLink: Link | null = null;
const guests = new Map<number, Link>();
let pendingLan: LanLink | null = null;
/** Increases on every leave so stale async work can be ignored. */
let generation = 0;

export const getGame = (): Game | null => versus ?? solo;
export const getVersus = (): Versus | null => versus;
export const getSolo = (): Solo | null => solo;

export function leave(error: string | null = null): void {
  generation += 1;
  room?.close();
  hostLink?.close();
  pendingLan?.close();
  guests.forEach((link) => link.close());
  guests.clear();
  room = null;
  hostLink = null;
  pendingLan = null;
  versus = null;
  solo = null;
  if (document.pointerLockElement) document.exitPointerLock();
  useGame.setState({ ...freshMatch(), screen: "home", roster: [], roomCode: null, error });
}

export function startSolo(): void {
  const { map, gun } = useGame.getState();
  leave();
  solo = new Solo(map, gun);
  solo.restart();
}

const send = (link: Link, message: Message): void => link.send(JSON.stringify(message));

const broadcast = (message: Message): void => guests.forEach((link) => send(link, message));

const ownPlayer = (id: number): LobbyPlayer => {
  const { character, gun } = useGame.getState();
  return { id, name: id === 0 ? "Host" : `Player ${id + 1}`, team: teamFor(id), character, gun, bot: false };
};

const teamFor = (id: number): number => (useGame.getState().mode === "teams" ? id % 2 : id);

function publishLobby(): void {
  const { mode, map, roster } = useGame.getState();
  if (mode === "solo") return;
  guests.forEach((link, id) => send(link, { k: "lobby", you: id, mode, map, players: roster }));
}

function addGuest(link: Link): void {
  const { mode, roster } = useGame.getState();
  if (mode === "solo" || versus) {
    link.close();
    return;
  }
  const limit = MODES[mode].players;
  const id = Array.from({ length: limit }, (_, i) => i).find((i) => i > 0 && !guests.has(i) && !roster.some((p) => p.id === i));
  if (id === undefined) {
    link.close();
    return;
  }
  guests.set(id, link);
  link.onData = (data) => {
    const message = parseMessage(data);
    if (!message) return;
    if (versus) versus.receive(message, id);
    else if (message.k === "hello") {
      const player: LobbyPlayer = { ...ownPlayer(id), character: message.character, gun: message.gun };
      const others = useGame.getState().roster.filter((p) => p.id !== id);
      useGame.setState({ roster: [...others, player].sort((a, b) => a.id - b.id) });
      sounds.click();
      publishLobby();
    }
  };
  link.onClose = () => {
    guests.delete(id);
    if (versus) {
      versus.replaceWithBot(id);
      return;
    }
    useGame.setState((s) => ({ roster: s.roster.filter((p) => p.id !== id) }));
    publishLobby();
  };
}

/** Host: opens the lobby. */
export async function hostGame(mode: VersusMode, net: NetKind): Promise<void> {
  leave();
  const current = generation;
  useGame.setState({ mode, net, isHost: true, myId: 0, screen: "lobby" });
  useGame.setState({ roster: [ownPlayer(0)] });
  if (net === "lan") return;
  try {
    const opened = await hostRoom(addGuest);
    if (current !== generation) {
      opened.close();
      return;
    }
    room = opened;
    useGame.setState({ roomCode: opened.code });
  } catch (error) {
    if (current === generation) useGame.setState({ error: error instanceof Error ? error.message : "Could not open a room." });
  }
}

/** Local host: a fresh code for the next player. */
export async function createLanOffer(): Promise<string | null> {
  const current = generation;
  await primeCamera();
  if (current !== generation) return null;
  pendingLan?.close();
  const link = new LanLink();
  pendingLan = link;
  link.onOpen = () => {
    pendingLan = null;
    addGuest(link);
  };
  const code = await link.createOffer();
  return current === generation ? code : null;
}

export async function acceptLanReply(code: string): Promise<void> {
  if (!pendingLan) throw new Error("Create a new code first.");
  await pendingLan.acceptAnswer(code);
}

function followHost(link: Link): void {
  hostLink = link;
  link.onData = (data) => {
    const message = parseMessage(data);
    if (!message) return;
    if (message.k === "lobby") {
      useGame.setState({ screen: "lobby", mode: message.mode, map: message.map, roster: message.players, myId: message.you });
    } else if (message.k === "start") {
      versus = new Versus({ ...message, myId: message.you }, false, { broadcast: (m) => send(link, m) });
    } else {
      versus?.receive(message, -1);
    }
  };
  link.onClose = () => leave("The host left or the connection dropped.");
  const { character, gun } = useGame.getState();
  send(link, { k: "hello", character, gun });
  useGame.setState({ screen: "lobby", isHost: false });
}

export async function joinOnline(code: string): Promise<void> {
  leave();
  useGame.setState({ screen: "join", net: "online" });
  const current = generation;
  const link = await joinRoom(code);
  if (current !== generation) {
    link.close();
    return;
  }
  followHost(link);
}

export async function joinLan(code: string): Promise<string | null> {
  const current = generation;
  hostLink?.close();
  const link = new LanLink();
  hostLink = link;
  useGame.setState({ net: "lan" });
  link.onOpen = () => followHost(link);
  const reply = await link.acceptOffer(code);
  return current === generation ? reply : null;
}

/** Host: starts the match, filling empty places with bots when asked. */
export function startMatch(): void {
  const { mode, map, roster, fillBots } = useGame.getState();
  if (mode === "solo") return;
  const players = [...roster];
  if (fillBots) {
    const characters = keysOf(CHARACTERS);
    const guns = keysOf(GUNS).filter((g) => g !== "sniper");
    for (let id = 0; id < MODES[mode].players; id += 1) {
      if (players.some((p) => p.id === id)) continue;
      players.push({
        id,
        name: `Bot ${id + 1}`,
        team: teamFor(id),
        character: characters[(id + 1) % characters.length] ?? "rogue",
        gun: guns[id % guns.length] ?? "rifle",
        bot: true,
      });
    }
  }
  players.sort((a, b) => a.id - b.id);
  if (players.length < 2) return;
  const seed = Math.floor(Math.random() * 0xffffffff);
  versus = new Versus({ mode, map, seed, players, myId: 0 }, true, { broadcast });
  guests.forEach((link, id) => send(link, { k: "start", you: id, mode, map, seed, players }));
}
