import { describe, expect, it, vi } from 'vitest';
import { appUrl, shareApp } from './shareApp';

const DATA = { title: 'Pausljud', text: 'Musik från sekretariatet.', url: 'https://pausljud.se/' };

describe('#280 dela Pausljud, som i Libell', () => {
  it('#280 med Web Share öppnas delningen med titel, mening och adress', async () => {
    const share = vi.fn(async () => {});
    const writeText = vi.fn(async () => {});
    expect(await shareApp({ share, writeText }, DATA)).toBe('shared');
    expect(share).toHaveBeenCalledWith(DATA);
    expect(writeText).not.toHaveBeenCalled();
  });

  it('#280 stängs delningsmenyn händer inget mer', async () => {
    const writeText = vi.fn(async () => {});
    const share = vi.fn(async () => {
      throw new DOMException('avbruten', 'AbortError');
    });
    expect(await shareApp({ share, writeText }, DATA)).toBe('shared');
    expect(writeText).not.toHaveBeenCalled();
  });

  it('#280 utan Web Share kopieras adressen', async () => {
    const writeText = vi.fn(async () => {});
    expect(await shareApp({ writeText }, DATA)).toBe('copied');
    expect(writeText).toHaveBeenCalledWith(DATA.url);
  });

  it('#280 utan urklipp visas adressen', async () => {
    expect(await shareApp({}, DATA)).toBe('shown');
    const writeText = vi.fn(async () => {
      throw new Error('nekad');
    });
    expect(await shareApp({ writeText }, DATA)).toBe('shown');
  });

  it('#280 adressen är appens egen, utan sökväg till en fil, fråga eller #', () => {
    expect(appUrl('https://pausljud.se/?code=x#dela=abc')).toBe('https://pausljud.se/');
    expect(appUrl('https://moggleif.github.io/pausljud/index.html')).toBe(
      'https://moggleif.github.io/pausljud/',
    );
  });
});
