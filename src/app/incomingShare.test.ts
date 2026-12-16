import { signal } from '@preact/signals';
import { describe, expect, it } from 'vitest';
import { createShare } from '../io/share';
import { ModelError, parseAppData, SCHEMA_VERSION } from '../model/model';
import type { AppData } from '../model/types';
import { withDefaultButtons } from './buttons';
import { createIncomingShare } from './incomingShare';

const NOW = new Date(2026, 11, 6, 21, 0);
const TRACK = {
  uri: 'spotify:track:4cOdK2wGLETKBW3PvgPWqT',
  name: 'Segerlåten',
  artists: 'Bandet',
  durationMs: 200_000,
  image: '',
};
const FILE_TRACK = { ...TRACK, uri: 'local:tuta', name: 'Tuta' };

function sharedText(tracks = [TRACK]) {
  const data = withDefaultButtons(parseAppData({ schemaVersion: SCHEMA_VERSION }));
  const profile = { ...data.profiles[0]!, name: 'P13', homeTeam: 'Tigrarna', tracks };
  return JSON.stringify(createShare({ data: { ...data, profiles: [profile] }, now: NOW }));
}

function setup(initial: AppData, text: string | Error = sharedText(), newcomer?: boolean) {
  const data = signal(initial);
  const app = {
    data,
    update: (change: (d: AppData) => AppData) => {
      data.value = change(data.value);
    },
  };
  const incoming = createIncomingShare({
    code: 'KOD',
    decode: async () => {
      if (text instanceof Error) throw text;
      return text;
    },
    app,
    newId: () => 'ny',
    ...(newcomer === undefined ? {} : { newcomer }),
  });
  return { incoming, data };
}

const empty = () => parseAppData({ schemaVersion: SCHEMA_VERSION });

function used(): AppData {
  const data = empty();
  const profile = data.profiles[0]!;
  return {
    ...data,
    profiles: [{ ...profile, name: 'Egen', tracks: [TRACK], homeTeam: 'Egna' }],
  };
}

describe('#249 en delad länk när appen öppnas', () => {
  it('#249 utan länk finns inget att visa', async () => {
    const data = signal(empty());
    const incoming = createIncomingShare({
      code: null,
      decode: async () => '',
      app: { data, update: () => {} },
      newId: () => 'ny',
    });
    await incoming.load();
    expect(incoming.state.value).toBeNull();
  });

  it('#249 förhandsvisningen visar namnet och antalet knappar och låtar, och sparar inget', async () => {
    const before = used();
    const { incoming, data } = setup(before);
    await incoming.load();
    const state = incoming.state.value;
    expect(state).toMatchObject({ name: 'P13', tracks: 1, localFiles: 0 });
    expect(typeof state === 'object' && state !== null && state.buttons > 0).toBe(true);
    expect(data.value).toBe(before);
  });

  it('#249 egna ljudfiler följer inte med, och förhandsvisningen säger hur många', async () => {
    const { incoming } = setup(empty(), sharedText([TRACK, FILE_TRACK]));
    await incoming.load();
    expect(incoming.state.value).toMatchObject({ localFiles: 1 });
  });

  it('#249 Använd lägger till profilen och väljer den', async () => {
    const { incoming, data } = setup(used());
    await incoming.load();
    incoming.use();
    expect(data.value.profiles.map((p) => p.name)).toEqual(['Egen', 'P13']);
    expect(data.value.activeProfileId).toBe('ny');
    expect(data.value.profiles[1]!.homeTeam).toBe('Tigrarna');
    expect(incoming.state.value).toBeNull();
  });

  it('#249 en ensam tom profil ersätts', async () => {
    const { incoming, data } = setup(empty());
    await incoming.load();
    incoming.use();
    expect(data.value.profiles).toHaveLength(1);
    expect(data.value.profiles[0]!.name).toBe('P13');
    expect(data.value.activeProfileId).toBe(data.value.profiles[0]!.id);
  });

  it('#249 Inte nu stänger utan att spara', async () => {
    const before = used();
    const { incoming, data } = setup(before);
    await incoming.load();
    incoming.dismiss();
    expect(incoming.state.value).toBeNull();
    expect(data.value).toBe(before);
  });

  it.each([new ModelError('notPausljud'), new Error('trasig')])(
    '#249 en trasig länk ger ett meddelande och sparar inget (%s)',
    async (error) => {
      const before = used();
      const { incoming, data } = setup(before, error);
      await incoming.load();
      expect(incoming.state.value).toBe('invalid');
      incoming.dismiss();
      expect(incoming.state.value).toBeNull();
      expect(data.value).toBe(before);
    },
  );

  it('#249 en fil som inte är en delning räknas som trasig', async () => {
    const backup = JSON.stringify({ format: 'pausljud', kind: 'backup', schemaVersion: 1 });
    const { incoming } = setup(used(), backup);
    await incoming.load();
    expect(incoming.state.value).toBe('invalid');
  });
});

describe('#295 delad länk för en ny person', () => {
  it('#295 utan Spotify visas nästa steg efter Använd, och det stängs', async () => {
    const { incoming } = setup(empty(), sharedText(), true);
    await incoming.load();
    expect(incoming.newcomer).toBe(true);
    incoming.use();
    expect(incoming.state.value).toBe('next');
    incoming.dismiss();
    expect(incoming.state.value).toBeNull();
  });

  it('#295 med Spotify kopplat stängs dialogen direkt efter Använd', async () => {
    const { incoming } = setup(empty(), sharedText(), false);
    await incoming.load();
    expect(incoming.newcomer).toBe(false);
    incoming.use();
    expect(incoming.state.value).toBeNull();
  });
});
