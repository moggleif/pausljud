import { describe, expect, it } from 'vitest';
import { checkAudioFile, isLocalUri, localUri, MAX_FILE_BYTES } from './formats';

const file = (name: string, type: string, size = 1_000) => ({ name, type, size });

describe('#30 filtyper', () => {
  it('#30 mp3, ogg och wav godtas', () => {
    expect(checkAudioFile(file('tuta.mp3', 'audio/mpeg'))).toBe('ok');
    expect(checkAudioFile(file('tuta.ogg', 'audio/ogg'))).toBe('ok');
    expect(checkAudioFile(file('tuta.wav', 'audio/wav'))).toBe('ok');
    expect(checkAudioFile(file('tuta.wav', 'audio/x-wav'))).toBe('ok');
  });

  it('#30 filändelsen räcker när webbläsaren inte vet typen', () => {
    expect(checkAudioFile(file('TUTA.MP3', ''))).toBe('ok');
    expect(checkAudioFile(file('tuta.oga', ''))).toBe('ok');
  });

  it('#30 andra filtyper avvisas', () => {
    expect(checkAudioFile(file('bild.png', 'image/png'))).toBe('type');
    expect(checkAudioFile(file('låt.flac', 'audio/flac'))).toBe('type');
    expect(checkAudioFile(file('program.exe', ''))).toBe('type');
    expect(checkAudioFile(file('mp3', ''))).toBe('type');
  });

  it('#30 för stora filer avvisas', () => {
    expect(checkAudioFile(file('lång.mp3', 'audio/mpeg', MAX_FILE_BYTES))).toBe('ok');
    expect(checkAudioFile(file('lång.mp3', 'audio/mpeg', MAX_FILE_BYTES + 1))).toBe('tooLarge');
  });

  it('#30 lokala låtar har en egen sorts adress', () => {
    expect(localUri('abc-1')).toBe('local:abc-1');
    expect(isLocalUri('local:abc-1')).toBe(true);
    expect(isLocalUri('spotify:track:4cOdK2wGLETKBW3PvgPWqT')).toBe(false);
  });
});
