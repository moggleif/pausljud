/** Ett Client ID från Spotify är 32 hexadecimala tecken. */
export function isValidClientId(id: string): boolean {
  return /^[0-9a-f]{32}$/i.test(id.trim());
}
