import { describe, expect, it } from 'vitest';
import { parseProfile, SCHEMA_VERSION } from '../../model/model';

describe('#30 lokala låtar i modellen', () => {
  it('#30 lokala låtar fungerar som knappens låtar och intro', () => {
    const track = { uri: 'local:abc-1', name: 'Tuta', artists: '', durationMs: 3_000, image: '' };
    const clip = { trackUri: track.uri, startMs: 500, endMs: 2_500 };
    const profile = parseProfile({
      schemaVersion: SCHEMA_VERSION,
      id: 'p',
      tracks: [track],
      buttons: [{ id: 'b', clips: [clip], intro: clip }],
    });
    expect(profile.tracks).toEqual([track]);
    expect(profile.buttons[0]!.clips).toEqual([clip]);
    expect(profile.buttons[0]!.intro).toEqual(clip);
  });

  it('#30 andra adresser avvisas fortfarande', () => {
    const profile = parseProfile({
      schemaVersion: SCHEMA_VERSION,
      id: 'p',
      tracks: [{ uri: 'local:../../etc' }, { uri: 'https://example.com/a.mp3' }],
    });
    expect(profile.tracks).toEqual([]);
  });
});
