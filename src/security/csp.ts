/**
 * Content-Security-Policy för den byggda sidan (#28). Appen får bara prata med sig
 * själv och med Spotify: inloggning, Web API, Web Playback SDK och skivomslag.
 * Inga externa typsnitt, CDN:er eller analysverktyg.
 */
const DIRECTIVES: readonly (readonly string[])[] = [
  ['default-src', "'self'"],
  ['script-src', "'self'", 'https://sdk.scdn.co'],
  ['style-src', "'self'"],
  ['img-src', "'self'", 'data:', 'https://i.scdn.co'],
  // Egna ljudfiler spelas från webbläsarens minne (#30).
  ['media-src', "'self'", 'blob:'],
  ['connect-src', "'self'", 'https://accounts.spotify.com', 'https://api.spotify.com'],
  ['frame-src', 'https://sdk.scdn.co'],
  ['object-src', "'none'"],
  ['base-uri', "'self'"],
  ['form-action', "'self'"],
];

export const CONTENT_SECURITY_POLICY = DIRECTIVES.map((parts) => parts.join(' ')).join('; ');

const CSP_META = `<meta http-equiv="Content-Security-Policy" content="${CONTENT_SECURITY_POLICY}" />`;

/** Lägger policyn först i head, direkt efter teckenkodningen, så att den gäller allt som följer. */
export function withCsp(html: string): string {
  return html.replace(/(<meta charset="[^"]*"\s*\/?>)/, `$1\n    ${CSP_META}`);
}
