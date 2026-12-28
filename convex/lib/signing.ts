/**
 * HMAC-SHA256 signing for traffic between Convex and n8n.
 *
 * Each direction has its own secret, so a leak on one side can't be used to
 * forge traffic for the other.
 */
const encoder = new TextEncoder();

/** Requests older (or newer) than this are rejected, which limits replays. */
export const MAX_CLOCK_SKEW_MS = 5 * 60 * 1000;

async function importKey(secret: string, usage: "sign" | "verify") {
  return await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    [usage],
  );
}

export async function sign(secret: string, message: string): Promise<string> {
  const key = await importKey(secret, "sign");
  const digest = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function verify(secret: string, message: string, signature: string): Promise<boolean> {
  if (!/^[0-9a-f]{64}$/.test(signature)) return false;
  const bytes = Uint8Array.from(signature.match(/../g)!, (pair) => parseInt(pair, 16));
  const key = await importKey(secret, "verify");
  // subtle.verify compares in constant time, so timing reveals nothing.
  return await crypto.subtle.verify("HMAC", key, bytes, encoder.encode(message));
}

/**
 * The exact text n8n signs. Including the method and path stops a signature
 * for one endpoint from being reused on another.
 */
export function canonicalRequest(timestamp: string, method: string, path: string, body: string) {
  return `${timestamp}.${method}.${path}.${body}`;
}

export function isFresh(timestamp: string, now = Date.now()): boolean {
  return /^\d{13}$/.test(timestamp) && Math.abs(now - Number(timestamp)) <= MAX_CLOCK_SKEW_MS;
}

/** Reads a secret from the deployment's environment and fails loudly if unset. */
export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing Convex environment variable: ${name}`);
  return value;
}
