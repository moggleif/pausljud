import { describe, expect, it } from 'vitest';
import { notReadyBackend } from './notReady';

describe('#18 ljudkällan innan Spotify laddats', () => {
  it('#18 ett knapptryck innan Spotify är redo ger felet "inte redo"', async () => {
    await expect(notReadyBackend.play({ uri: 'x', positionMs: 0 })).rejects.toMatchObject({
      code: 'notReady',
    });
  });

  it('#18 STOPP och volym går bra, och inget spelar', async () => {
    await expect(notReadyBackend.stop()).resolves.toBeUndefined();
    await expect(notReadyBackend.setVolume(0.5)).resolves.toBeUndefined();
    await expect(notReadyBackend.prepare('x')).resolves.toBeUndefined();
    expect(await notReadyBackend.position()).toBeNull();
    expect(notReadyBackend.canFade).toBe(false);
  });
});
