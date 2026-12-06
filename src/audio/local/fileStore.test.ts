import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { openAudioFiles } from './fileStore';

const blob = (text: string, type = 'audio/mpeg') => new Blob([text], { type });

describe('#30 ljudfiler i IndexedDB', () => {
  it('#30 filer sparas och läses i IndexedDB', async () => {
    const factory = new IDBFactory();
    const files = await openAudioFiles(factory);
    await files.put('a', blob('tuta'));
    const again = await openAudioFiles(factory);
    const read = await again.get('a');
    expect(await read?.text()).toBe('tuta');
    expect(read?.type).toBe('audio/mpeg');
    expect(await again.get('saknas')).toBeNull();
  });

  it('#30 använt lagringsutrymme räknas ut', async () => {
    const files = await openAudioFiles(new IDBFactory());
    expect(await files.usage()).toBe(0);
    await files.put('a', blob('12345'));
    await files.put('b', blob('123'));
    expect(await files.usage()).toBe(8);
    await files.remove('a');
    expect(await files.usage()).toBe(3);
  });

  it('#30 alla filer kan raderas', async () => {
    const files = await openAudioFiles(new IDBFactory());
    await files.put('a', blob('1'));
    await files.clear();
    expect(await files.get('a')).toBeNull();
    expect(await files.usage()).toBe(0);
  });

  it('#30 utan IndexedDB blir det ett fel', async () => {
    await expect(openAudioFiles(undefined)).rejects.toThrow('IndexedDB saknas');
  });

  it('#30 ljudfilerna ligger i en egen databas, skild från appens data', async () => {
    const factory = new IDBFactory();
    await openAudioFiles(factory);
    const names = (await factory.databases()).map((d) => d.name);
    expect(names).toEqual(['pausljud-audio']);
  });
});
