import type { AudioBackend } from './backend';

const nothing = () => Promise.resolve();

/** Ljudkällan innan Spotify har laddats: inget spelar, och ett försök ger "inte redo". */
export const notReadyBackend: AudioBackend = {
  canFade: false,
  prepare: nothing,
  play: () => Promise.reject(Object.assign(new Error('notReady'), { code: 'notReady' })),
  stop: nothing,
  position: () => Promise.resolve(null),
  setVolume: nothing,
};
