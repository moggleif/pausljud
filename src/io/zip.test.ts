import { describe, expect, it } from 'vitest';
import { createZip, readZip } from './zip';

const bytes = (...values: number[]) => new Uint8Array(values);
const text = (value: string) => new TextEncoder().encode(value);

describe('#31 ZIP', () => {
  it('#31 en ZIP kan läsas tillbaka identiskt', () => {
    const entries = [
      { name: 'pausljud.json', data: text('{"format":"pausljud"}') },
      { name: 'audio/tuta.mp3', data: bytes(0, 1, 2, 255, 254, 128) },
      { name: 'åäö.txt', data: text('hej') },
      { name: 'tom', data: new Uint8Array() },
    ];
    expect(readZip(createZip(entries))).toEqual(entries);
  });

  it('#31 filen börjar som en ZIP', () => {
    const zip = createZip([{ name: 'a', data: text('a') }]);
    expect([...zip.slice(0, 4)]).toEqual([0x50, 0x4b, 0x03, 0x04]);
  });

  it('#31 en trasig ZIP ger fel', () => {
    const zip = createZip([{ name: 'a.txt', data: text('innehåll') }]);
    expect(() => readZip(zip.slice(0, zip.length - 10))).toThrow();
    expect(() => readZip(text('inte en zip alls, bara text'))).toThrow();
    expect(() => readZip(new Uint8Array())).toThrow();
  });

  it('#31 ändrat innehåll upptäcks', () => {
    const zip = createZip([{ name: 'a.txt', data: text('innehåll') }]);
    const broken = zip.slice();
    // Huvudet är 30 byte och namnet 5, så innehållet börjar på byte 35.
    broken[36] = broken[36]! ^ 0xff;
    expect(() => readZip(broken)).toThrow();
  });
});
