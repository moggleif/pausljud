import { describe, expect, it, vi } from 'vitest';
import { withDefaultButtons } from '../app/buttons';
import { LANG_STORAGE_KEY } from '../i18n';
import { parseAppData, SCHEMA_VERSION } from '../model/model';
import { STORAGE_KEYS } from '../spotify/loginHint';
import { memoryStore } from '../test/memoryStore';
import { createBackup, deliverFile, exportFileName, type ExportFile } from './backup';

const TRACK = {
  uri: 'spotify:track:4cOdK2wGLETKBW3PvgPWqT',
  name: 'Segerlåten',
  artists: 'Bandet',
  durationMs: 200_000,
  image: '',
};

function appData() {
  const data = withDefaultButtons(parseAppData({ schemaVersion: SCHEMA_VERSION }));
  const profile = data.profiles[0]!;
  return {
    ...data,
    settings: { volume: 55, fadeMs: 1_500 },
    profiles: [
      { ...profile, homeTeam: 'Hemma', tracks: [TRACK] },
      { ...profile, id: 'andra', name: 'Andra' },
    ],
  };
}

const TOKENS = JSON.stringify({ accessToken: 'A', refreshToken: 'R', expiresAt: 1 });

function savedStore() {
  return memoryStore({
    [STORAGE_KEYS.clientId]: '0123456789abcdef0123456789abcdef',
    [STORAGE_KEYS.tokens]: TOKENS,
    [LANG_STORAGE_KEY]: 'en',
  });
}

const NOW = new Date(2026, 11, 5, 21, 30);

describe('#24 full säkerhetskopia', () => {
  it('#24 exporten innehåller alla profiler, knappar, låtar, inställningar och Client ID', () => {
    const data = appData();
    const file = createBackup({ data, store: savedStore(), includeLogin: false, now: NOW });
    expect(file.format).toBe('pausljud');
    expect(file.kind).toBe('backup');
    expect(file.data).toEqual(data);
    expect(file.data.profiles).toHaveLength(2);
    expect(file.data.profiles[0]!.buttons.length).toBeGreaterThan(0);
    expect(file.data.profiles[0]!.tracks).toEqual([TRACK]);
    expect(file.data.settings).toEqual({ volume: 55, fadeMs: 1_500 });
    expect(file.spotify.clientId).toBe('0123456789abcdef0123456789abcdef');
    expect(file.lang).toBe('en');
  });

  it('#24 inloggningen följer inte med utan kryss', () => {
    const file = createBackup({
      data: appData(),
      store: savedStore(),
      includeLogin: false,
      now: NOW,
    });
    expect(file.spotify.tokens).toBeNull();
    expect(JSON.stringify(file)).not.toContain('refreshToken');
  });

  it('#24 inloggningen följer med när kryssrutan är ikryssad', () => {
    const file = createBackup({
      data: appData(),
      store: savedStore(),
      includeLogin: true,
      now: NOW,
    });
    expect(file.spotify.tokens).toBe(TOKENS);
  });

  it('#24 utan sparad inloggning blir den tom även med kryss', () => {
    const file = createBackup({
      data: appData(),
      store: memoryStore(),
      includeLogin: true,
      now: NOW,
    });
    expect(file.spotify).toEqual({ clientId: '', tokens: null });
    expect(file.lang).toBeNull();
  });

  it('#24 exporten har tid och version', () => {
    const file = createBackup({
      data: appData(),
      store: savedStore(),
      includeLogin: false,
      now: NOW,
    });
    expect(file.exportedAt).toBe(NOW.toISOString());
    expect(file.schemaVersion).toBe(SCHEMA_VERSION);
  });

  it('#24 filnamnet innehåller datum', () => {
    expect(exportFileName('backup', NOW)).toBe('pausljud-sakerhetskopia-2026-12-05.json');
    expect(exportFileName('backup', new Date(2027, 0, 9))).toBe(
      'pausljud-sakerhetskopia-2027-01-09.json',
    );
  });
});

describe('#24 filen lämnas över', () => {
  const FILE: ExportFile = { name: 'pausljud-sakerhetskopia-2026-12-05.json', text: '{"a":1}' };

  it('#24 delningsmenyn används där den stöds', async () => {
    const share = vi.fn(async () => {});
    const download = vi.fn();
    const result = await deliverFile(FILE, { share, canShare: () => true, download });
    expect(result).toBe('shared');
    expect(download).not.toHaveBeenCalled();
    const shared = (share.mock.calls[0] as unknown as [{ files: File[] }])[0].files[0]!;
    expect(shared.name).toBe(FILE.name);
    expect(shared.type).toBe('application/json');
    expect(await shared.text()).toBe(FILE.text);
  });

  it('#24 annars laddas filen ner', async () => {
    const share = vi.fn(async () => {});
    const download = vi.fn();
    const result = await deliverFile(FILE, { share, canShare: () => false, download });
    expect(result).toBe('downloaded');
    expect(share).not.toHaveBeenCalled();
    const [name, blob] = download.mock.calls[0] as [string, Blob];
    expect(name).toBe(FILE.name);
    expect(await blob.text()).toBe(FILE.text);
  });

  it('#24 utan delningsmeny laddas filen ner', async () => {
    const download = vi.fn();
    expect(await deliverFile(FILE, { download })).toBe('downloaded');
    expect(download).toHaveBeenCalledOnce();
  });

  it('#24 avbruten delning laddar inte ner', async () => {
    const abort = Object.assign(new Error('avbrutet'), { name: 'AbortError' });
    const download = vi.fn();
    const result = await deliverFile(FILE, {
      share: () => Promise.reject(abort),
      canShare: () => true,
      download,
    });
    expect(result).toBe('cancelled');
    expect(download).not.toHaveBeenCalled();
  });

  it('#24 misslyckad delning laddar ner i stället', async () => {
    const download = vi.fn();
    const result = await deliverFile(FILE, {
      share: () => Promise.reject(new Error('NotAllowed')),
      canShare: () => true,
      download,
    });
    expect(result).toBe('downloaded');
    expect(download).toHaveBeenCalledOnce();
  });
});
