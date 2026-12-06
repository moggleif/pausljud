import { describe, expect, it, vi } from 'vitest';
import { withDefaultButtons } from '../app/buttons';
import { ModelError, parseAppData, SCHEMA_VERSION } from '../model/model';
import { createShare } from './share';
import { decodeShareCode, deliverLink, encodeShareLink, shareCodeIn } from './shareLink';

const PAGE = 'https://pausljud.se/';
const NOW = new Date(2026, 11, 6, 21, 0);

function share() {
  const data = withDefaultButtons(parseAppData({ schemaVersion: SCHEMA_VERSION }));
  const profile = { ...data.profiles[0]!, name: 'P13', homeTeam: 'Tigrarna' };
  return createShare({ data: { ...data, profiles: [profile] }, now: NOW });
}

describe('#249 dela med en länk', () => {
  it('#249 en profil blir en länk och tillbaka', async () => {
    const file = share();
    const link = await encodeShareLink(`${PAGE}?x=1#annat`, file);
    expect(link.startsWith(`${PAGE}#dela=`)).toBe(true);
    const code = shareCodeIn(link);
    expect(code).not.toBeNull();
    expect(JSON.parse(await decodeShareCode(code!))).toEqual(file);
  });

  it('#249 länken bär inga Spotify-uppgifter', async () => {
    const link = await encodeShareLink(PAGE, share());
    const text = await decodeShareCode(shareCodeIn(link)!);
    expect(text).not.toMatch(/clientId|tokens|spotify"/);
  });

  it('#249 en adress utan länk ger ingen kod', () => {
    expect(shareCodeIn(PAGE)).toBeNull();
    expect(shareCodeIn(`${PAGE}#annat=1`)).toBeNull();
    expect(shareCodeIn(`${PAGE}?code=KOD&state=S`)).toBeNull();
  });

  it.each(['', 'inte-en-länk', 'AAAA'])('#249 en trasig länk (%j) ger fel', async (code) => {
    await expect(decodeShareCode(code)).rejects.toBeInstanceOf(ModelError);
  });
});

describe('#249 länken till delningsmenyn eller kopierad', () => {
  const LINK = 'https://pausljud.se/#dela=KOD';

  it('#249 med delningsmenyn delas länken', async () => {
    const share = vi.fn(async () => {});
    const copy = vi.fn(async () => {});
    expect(await deliverLink(LINK, { share, copy })).toBe('shared');
    expect(share).toHaveBeenCalledWith({ url: LINK, title: 'Pausljud' });
    expect(copy).not.toHaveBeenCalled();
  });

  it('#249 utan delningsmenyn kopieras länken', async () => {
    const copy = vi.fn(async () => {});
    expect(await deliverLink(LINK, { copy })).toBe('copied');
    expect(copy).toHaveBeenCalledWith(LINK);
  });

  it('#249 avbryter man delningsmenyn händer inget mer', async () => {
    const share = vi.fn(async () => {
      throw new DOMException('avbruten', 'AbortError');
    });
    const copy = vi.fn(async () => {});
    expect(await deliverLink(LINK, { share, copy })).toBe('cancelled');
    expect(copy).not.toHaveBeenCalled();
  });

  it('#249 fungerar inte delningsmenyn kopieras länken, och går inget blir det fel', async () => {
    const share = vi.fn(async () => {
      throw new Error('inte tillåtet');
    });
    expect(await deliverLink(LINK, { share, copy: async () => {} })).toBe('copied');
    expect(
      await deliverLink(LINK, {
        copy: async () => {
          throw new Error('nekad');
        },
      }),
    ).toBe('failed');
  });
});
