import { describe, expect, it } from 'vitest';
import { fakeFetch } from '../test/fakeFetch';
import { memoryStore } from '../test/memoryStore';
import { API_URL, createSpotifyApi } from './api';
import { describeTarget, listDevices, loadTarget, saveTarget, TARGET_STORAGE_KEY } from './devices';

const DEVICES = `${API_URL}/me/player/devices`;

function api(devices: unknown[]) {
  const net = fakeFetch();
  net.on('GET', DEVICES, { json: { devices } });
  return createSpotifyApi({
    auth: { accessToken: async () => 'T', invalidate: () => {} },
    fetch: net.fetch,
  });
}

describe('#11 Spotify Connect-enheter', () => {
  it('#11 listan visar namn och typ och utelämnar den egna webbläsarspelaren', async () => {
    const devices = await listDevices(
      api([
        { id: 'WEB1', name: 'Pausljud', type: 'Computer', is_active: false, is_restricted: false },
        {
          id: 'D1',
          name: 'Morgans dator',
          type: 'Computer',
          is_active: true,
          is_restricted: false,
        },
        { id: null, name: 'Okänd', type: 'Speaker', is_active: false, is_restricted: false },
      ]),
      'WEB1',
    );
    expect(devices).toEqual([
      { id: 'D1', name: 'Morgans dator', type: 'Computer', active: true, restricted: false },
    ]);
  });

  it('#11 enheter som inte går att styra markeras', async () => {
    const devices = await listDevices(
      api([{ id: 'TV', name: 'TV', type: 'TV', is_active: false, is_restricted: true }]),
      null,
    );
    expect(devices[0]!.restricted).toBe(true);
  });

  it('#11 vald enhet sparas och läses in igen', () => {
    const store = memoryStore();
    expect(loadTarget(store)).toEqual({ kind: 'web' });
    saveTarget(store, { kind: 'connect', deviceId: 'D1' });
    expect(store.get(TARGET_STORAGE_KEY)).not.toBeNull();
    expect(loadTarget(store)).toEqual({ kind: 'connect', deviceId: 'D1' });
    saveTarget(store, { kind: 'web' });
    expect(loadTarget(store)).toEqual({ kind: 'web' });
  });

  it('#11 trasigt sparat värde ger webbläsaren', () => {
    expect(loadTarget(memoryStore({ [TARGET_STORAGE_KEY]: '{trasig' }))).toEqual({ kind: 'web' });
  });

  it('#11 en vald enhet som inte syns längre visas som saknad', () => {
    const list = [{ id: 'D1', name: 'Dator', type: 'Computer', active: false, restricted: false }];
    expect(describeTarget({ kind: 'connect', deviceId: 'D1' }, list)).toEqual({
      missing: false,
      device: list[0],
    });
    expect(describeTarget({ kind: 'connect', deviceId: 'BORTA' }, list)).toEqual({
      missing: true,
      device: null,
    });
    expect(describeTarget({ kind: 'web' }, list)).toEqual({ missing: false, device: null });
  });
});
