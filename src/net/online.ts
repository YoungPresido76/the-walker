import Peer, { type DataConnection } from "peerjs";
import type { Link } from "./link";

const PREFIX = "the-walker-";
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const TIMEOUT_MS = 15000;

export interface Room {
  code: string;
  close(): void;
}

function wrap(connection: DataConnection, onDispose: () => void): Link {
  let closed = false;
  const link: Link = {
    onData: () => {},
    onClose: () => {},
    send(data: string): void {
      if (connection.open) void connection.send(data);
    },
    close(): void {
      closed = true;
      connection.close();
      onDispose();
    },
  };
  connection.on("data", (data: unknown) => {
    if (typeof data === "string") link.onData(data);
  });
  connection.on("close", () => {
    if (closed) return;
    closed = true;
    link.onClose();
  });
  return link;
}

const describe = (type: string): string =>
  type === "peer-unavailable"
    ? "No room has that code. Check it and try again."
    : "Could not reach the online service. Check your internet connection.";

/** Opens a room that others join with a short code. Uses the free PeerJS service. */
export function hostRoom(onJoin: (link: Link) => void): Promise<Room> {
  const code = Array.from({ length: 5 }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join("");
  const peer = new Peer(PREFIX + code);
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      peer.destroy();
      reject(new Error(describe("timeout")));
    }, TIMEOUT_MS);
    peer.on("open", () => {
      window.clearTimeout(timer);
      resolve({ code, close: () => peer.destroy() });
    });
    peer.on("connection", (connection) => {
      connection.on("open", () => onJoin(wrap(connection, () => {})));
    });
    peer.on("disconnected", () => {
      if (!peer.destroyed) peer.reconnect();
    });
    peer.on("error", (error) => {
      window.clearTimeout(timer);
      reject(new Error(describe(error.type)));
    });
  });
}

export function joinRoom(code: string): Promise<Link> {
  const peer = new Peer();
  return new Promise((resolve, reject) => {
    const fail = (type: string): void => {
      window.clearTimeout(timer);
      peer.destroy();
      reject(new Error(describe(type)));
    };
    const timer = window.setTimeout(() => fail("timeout"), TIMEOUT_MS);
    peer.on("error", (error) => fail(error.type));
    peer.on("open", () => {
      const connection = peer.connect(PREFIX + code.trim().toUpperCase(), { reliable: true });
      connection.on("open", () => {
        window.clearTimeout(timer);
        resolve(wrap(connection, () => peer.destroy()));
      });
    });
  });
}
