export type DecodeResult = { ok: true; value: string } | { ok: false; error: "invalid" | "length" | "chars" };

export function encodeBase64(text: string, urlSafe = false): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  const chunkSize = 0x8000;
  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize));
  }
  let output = btoa(binary);
  if (urlSafe) output = output.replace(/\+/gu, "-").replace(/\//gu, "_").replace(/=+$/u, "");
  return output;
}

export function decodeBase64(input: string): DecodeResult {
  try {
    let clean = input.replace(/\s+/gu, "").replace(/-/gu, "+").replace(/_/gu, "/");
    const remainder = clean.length % 4;
    if (remainder === 1) return { ok: false, error: "length" };
    if (remainder === 2) clean += "==";
    else if (remainder === 3) clean += "=";
    if (!/^[A-Za-z0-9+/]*={0,2}$/u.test(clean)) return { ok: false, error: "chars" };
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
    return { ok: true, value: new TextDecoder("utf-8", { fatal: false }).decode(bytes) };
  } catch {
    return { ok: false, error: "invalid" };
  }
}

export type UrlMode = "component" | "uri";

export function encodeUrl(text: string, mode: UrlMode): string {
  return mode === "uri" ? encodeURI(text) : encodeURIComponent(text);
}

export function decodeUrl(text: string): DecodeResult {
  try {
    return { ok: true, value: decodeURIComponent(text.replace(/\+/gu, " ")) };
  } catch {
    return { ok: false, error: "invalid" };
  }
}
