// HMAC helpers on Web Crypto, so they work in Node and Edge routes.

const enc = new TextEncoder();

function secret() {
  const s = process.env.RECEIPTS_SECRET;
  if (!s) throw new Error('RECEIPTS_SECRET is not set');
  return s;
}

function b64url(bytes: ArrayBuffer | Uint8Array) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let bin = '';
  arr.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function encodeJson(obj: unknown) {
  return b64url(enc.encode(JSON.stringify(obj)));
}

export function decodeJson<T>(s: string): T | null {
  try {
    const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes)) as T;
  } catch {
    return null;
  }
}

export async function hmac(data: string) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret()), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(data));
  return b64url(sig).slice(0, 32);
}

export async function checkHmac(data: string, mac: string | null | undefined) {
  if (!mac) return false;
  return (await hmac(data)) === mac;
}

// "Verified owner" token: proves this address signed our message once.
export const ownerToken = (address: string) => hmac(`owner:${address}`);
export const isOwnerToken = (address: string, v?: string | null) => checkHmac(`owner:${address}`, v);
