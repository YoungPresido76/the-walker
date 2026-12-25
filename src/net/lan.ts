import { decodeSignal, encodeSignal } from "./codec";
import type { Link } from "./link";

const GATHER_TIMEOUT_MS = 3000;

/** Direct WebRTC link between devices on the same network, paired by QR code. */
export class LanLink implements Link {
  onData: (data: string) => void = () => {};
  onClose: () => void = () => {};
  onOpen: () => void = () => {};

  private readonly pc = new RTCPeerConnection({ iceServers: [] });
  private readonly channel: RTCDataChannel;
  private closed = false;

  constructor() {
    this.channel = this.pc.createDataChannel("game", { negotiated: true, id: 0 });
    this.channel.addEventListener("open", () => this.onOpen());
    this.channel.addEventListener("message", (event: MessageEvent<unknown>) => {
      if (typeof event.data === "string") this.onData(event.data);
    });
    this.channel.addEventListener("close", () => this.drop());
    this.pc.addEventListener("connectionstatechange", () => {
      if (this.pc.connectionState === "failed") this.drop();
    });
  }

  async createOffer(): Promise<string> {
    await this.pc.setLocalDescription(await this.pc.createOffer());
    return this.localCode("offer");
  }

  async acceptOffer(code: string): Promise<string> {
    await this.pc.setRemoteDescription(await decodeSignal(code, "offer"));
    await this.pc.setLocalDescription(await this.pc.createAnswer());
    return this.localCode("answer");
  }

  async acceptAnswer(code: string): Promise<void> {
    await this.pc.setRemoteDescription(await decodeSignal(code, "answer"));
  }

  send(data: string): void {
    if (this.channel.readyState === "open") this.channel.send(data);
  }

  close(): void {
    this.closed = true;
    this.channel.close();
    this.pc.close();
  }

  private drop(): void {
    if (this.closed) return;
    this.close();
    this.onClose();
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
