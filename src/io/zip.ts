/**
 * En enkel ZIP utan komprimering (#31). Ljudfiler är redan komprimerade, så det
 * räcker att lägga dem i följd. Läsaren klarar bara sådana filer, alltså dem som
 * Pausljud själv skapat, och kontrollerar varje fil med CRC-32.
 */

export interface ZipEntry {
  name: string;
  data: Uint8Array;
}

/** Filen går inte att läsa som en ZIP från Pausljud. */
class ZipError extends Error {}

const LOCAL_HEADER = 0x04034b50;
const CENTRAL_HEADER = 0x02014b50;
const END_OF_CENTRAL = 0x06054b50;
const LOCAL_SIZE = 30;
const CENTRAL_SIZE = 46;
const END_SIZE = 22;
const VERSION = 20;
/** Bit 11: filnamnen är UTF-8. */
const UTF8_FLAG = 0x0800;
const STORED = 0;

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of data) crc = (CRC_TABLE[(crc ^ byte) & 0xff] ?? 0) ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function header(size: number, fields: [number, number][]): Uint8Array {
  const bytes = new Uint8Array(size);
  const view = new DataView(bytes.buffer);
  let offset = 0;
  for (const [length, value] of fields) {
    if (length === 4) view.setUint32(offset, value, true);
    else view.setUint16(offset, value, true);
    offset += length;
  }
  return bytes;
}

function concat(parts: Uint8Array[]): Uint8Array {
  const result = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0));
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
}

const fileFields = (crc: number, size: number, nameLength: number): [number, number][] => [
  [2, UTF8_FLAG],
  [2, STORED],
  [2, 0],
  [2, 0],
  [4, crc],
  [4, size],
  [4, size],
  [2, nameLength],
  [2, 0],
];

export function createZip(entries: readonly ZipEntry[]): Uint8Array {
  const local: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const { name, data } of entries) {
    const nameBytes = new TextEncoder().encode(name);
    const fields = fileFields(crc32(data), data.length, nameBytes.length);
    const head = header(LOCAL_SIZE, [[4, LOCAL_HEADER], [2, VERSION], ...fields]);
    local.push(head, nameBytes, data);
    const tail: [number, number][] = [
      [2, 0],
      [2, 0],
      [2, 0],
      [4, 0],
      [4, offset],
    ];
    central.push(
      header(CENTRAL_SIZE, [[4, CENTRAL_HEADER], [2, VERSION], [2, VERSION], ...fields, ...tail]),
      nameBytes,
    );
    offset += head.length + nameBytes.length + data.length;
  }
  const directory = concat(central);
  const end = header(END_SIZE, [
    [4, END_OF_CENTRAL],
    [2, 0],
    [2, 0],
    [2, entries.length],
    [2, entries.length],
    [4, directory.length],
    [4, offset],
    [2, 0],
  ]);
  return concat([...local, directory, end]);
}

function readEntry(bytes: Uint8Array, view: DataView, at: number): ZipEntry {
  if (at + CENTRAL_SIZE > bytes.length || view.getUint32(at, true) !== CENTRAL_HEADER)
    throw new ZipError('central');
  const method = view.getUint16(at + 10, true);
  const crc = view.getUint32(at + 16, true);
  const size = view.getUint32(at + 20, true);
  const nameLength = view.getUint16(at + 28, true);
  const localAt = view.getUint32(at + 42, true);
  if (method !== STORED) throw new ZipError('method');
  if (localAt + LOCAL_SIZE > bytes.length || view.getUint32(localAt, true) !== LOCAL_HEADER)
    throw new ZipError('local');
  const localName = view.getUint16(localAt + 26, true);
  const extra = view.getUint16(localAt + 28, true);
  const start = localAt + LOCAL_SIZE + localName + extra;
  if (start + size > bytes.length) throw new ZipError('size');
  const data = bytes.slice(start, start + size);
  if (crc32(data) !== crc) throw new ZipError('crc');
  const name = new TextDecoder().decode(
    bytes.slice(at + CENTRAL_SIZE, at + CENTRAL_SIZE + nameLength),
  );
  return { name, data };
}

export function readZip(bytes: Uint8Array): ZipEntry[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const endAt = bytes.length - END_SIZE;
  if (endAt < 0 || view.getUint32(endAt, true) !== END_OF_CENTRAL) throw new ZipError('end');
  const count = view.getUint16(endAt + 10, true);
  let at = view.getUint32(endAt + 16, true);
  const entries: ZipEntry[] = [];
  for (let index = 0; index < count; index++) {
    const entry = readEntry(bytes, view, at);
    entries.push(entry);
    at += CENTRAL_SIZE + new TextEncoder().encode(entry.name).length;
  }
  return entries;
}
