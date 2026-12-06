import type { AudioBackend } from '../backend';
import { localId } from './formats';

/** Det som behövs av ett HTMLAudioElement. */
interface AudioElementLike {
  src: string;
  volume: number;
  currentTime: number;
  readonly paused: boolean;
  play(): Promise<void>;
  pause(): void;
}

export interface LocalBackendDeps {
  files: { get(id: string): Promise<Blob | null> };
  element: () => AudioElementLike;
  objectUrl: { create(blob: Blob): string; revoke(url: string): void };
}

class FileMissingError extends Error {
  readonly code = 'fileMissing';
}

const MS_PER_S = 1_000;

/** Egna ljudfiler bakom ljudkällans gränssnitt. Spelar utan nätverk (#30). */
export function createLocalBackend({ files, element, objectUrl }: LocalBackendDeps): AudioBackend {
  const urls = new Map<string, string>();
  let volume = 1;

  async function urlFor(uri: string): Promise<string> {
    const known = urls.get(uri);
    if (known) return known;
    const blob = await files.get(localId(uri));
    if (!blob) throw new FileMissingError('fileMissing');
    const url = objectUrl.create(blob);
    urls.set(uri, url);
    return url;
  }

  return {
    canFade: true,
    async prepare(uri) {
      await urlFor(uri);
    },
    async play({ uri, positionMs }) {
      const audio = element();
      const url = await urlFor(uri);
      if (audio.src !== url) audio.src = url;
      audio.volume = volume;
      audio.currentTime = positionMs / MS_PER_S;
      await audio.play();
    },
    stop() {
      element().pause();
      return Promise.resolve();
    },
    position() {
      const audio = element();
      return Promise.resolve(audio.paused ? null : Math.round(audio.currentTime * MS_PER_S));
    },
    setVolume(next) {
      volume = next;
      element().volume = next;
      return Promise.resolve();
    },
  };
}
