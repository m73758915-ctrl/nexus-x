"use client";

/**
 * A shared deck or note travels inside the link itself: the content is
 * compressed and packed into the URL fragment, so nothing is stored on a
 * server and nothing is logged. The fragment never leaves the browser.
 */

export type SharePayload =
  | { v: 1; kind: "deck"; title: string; cards: { f: string; b: string }[] }
  | { v: 1; kind: "note"; title: string; body: string };

const MAX_CARDS = 400;
const MAX_FIELD = 4000;
const MAX_BODY = 40000;

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let index = 0; index < bytes.length; index += 1) binary += String.fromCharCode(bytes[index]);
  return btoa(binary).replace(/\+/gu, "-").replace(/\//gu, "_").replace(/=+$/u, "");
}

function fromBase64Url(value: string): Uint8Array {
  const normalised = value.replace(/-/gu, "+").replace(/_/gu, "/");
  const padded = normalised + "=".repeat((4 - (normalised.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

async function deflate(bytes: Uint8Array): Promise<Uint8Array | null> {
  if (typeof CompressionStream === "undefined") return null;
  try {
    const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new CompressionStream("deflate"));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  } catch {
    return null;
  }
}

async function inflate(bytes: Uint8Array): Promise<Uint8Array | null> {
  if (typeof DecompressionStream === "undefined") return null;
  try {
    const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate"));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  } catch {
    return null;
  }
}

export async function encodeShare(payload: SharePayload): Promise<string> {
  const raw = new TextEncoder().encode(JSON.stringify(payload));
  const packed = await deflate(raw);
  return packed ? `z${toBase64Url(packed)}` : `p${toBase64Url(raw)}`;
}

function validate(value: unknown): SharePayload | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (record.v !== 1) return null;
  const title = typeof record.title === "string" ? record.title.slice(0, 200) : "";

  if (record.kind === "deck" && Array.isArray(record.cards)) {
    const cards = record.cards
      .filter((card): card is { f: string; b: string } => {
        if (!card || typeof card !== "object") return false;
        const item = card as Record<string, unknown>;
        return typeof item.f === "string" && typeof item.b === "string";
      })
      .slice(0, MAX_CARDS)
      .map((card) => ({ f: card.f.slice(0, MAX_FIELD), b: card.b.slice(0, MAX_FIELD) }));
    if (cards.length === 0) return null;
    return { v: 1, kind: "deck", title, cards };
  }

  if (record.kind === "note" && typeof record.body === "string") {
    return { v: 1, kind: "note", title, body: record.body.slice(0, MAX_BODY) };
  }

  return null;
}

export async function decodeShare(value: string): Promise<SharePayload | null> {
  const trimmed = value.trim();
  if (trimmed.length < 2) return null;
  const flag = trimmed.slice(0, 1);
  let bytes: Uint8Array | null;
  try {
    bytes = fromBase64Url(trimmed.slice(1));
  } catch {
    return null;
  }
  if (flag === "z") bytes = await inflate(bytes);
  else if (flag !== "p") return null;
  if (!bytes) return null;

  try {
    return validate(JSON.parse(new TextDecoder().decode(bytes)));
  } catch {
    return null;
  }
}

/** The fragment carries the payload, so it is never sent to the server or a log. */
export function shareHref(encoded: string): string {
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  return `${origin}/share#d=${encoded}`;
}

export function shareText(payload: SharePayload): string {
  if (payload.kind === "note") {
    return [payload.title, "", payload.body].join("\n").trim();
  }
  return payload.cards.map((card) => `${card.f} — ${card.b}`).join("\n");
}
