// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { fakeSdk } from '../test/fakeSdk';
import { createSdkLoader, SDK_URL, type SdkWindow } from './sdk';

const scripts = () => [...document.head.querySelectorAll(`script[src="${SDK_URL}"]`)];

function setup() {
  document.head.replaceChildren();
  const win: SdkWindow = {};
  return { win, load: createSdkLoader({ doc: document, win }) };
}

describe('#10 laddning av Spotify Web Playback SDK', () => {
  it('#10 skriptet laddas en gång även vid flera anrop', async () => {
    const { win, load } = setup();
    const first = load();
    const second = load();
    expect(scripts()).toHaveLength(1);
    const { sdk } = fakeSdk();
    win.Spotify = sdk;
    win.onSpotifyWebPlaybackSDKReady?.();
    expect(await first).toBe(sdk);
    expect(await second).toBe(sdk);
  });

  it('#10 misslyckad laddning ger fel och kan försökas igen', async () => {
    const { load } = setup();
    const attempt = load();
    scripts()[0]!.dispatchEvent(new Event('error'));
    await expect(attempt).rejects.toMatchObject({ code: 'sdkLoad' });
    void load();
    expect(scripts()).toHaveLength(2);
  });

  it('#10 en redan laddad SDK används direkt', async () => {
    const { win, load } = setup();
    const { sdk } = fakeSdk();
    win.Spotify = sdk;
    expect(await load()).toBe(sdk);
    expect(scripts()).toHaveLength(0);
  });
});
