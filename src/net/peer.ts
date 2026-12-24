import type { Message } from "../game/types";
import { decodeSignal, encodeSignal, parseMessage } from "./codec";

export interface PeerHandlers {
  onOpen: () => void;
  onMessage: (message: Message) => void;
  onClose: () => void;
}

const GATHER_TIMEOUT_MS = 3000;

/**
 * Direct device-to-device WebRTC link. No STUN or TURN servers are configured,
 * so it only connects devices that can reach each other on the local network.
 */
export class PeerLink {
  private readonly pc = new RTCPeerConnection({ iceServers: [] });
  private readonly reliable: RTCDataChannel;
  private readonly fast: RTCDataChannel;
  private open = 0;
  private closed = false;

  constructor(private readonly handlers: PeerHandlers) {
    // Pre-negotiated ids let both sides create the channels up front.
    this.reliable = this.channel("reliable", { negotiated: true, id: 0 });
    this.fast = this.channel("fast", { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 });
    this.pc.addEventListener("connectionstatechange", () => {
      if (this.pc.connectionState === "failed") this.drop();
    });
  }

  async createOffer(): Promise<string> {
    await this.pc.setLocalDescription(await this.pc.createOffer());
    return this.localCode("offer");
  }

  async acceptOffer(code: string): Promise<string> {
    const offer = await decodeSignal(code, "offer");
    await this.pc.setRemoteDescription(offer);
    await this.pc.setLocalDescription(await this.pc.createAnswer());
    return this.localCode("answer");
  }

  async acceptAnswer(code: string): Promise<void> {
    await this.pc.setRemoteDescription(await decodeSignal(code, "answer"));
  }

  send(message: Message): void {
    if (this.reliable.readyState === "open") this.reliable.send(JSON.stringify(message));
  }

  sendFast(message: Message): void {
    if (this.fast.readyState === "open") this.fast.send(JSON.stringify(message));
  }

  close(): void {
    this.closed = true;
    this.reliable.close();
    this.fast.close();
    this.pc.close();
  }

  private channel(label: string, options: RTCDataChannelInit): RTCDataChannel {
    const channel = this.pc.createDataChannel(label, options);
    channel.addEventListener("open", () => {
      this.open += 1;
      if (this.open === 2) this.handlers.onOpen();
    });
    channel.addEventListener("message", (event: MessageEvent<unknown>) => {
      if (typeof event.data !== "string") return;
      const message = parseMessage(event.data);
      if (message) this.handlers.onMessage(message);
    });
    channel.addEventListener("close", () => this.drop());
    return channel;
  }

  private drop(): void {
    if (this.closed) return;
    this.close();
    this.handlers.onClose();
  }

  /** Waits for local network addresses so one code carries everything. */
  private async localCode(type: "offer" | "answer"): Promise<string> {
    if (this.pc.iceGatheringState !== "complete") {
      await new Promise<void>((resolve) => {
        const done = (): void => {
          window.clearTimeout(timer);
          this.pc.removeEventListener("icegatheringstatechange", check);
          resolve();
        };
        const check = (): void => {
          if (this.pc.iceGatheringState === "complete") done();
        };
        const timer = window.setTimeout(done, GATHER_TIMEOUT_MS);
        this.pc.addEventListener("icegatheringstatechange", check);
      });
    }
    const sdp = this.pc.localDescription?.sdp;
    if (!sdp) throw new Error("Could not create a connection code.");
    return encodeSignal({ type, sdp });
  }
}

/**
 * Browsers hide local IP addresses until the page has media permission.
 * Asking for the camera first makes local pairing far more reliable.
 */
export async function primeCamera(): Promise<void> {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true });
    stream.getTracks().forEach((track) => track.stop());
  } catch {
    // Players without a camera can still pair by copy and paste.
  }
}
