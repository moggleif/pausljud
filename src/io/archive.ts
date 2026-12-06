import { ModelError } from '../model/errors';
import { createZip, readZip, type ZipEntry } from './zip';

/** Appens data i en ZIP. Ljudfilerna ligger under audio/ (#31). */
const DATA_FILE = 'pausljud.json';
const AUDIO_FILE = /^audio\/([\w-]{1,64})(?:\.(mp3|ogg|wav))?$/;

const EXTENSIONS: Record<string, string> = {
  'audio/mpeg': 'mp3',
  'audio/ogg': 'ogg',
  'audio/wav': 'wav',
};
const TYPES: Record<string, string> = { mp3: 'audio/mpeg', ogg: 'audio/ogg', wav: 'audio/wav' };

export interface ArchiveFile {
  id: string;
  blob: Blob;
}

const fileName = ({ id, blob }: ArchiveFile) => {
  const extension = EXTENSIONS[blob.type];
  return extension ? `audio/${id}.${extension}` : `audio/${id}`;
};

/** En ZIP med appens data och ljudfilerna. */
export async function createArchive({
  text,
  files,
}: {
  text: string;
  files: readonly ArchiveFile[];
}): Promise<Blob> {
  const entries: ZipEntry[] = [{ name: DATA_FILE, data: new TextEncoder().encode(text) }];
  for (const file of files)
    entries.push({ name: fileName(file), data: new Uint8Array(await file.blob.arrayBuffer()) });
  return new Blob([toBlobPart(createZip(entries))], { type: 'application/zip' });
}

/** Blob vill ha en ArrayBuffer-vy, inte en SharedArrayBuffer. */
const toBlobPart = (bytes: Uint8Array): Uint8Array<ArrayBuffer> => new Uint8Array(bytes);

function audioFile({ name, data }: ZipEntry): ArchiveFile | null {
  const match = AUDIO_FILE.exec(name);
  if (!match) return null;
  const [, id = '', extension = ''] = match;
  return { id, blob: new Blob([toBlobPart(data)], { type: TYPES[extension] ?? '' }) };
}

function parseArchive(bytes: Uint8Array): { text: string; files: ArchiveFile[] } {
  let entries: ZipEntry[];
  try {
    entries = readZip(bytes);
  } catch {
    throw new ModelError('notPausljud');
  }
  const data = entries.find((e) => e.name === DATA_FILE);
  if (!data) throw new ModelError('notPausljud');
  const files = entries.map(audioFile).filter((f) => f !== null);
  return { text: new TextDecoder().decode(data.data), files };
}

/** Läser en ZIP från Pausljud. En trasig fil eller en utan appens data ger ModelError. */
export function readArchive(bytes: Uint8Array): Promise<{ text: string; files: ArchiveFile[] }> {
  try {
    return Promise.resolve(parseArchive(bytes));
  } catch (error) {
    return Promise.reject(error instanceof Error ? error : new ModelError('notPausljud'));
  }
}
