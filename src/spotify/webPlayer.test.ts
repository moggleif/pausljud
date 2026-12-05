import { describe, expect, it } from 'vitest';
import { fakeSdk } from '../test/fakeSdk';
import { SpotifyError } from './errors';
import { createWebPlayer } from './webPlayer';

function setup() {
  const { sdk, players } = fakeSdk();
  const web = createWebPlayer({ loadSdk: async () => sdk, getToken: async () => 'TOKEN' });
  return { web, players, player: () => players[0]! };
}

describe('#10 webbläsarspelaren', () => {
  it('#10 spelaren hämtar token från tokenhanteringen', async () => {
    const s = setup();
    await s.web.connect();
    expect(await s.player().requestToken()).toBe('TOKEN');
  });

  it('#10 spelaren är redo med ett enhets-ID när SDK:n säger ready', async () => {
    const s = setup();
    await s.web.connect();
    expect(s.web.status.value).toBe('connecting');
    s.player().emit('ready', { device_id: 'WEB1' });
    expect(s.web.status.value).toBe('ready');
    expect(s.web.deviceId.value).toBe('WEB1');
  });

  it('#10 not_ready tar bort enhets-ID', async () => {
    const s = setup();
    await s.web.connect();
    s.player().emit('ready', { device_id: 'WEB1' });
    s.player().emit('not_ready', { device_id: 'WEB1' });
    expect(s.web.deviceId.value).toBeNull();
    expect(s.web.status.value).toBe('connecting');
  });

  it.each([
    ['initialization_error', 'drm'],
    ['account_error', 'premium'],
    ['authentication_error', 'sdkAuth'],
  ] as const)('#10 %s ger felet %s', async (event, code) => {
    const s = setup();
    await s.web.connect();
    s.player().emit(event, { message: 'x' });
    expect(s.web.status.value).toBe('error');
    expect(s.web.error.value).toBe(code);
  });

  it('#10 playback_error visas men spelaren är fortfarande redo', async () => {
    const s = setup();
    await s.web.connect();
    s.player().emit('ready', { device_id: 'WEB1' });
    s.player().emit('playback_error', { message: 'x' });
    expect(s.web.status.value).toBe('ready');
    expect(s.web.error.value).toBe('playback');
  });

  it('#10 misslyckad laddning av SDK:n ger fel', async () => {
    const web = createWebPlayer({
      loadSdk: async () => {
        throw new SpotifyError('sdkLoad');
      },
      getToken: async () => 'T',
    });
    await web.connect();
    expect(web.status.value).toBe('error');
    expect(web.error.value).toBe('sdkLoad');
  });

  it('#10 connect anropas bara en gång', async () => {
    const s = setup();
    await s.web.connect();
    await s.web.connect();
    expect(s.players).toHaveLength(1);
  });
});
