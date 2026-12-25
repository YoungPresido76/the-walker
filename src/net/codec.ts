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
