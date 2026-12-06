import { isLocalUri } from './local/formats';
import type { AudioBackend, BackendPlayRequest } from './backend';

/**
 * Lokala filer och Spotify bakom samma ljudkälla, så att ljudmotorn inte behöver
 * veta var en låt finns (#30). Volym och position gäller källan som spelar.
 */
export function createRoutedBackend({
  spotify,
  local,
}: {
  spotify: () => AudioBackend;
  local: AudioBackend;
}): AudioBackend {
  let current: AudioBackend | null = null;
  let volume = 1;
  const sourceFor = (uri: string) => (isLocalUri(uri) ? local : spotify());

  return {
    get canFade() {
      return (current ?? spotify()).canFade;
    },
    get maxFadeSteps() {
      return (current ?? spotify()).maxFadeSteps;
    },
    prepare: (uri) => sourceFor(uri).prepare(uri),
    async play(request: BackendPlayRequest) {
      const source = sourceFor(request.uri);
      if (source !== current) await source.setVolume(volume);
      current = source;
      await source.play(request);
    },
    async stop() {
      const source = current ?? spotify();
      await source.stop();
    },
    position: () => (current ? current.position() : Promise.resolve(null)),
    async setVolume(next) {
      volume = next;
      await current?.setVolume(next);
    },
  };
}
