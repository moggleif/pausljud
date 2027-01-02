import { describe, expect, it } from 'vitest';
import { parseAppData, parseProfile, SCHEMA_VERSION } from './model';
import { defaultButtons, presetTracks, templateButtons } from './templates';
import type { Button } from './types';

const general = (buttons: readonly Button[]) =>
  buttons.filter((b) => b.group === 'general').map((b) => b.builtIn);
const ORDER = ['beforeMatch', 'timeout', 'warmup', 'break', 'draw', 'afterMatch'];

/** Knapparna i den ordning de sparades i version 4. */
const saved = (order: readonly string[], over: object = {}) => {
  const all = defaultButtons();
  const buttons = order.map((id) => all.find((b) => b.builtIn === id)!);
  return { schemaVersion: 4, id: 'p', buttons, tracks: presetTracks(buttons), ...over };
};
const V4 = ['beforeMatch', 'warmup', 'goal', 'win', 'timeout', 'break', 'draw', 'afterMatch'];

describe('#372 ordningen under Allmänt', () => {
  it('#372 mallarna har Timeout före Inmarsch och Paus', () => {
    for (const buttons of [
      defaultButtons(),
      ...(['bandy', 'floorball', 'icehockey'] as const).map(templateButtons),
    ])
      expect(general(buttons)).toEqual(ORDER);
  });

  it('#372 i basket kommer Straffkast mellan Inför match och Timeout', () => {
    expect(general(templateButtons('basketball'))).toEqual([
      'beforeMatch',
      'freeThrow',
      ...ORDER.slice(1),
    ]);
  });

  it('#372 en sparad profil med den tidigare ordningen får den nya', () => {
    const p = parseProfile(saved(V4));
    expect(p.schemaVersion).toBe(SCHEMA_VERSION);
    expect(general(p.buttons)).toEqual(ORDER);
    expect(p.buttons).toHaveLength(V4.length);
    expect(p.buttons.find((b) => b.builtIn === 'warmup')).toEqual(
      defaultButtons().find((b) => b.builtIn === 'warmup'),
    );
  });

  it.each([
    [['warmup', 'beforeMatch', 'timeout', 'break']],
    [['beforeMatch', 'warmup', 'break', 'timeout']],
    [['beforeMatch', 'timeout', 'break', 'warmup']],
    [['beforeMatch', 'warmup', 'break']],
  ])('#372 en egen ordning %j ändras inte', (order) => {
    expect(general(parseProfile(saved(order)).buttons)).toEqual(order);
  });

  it('#372 alla profiler i sparad appdata ändras, och bara en gång', () => {
    const data = parseAppData({
      schemaVersion: 4,
      profiles: [saved(V4), saved(V4, { id: 'q' })],
      activeProfileId: 'q',
    });
    for (const p of data.profiles) expect(general(p.buttons)).toEqual(ORDER);
    const own = saved(V4, { schemaVersion: SCHEMA_VERSION });
    expect(parseProfile(own).buttons.map((b) => b.builtIn)).toEqual(V4);
  });
});
