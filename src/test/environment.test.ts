import { describe, expect, it } from 'vitest';
import { fakeFetch } from './fakeFetch';
import { fakeSdk } from './fakeSdk';
import { memoryStore } from './memoryStore';

describe('#39 testmiljö', () => {
  it('#39 riktiga nätverksanrop är förbjudna', async () => {
    await expect(fetch('https://api.spotify.com/v1/me')).rejects.toThrow(/förbjudna/);
  });

  it('#39 fakeFetch svarar med registrerat svar och minns anropet', async () => {
    const net = fakeFetch();
    net.on('GET', 'https://api.spotify.com/v1/me', { json: { id: 'anna' } });
    const res = await net.fetch('https://api.spotify.com/v1/me', {
      headers: { Authorization: 'Bearer x' },
    });
    expect(await res.json()).toEqual({ id: 'anna' });
    expect(net.calls[0]).toMatchObject({ method: 'GET', headers: { authorization: 'Bearer x' } });
  });

  it('#39 fakeFetch kan ge felkoder och nätverksfel', async () => {
    const net = fakeFetch();
    net.once('GET', 'https://x.test/a', { status: 429, headers: { 'Retry-After': '1' } });
    net.on('GET', 'https://x.test/a', { status: 204 });
    net.on('GET', 'https://x.test/b', 'network-error');
    expect((await net.fetch('https://x.test/a')).status).toBe(429);
    expect((await net.fetch('https://x.test/a')).status).toBe(204);
    await expect(net.fetch('https://x.test/b')).rejects.toThrow(TypeError);
  });

  it('#39 fakeSdk skapar spelare som tar emot händelser', () => {
    const { sdk, players } = fakeSdk();
    const player = new sdk.Player({ name: 'Test', getOAuthToken: (cb) => cb('t') });
    let deviceId = '';
    player.addListener('ready', ({ device_id }) => {
      deviceId = device_id;
    });
    players[0]!.emit('ready', { device_id: 'abc' });
    expect(deviceId).toBe('abc');
  });

  it('#39 memoryStore sparar, läser och tar bort', () => {
    const store = memoryStore({ a: '1' });
    store.set('b', '2');
    store.remove('a');
    expect(store.get('a')).toBeNull();
    expect(store.get('b')).toBe('2');
  });
});
