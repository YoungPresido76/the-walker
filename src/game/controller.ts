import { PeerLink, primeCamera } from "../net/peer";
import { seedFrom } from "./maze";
import type { Game } from "./game";
import { Session } from "./session";
import { Solo } from "./solo";
import { initialState, useGame } from "./store";

let link: PeerLink | null = null;
let session: Session | null = null;
let solo: Solo | null = null;
/** Increases on every leave so stale async work can be ignored. */
let generation = 0;
/** Derived from the host code, so both devices agree without an extra message. */
let seed = 0;

export const getGame = (): Game | null => session ?? solo;
export const getSession = (): Session | null => session;
export const getSolo = (): Solo | null => solo;

export function startSolo(): void {
  leave();
  solo = new Solo();
  solo.restart();
}

export function leave(error: string | null = null): void {
  generation += 1;
  link?.close();
  link = null;
  session = null;
  solo = null;
  if (document.pointerLockElement) document.exitPointerLock();
  useGame.setState({ ...initialState, error });
}

function createLink(host: boolean): PeerLink {
  const peer: PeerLink = new PeerLink({
    onOpen: () => {
      session = new Session(peer, host, seed);
      useGame.setState({ ...initialState, screen: "playing", me: session.me, seed });
    },
    onMessage: (message) => session?.receive(message),
    onClose: () => leave("The connection was lost. Check that both devices are on the same Wi-Fi."),
  });
  return peer;
}

/** Returns the host's code, or null if the player backed out meanwhile. */
export async function startHost(): Promise<string | null> {
  const current = generation;
  await primeCamera();
  if (current !== generation) return null;
  link?.close();
  link = createLink(true);
  const code = await link.createOffer();
  seed = seedFrom(code);
  return current === generation ? code : null;
}

export async function submitReply(code: string): Promise<void> {
  if (!link) throw new Error("Host a new game first.");
  await link.acceptAnswer(code);
}

export async function joinGame(code: string): Promise<string | null> {
  const current = generation;
  link?.close();
  link = createLink(false);
  seed = seedFrom(code.replace(/\s+/g, ""));
  const reply = await link.acceptOffer(code);
  return current === generation ? reply : null;
}
