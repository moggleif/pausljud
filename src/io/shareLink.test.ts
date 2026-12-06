import { describe, expect, it } from 'vitest';
import { withDefaultButtons } from '../app/buttons';
import { ModelError, parseAppData, SCHEMA_VERSION } from '../model/model';
import { createShare } from './share';
import { decodeShareCode, encodeShareLink, shareCodeIn } from './shareLink';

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
