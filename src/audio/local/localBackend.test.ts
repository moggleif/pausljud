import { afterEach, describe, expect, it, vi } from 'vitest';
import { describeAudioBackendContract } from '../../test/audioContract';
import { FakeAudioElement } from '../../test/fakeAudioElement';
import { createLocalBackend } from './localBackend';

const URI = 'local:tuta';

function setup(stored: Record<string, Blob> = { tuta: new Blob(['ljud']) }) {
  const element = new FakeAudioElement();
  const urls: string[] = [];
  const backend = createLocalBackend({
    files: { get: async (id) => stored[id] ?? null },
    element: () => element,
    objectUrl: {
      create: (blob) => {
        const url = `blob:${String(urls.length)}-${String(blob.size)}`;
        urls.push(url);
        return url;
      },
      revoke: vi.fn(),
    },
  });
  return { backend, element, urls };
}

describeAudioBackendContract(
  'lokala filer',
  async () => {
    const { backend, element } = setup();
    return {
      backend,
      playingUri: () => (element.paused ? null : URI),
      volume: () => element.volume,
    };
  },
  URI,
);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('#30 lokala filer som ljudkälla', () => {
  it('#30 uppspelning kräver inga nätverksanrop', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const { backend, element } = setup();
    await backend.prepare(URI);
    await backend.play({ uri: URI, positionMs: 5_000 });
    expect(fetch).not.toHaveBeenCalled();
    expect(element.src).toMatch(/^blob:/);
  });

  it('#30 samma fil läses bara en gång', async () => {
    const { backend, urls } = setup();
    await backend.prepare(URI);
    await backend.play({ uri: URI, positionMs: 0 });
    await backend.play({ uri: URI, positionMs: 0 });
    expect(urls).toHaveLength(1);
  });

  it('#30 en fil som saknas ger ett eget fel', async () => {
    const { backend } = setup({});
    const error = await backend.play({ uri: URI, positionMs: 0 }).catch((e: unknown) => e);
    expect((error as { code: string }).code).toBe('fileMissing');
  });

  it('#30 lokala filer kan tona ut i täta steg', () => {
    const { backend } = setup();
    expect(backend.canFade).toBe(true);
    expect(backend.maxFadeSteps).toBeUndefined();
  });
});
