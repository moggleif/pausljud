import { signal } from '@preact/signals';
import { describe, expect, it, vi } from 'vitest';
import { withDefaultButtons } from '../app/buttons';
import { LANG_STORAGE_KEY } from '../i18n';
import { ModelError, parseAppData, SCHEMA_VERSION } from '../model/model';
import type { AppData } from '../model/types';
import { STORAGE_KEYS } from '../spotify/loginHint';
import { memoryStore } from '../test/memoryStore';
import { createArchive } from './archive';
import { createBackup } from './backup';
import { createImporter } from './import';
import { createShare } from './share';
import { withoutPresetSongs } from '../test/withoutPresetSongs';

const TRACK = {
  uri: 'spotify:track:4cOdK2wGLETKBW3PvgPWqT',
  name: 'Segerlåten',
  artists: 'Bandet',
  durationMs: 200_000,
  image: '',
};
const TRACK_2 = { ...TRACK, uri: 'spotify:track:1234567890123456789012', name: 'Tvåan' };
const MY_CLIENT = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
const OTHER_CLIENT = 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb';
const NOW = new Date(2026, 11, 5);

function sourceData(): AppData {
  const data = withoutPresetSongs(
    withDefaultButtons(parseAppData({ schemaVersion: SCHEMA_VERSION })),
  );
  const profile = data.profiles[0]!;
  return {
    ...data,
    settings: { volume: 40, fadeMs: 3_000 },
    profiles: [{ ...profile, homeTeam: 'Källan', tracks: [TRACK, TRACK_2] }],
  };
}

function target() {
  const start = parseAppData({ schemaVersion: SCHEMA_VERSION });
  const app = { data: signal<AppData>(start), update: vi.fn() };
  app.update.mockImplementation((change: (d: AppData) => AppData) => {
    app.data.value = change(app.data.value);
  });
  const store = memoryStore({
    [STORAGE_KEYS.clientId]: MY_CLIENT,
    [STORAGE_KEYS.tokens]: '{"mine":true}',
    [LANG_STORAGE_KEY]: 'sv',
  });
  const setLang = vi.fn();
  const importer = createImporter({ app, store, setLang });
  return { app, store, setLang, importer, start };
}

function backupText(includeLogin = false) {
  const store = memoryStore({
    [STORAGE_KEYS.clientId]: OTHER_CLIENT,
    [STORAGE_KEYS.tokens]: '{"theirs":true}',
    [LANG_STORAGE_KEY]: 'en',
  });
  return JSON.stringify(createBackup({ data: sourceData(), store, includeLogin, now: NOW }));
}

const shareText = () => JSON.stringify(createShare({ data: sourceData(), now: NOW }));

const codeOf = (run: () => unknown) => {
  try {
    run();
  } catch (e) {
    return e instanceof ModelError ? e.code : 'other';
  }
  return null;
};

describe('#26 import med validering', () => {
  it('#26 sammanfattningen visar antal knappar och låtar', () => {
    const { importer } = target();
    const pending = importer.prepare(shareText());
    expect(pending.kind).toBe('share');
    expect(pending.summary).toEqual({
      buttons: sourceData().profiles[0]!.buttons.length,
      tracks: 2,
    });
  });

  it('#26 inget sparas innan användaren bekräftat', () => {
    const { importer, app, store, setLang, start } = target();
    importer.prepare(backupText(true));
    expect(app.update).not.toHaveBeenCalled();
    expect(app.data.value).toEqual(start);
    expect(store.get(STORAGE_KEYS.clientId)).toBe(MY_CLIENT);
    expect(store.get(STORAGE_KEYS.tokens)).toBe('{"mine":true}');
    expect(setLang).not.toHaveBeenCalled();
  });

  it('#26 en delningsfil behåller egna Spotify-uppgifter och eget språk', () => {
    const { importer, app, store, setLang } = target();
    importer.prepare(shareText()).confirm();
    const profile = app.data.value.profiles.find((p) => p.id === app.data.value.activeProfileId)!;
    expect(profile.tracks).toEqual([TRACK, TRACK_2]);
    expect(profile.homeTeam).toBe('Källan');
    expect(store.get(STORAGE_KEYS.clientId)).toBe(MY_CLIENT);
    expect(store.get(STORAGE_KEYS.tokens)).toBe('{"mine":true}');
    expect(setLang).not.toHaveBeenCalled();
  });

  it('#26 en delningsfil behåller egna inställningar', () => {
    const { importer, app, start } = target();
    importer.prepare(shareText()).confirm();
    expect(app.data.value.settings).toEqual(start.settings);
  });

  it('#26 en säkerhetskopia återställer allt', () => {
    const { importer, app, store, setLang } = target();
    importer.prepare(backupText(true)).confirm();
    expect(app.data.value).toEqual(sourceData());
    expect(store.get(STORAGE_KEYS.clientId)).toBe(OTHER_CLIENT);
    expect(store.get(STORAGE_KEYS.tokens)).toBe('{"theirs":true}');
    expect(setLang).toHaveBeenCalledWith('en');
  });

  it('#26 en säkerhetskopia utan inloggning från ett annat Client ID loggar ut', () => {
    const { importer, store } = target();
    importer.prepare(backupText(false)).confirm();
    expect(store.get(STORAGE_KEYS.clientId)).toBe(OTHER_CLIENT);
    expect(store.get(STORAGE_KEYS.tokens)).toBeNull();
  });

  it('#26 en fil som inte är från Pausljud ger tydligt fel', () => {
    const { importer } = target();
    expect(codeOf(() => importer.prepare('inte json'))).toBe('notPausljud');
    expect(codeOf(() => importer.prepare('{"hej":1}'))).toBe('notPausljud');
    expect(codeOf(() => importer.prepare('[]'))).toBe('notPausljud');
    const wrongKind = { ...(JSON.parse(shareText()) as object), kind: 'annat' };
    expect(codeOf(() => importer.prepare(JSON.stringify(wrongKind)))).toBe('notPausljud');
  });

  it('#26 en fil från en nyare version ger eget fel', () => {
    const { importer } = target();
    const newer = { ...(JSON.parse(shareText()) as object), schemaVersion: SCHEMA_VERSION + 1 };
    expect(codeOf(() => importer.prepare(JSON.stringify(newer)))).toBe('tooNew');
  });

  it('#26 filen valideras innan något sparas', () => {
    const { importer, app } = target();
    const file = JSON.parse(backupText()) as { data: { profiles: unknown[] } };
    file.data.profiles = [{ id: 'p', buttons: [{ id: 'b', color: 'javascript:alert(1)' }] }];
    importer.prepare(JSON.stringify(file)).confirm();
    expect(JSON.stringify(app.data.value)).not.toContain('javascript:');
  });

  it('#26 ogiltiga Spotify-uppgifter och språk i filen tas inte med', () => {
    const { importer, store, setLang } = target();
    const file = JSON.parse(backupText(true)) as Record<string, unknown>;
    file.spotify = { clientId: '<script>', tokens: 42 };
    file.lang = 'xx';
    importer.prepare(JSON.stringify(file)).confirm();
    expect(store.get(STORAGE_KEYS.clientId)).toBeNull();
    expect(store.get(STORAGE_KEYS.tokens)).toBeNull();
    expect(setLang).not.toHaveBeenCalled();
  });
});

describe('#31 import av ZIP med ljudfiler', () => {
  function localSource(): AppData {
    const data = sourceData();
    const local = { uri: 'local:tuta', name: 'Tuta', artists: '', durationMs: 3_000, image: '' };
    return { ...data, profiles: [{ ...data.profiles[0]!, tracks: [TRACK, local] }] };
  }

  async function zipOf(files: { id: string; blob: Blob }[]) {
    const text = JSON.stringify(createShare({ data: localSource(), now: NOW }));
    return new Uint8Array(await (await createArchive({ text, files })).arrayBuffer());
  }

  function withAudio() {
    const t = target();
    const saved = new Map<string, Blob>();
    const importer = createImporter({
      app: t.app,
      store: t.store,
      setLang: t.setLang,
      saveAudio: async (id, blob) => {
        saved.set(id, blob);
      },
    });
    return { ...t, importer, saved };
  }

  it('#31 ljudfilerna sparas först när användaren bekräftat', async () => {
    const { importer, saved, app } = withAudio();
    const pending = await importer.prepareArchive(
      await zipOf([{ id: 'tuta', blob: new Blob([new Uint8Array([1, 2])]) }]),
    );
    expect(pending.summary.tracks).toBe(2);
    expect(pending.summary.files).toBe(1);
    expect(saved.size).toBe(0);
    await pending.confirm();
    expect([...saved.keys()]).toEqual(['tuta']);
    expect(app.data.value.profiles.some((p) => p.tracks.some((t) => t.uri === 'local:tuta'))).toBe(
      true,
    );
  });

  it('#31 filer som ingen låt använder sparas inte', async () => {
    const { importer, saved } = withAudio();
    const pending = await importer.prepareArchive(
      await zipOf([{ id: 'okand', blob: new Blob([new Uint8Array([1])]) }]),
    );
    await pending.confirm();
    expect(saved.size).toBe(0);
  });

  it('#31 trasig ZIP ger tydligt fel och inget sparas', async () => {
    const { importer, saved, app } = withAudio();
    const zip = await zipOf([{ id: 'tuta', blob: new Blob([new Uint8Array([1, 2])]) }]);
    const error = await importer
      .prepareArchive(zip.slice(0, zip.length - 30))
      .catch((e: unknown) => e);
    expect((error as ModelError).code).toBe('notPausljud');
    expect(saved.size).toBe(0);
    expect(app.update).not.toHaveBeenCalled();
  });
});
