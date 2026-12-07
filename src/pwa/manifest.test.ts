import { describe, expect, it } from 'vitest';
import { MANIFEST } from './manifest';

describe('#34 manifestet', () => {
  it('#34 manifestet har namn, ikoner och display: standalone', () => {
    expect(MANIFEST.name).toBe('Pausljud');
    expect(MANIFEST.short_name).toBe('Pausljud');
    expect(MANIFEST.display).toBe('standalone');
    expect(MANIFEST.icons.length).toBeGreaterThan(0);
    for (const icon of MANIFEST.icons) {
      expect(icon.src).not.toMatch(/^\/|^https?:/);
      expect(icon.sizes).toBeTruthy();
      expect(icon.type).toBeTruthy();
    }
  });

  it('#34 appen startar där den ligger, även under /pausljud/', () => {
    expect(MANIFEST.start_url).toBe('./');
    expect(MANIFEST.scope).toBe('./');
  });

  it('#34 färgerna är giltiga', () => {
    expect(MANIFEST.theme_color).toMatch(/^#[0-9a-f]{6}$/i);
    expect(MANIFEST.background_color).toMatch(/^#[0-9a-f]{6}$/i);
  });
});

describe('#278 PNG-ikoner, som i Libell', () => {
  it('#278 manifestet har PNG-ikoner i 192 och 512, och en maskbar 512', () => {
    const png = MANIFEST.icons.filter((icon) => icon.type === 'image/png');
    const sizes = (purpose: string) =>
      png.filter((icon) => icon.purpose === purpose).map((icon) => icon.sizes);
    expect(sizes('any')).toEqual(expect.arrayContaining(['192x192', '512x512']));
    expect(sizes('maskable')).toEqual(['512x512']);
  });
});
