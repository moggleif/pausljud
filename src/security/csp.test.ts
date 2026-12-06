import { describe, expect, it } from 'vitest';
import { CONTENT_SECURITY_POLICY, withCsp } from './csp';

const SPOTIFY_HOSTS = ['accounts.spotify.com', 'api.spotify.com', 'sdk.scdn.co', 'i.scdn.co'];

/** Delar upp policyn i direktiv med sina källor. */
function directives(policy: string): Map<string, string[]> {
  return new Map(
    policy
      .split(';')
      .map((part) => part.trim().split(/\s+/))
      .filter(([name]) => name)
      .map(([name = '', ...sources]) => [name, sources]),
  );
}

const hostsIn = (sources: string[]) =>
  sources.filter((s) => s.startsWith('https:') || s.includes('.')).map((s) => new URL(s).host);

describe('#28 Content-Security-Policy', () => {
  const policy = directives(CONTENT_SECURITY_POLICY);

  it('#28 policyn tillåter bara appen själv och Spotifys domäner', () => {
    const hosts = [...policy.values()].flatMap(hostsIn);
    expect(hosts.length).toBeGreaterThan(0);
    for (const host of hosts) expect(SPOTIFY_HOSTS).toContain(host);
    expect(policy.get('default-src')).toEqual(["'self'"]);
  });

  it('#28 policyn tillåter ingen inbäddad eller främmande kod', () => {
    const all = [...policy.values()].flat();
    expect(all).not.toContain("'unsafe-inline'");
    expect(all).not.toContain("'unsafe-eval'");
    expect(all).not.toContain('*');
    expect(all).not.toContain('https:');
    expect(policy.get('object-src')).toEqual(["'none'"]);
    expect(policy.get('base-uri')).toEqual(["'self'"]);
  });

  it('#28 Spotify får det som inloggning, API, spelare och omslag behöver', () => {
    expect(policy.get('connect-src')).toEqual(
      expect.arrayContaining(['https://accounts.spotify.com', 'https://api.spotify.com']),
    );
    expect(policy.get('script-src')).toContain('https://sdk.scdn.co');
    expect(policy.get('frame-src')).toContain('https://sdk.scdn.co');
    expect(policy.get('img-src')).toContain('https://i.scdn.co');
  });

  it('#30 egna ljudfiler får spelas från webbläsarens minne', () => {
    expect(policy.get('media-src')).toEqual(["'self'", 'blob:']);
  });

  it('#28 byggets index.html får policyn först i head', () => {
    const html =
      '<!doctype html><html><head>\n<meta charset="utf-8" />\n</head><body></body></html>';
    const result = withCsp(html);
    expect(result).toContain(
      `<meta http-equiv="Content-Security-Policy" content="${CONTENT_SECURITY_POLICY}" />`,
    );
    expect(result.indexOf('Content-Security-Policy')).toBeLessThan(result.indexOf('</head>'));
    expect(result.indexOf('charset')).toBeLessThan(result.indexOf('Content-Security-Policy'));
  });
});
