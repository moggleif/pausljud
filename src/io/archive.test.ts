import { describe, expect, it } from 'vitest';
import { ModelError } from '../model/model';
import { createArchive, readArchive } from './archive';
import { createZip } from './zip';

const audio = (values: number[], type = 'audio/mpeg') =>
  new Blob([new Uint8Array(values)], { type });
const bytesOf = async (blob: Blob) => [...new Uint8Array(await blob.arrayBuffer())];
const asBytes = async (blob: Blob) => new Uint8Array(await blob.arrayBuffer());

const codeOf = async (run: () => Promise<unknown>) => {
  try {
    await run();
  } catch (e) {
    return e instanceof ModelError ? e.code : 'other';
  }
  return null;
};

describe('#31 ZIP med inställningar och ljudfiler', () => {
  it('#31 ZIP innehåller inställningar och ljudfiler och kan läsas tillbaka identiskt', async () => {
    const text = '{"format":"pausljud","kind":"backup"}';
    const zip = await createArchive({
      text,
      files: [
        { id: 'tuta', blob: audio([1, 2, 3]) },
        { id: 'jubel', blob: audio([9, 8], 'audio/ogg') },
      ],
    });
    expect(zip.type).toBe('application/zip');
    const read = await readArchive(await asBytes(zip));
    expect(read.text).toBe(text);
    expect(read.files.map((f) => f.id)).toEqual(['tuta', 'jubel']);
    expect(await bytesOf(read.files[0]!.blob)).toEqual([1, 2, 3]);
    expect(await bytesOf(read.files[1]!.blob)).toEqual([9, 8]);
    expect(read.files[1]!.blob.type).toBe('audio/ogg');
  });

  it('#31 delningsexport utan ljudfiler innehåller inga filer', async () => {
    const zip = await createArchive({ text: '{}', files: [] });
    const read = await readArchive(await asBytes(zip));
    expect(read.files).toEqual([]);
  });

  it('#31 trasig ZIP ger tydligt fel', async () => {
    const zip = await asBytes(await createArchive({ text: '{}', files: [] }));
    expect(await codeOf(() => readArchive(zip.slice(0, 20)))).toBe('notPausljud');
    expect(await codeOf(() => readArchive(new TextEncoder().encode('hej')))).toBe('notPausljud');
  });

  it('#31 en ZIP utan Pausljud-data ger tydligt fel', async () => {
    const zip = createZip([{ name: 'annat.txt', data: new TextEncoder().encode('x') }]);
    expect(await codeOf(() => readArchive(zip))).toBe('notPausljud');
  });

  it('#31 andra filer i en ZIP tas inte med', async () => {
    const zip = createZip([
      { name: 'pausljud.json', data: new TextEncoder().encode('{}') },
      { name: 'audio/../../hack', data: new Uint8Array([1]) },
      { name: 'program.exe', data: new Uint8Array([1]) },
      { name: 'audio/ok', data: new Uint8Array([1]) },
    ]);
    expect((await readArchive(zip)).files.map((f) => f.id)).toEqual(['ok']);
  });
});
