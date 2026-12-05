/** PKCE (RFC 7636): inloggning utan hemlig nyckel i webbläsaren. */

const VERIFIER_BYTES = 64; // ger 86 tecken, inom gränsen 43–128
const STATE_BYTES = 16;

const randomBytes = (length: number) => crypto.getRandomValues(new Uint8Array(length));

export function base64Url(bytes: ArrayBuffer | Uint8Array): string {
  const array = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = '';
  for (const byte of array) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export const createVerifier = () => base64Url(randomBytes(VERIFIER_BYTES));
export const createState = () => base64Url(randomBytes(STATE_BYTES));

export async function challengeFor(verifier: string): Promise<string> {
  return base64Url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
}
