/** Ljudfiler som appen kan spara och spela (#30). */
const TYPES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/ogg',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
]);
const EXTENSIONS = new Set(['mp3', 'ogg', 'oga', 'wav']);

/** En fil får vara högst 50 MB, så att lagringen inte tar slut av misstag. */
export const MAX_FILE_BYTES = 50 * 1024 * 1024;

const LOCAL_PREFIX = 'local:';

export type AudioFileCheck = 'ok' | 'type' | 'tooLarge';

function extension(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
}

/** Om filen är mp3, ogg eller wav och inte för stor. */
export function checkAudioFile(file: { name: string; type: string; size: number }): AudioFileCheck {
  if (!TYPES.has(file.type) && !EXTENSIONS.has(extension(file.name))) return 'type';
  return file.size > MAX_FILE_BYTES ? 'tooLarge' : 'ok';
}

export const localUri = (id: string) => `${LOCAL_PREFIX}${id}`;
export const isLocalUri = (uri: string) => uri.startsWith(LOCAL_PREFIX);
export const localId = (uri: string) => uri.slice(LOCAL_PREFIX.length);
