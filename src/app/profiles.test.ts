import { signal } from '@preact/signals';
import { describe, expect, it } from 'vitest';
import { parseAppData, SCHEMA_VERSION } from '../model/model';
import { defaultButtons, templateButtons } from '../model/templates';
import type { AppData } from '../model/types';
import { createProfilesControl } from './profiles';

function setup(change: (d: AppData) => AppData = (d) => d) {
  const base = parseAppData({ schemaVersion: SCHEMA_VERSION });
  const data = signal<AppData>(
    change({ ...base, profiles: base.profiles.map((p) => ({ ...p, buttons: defaultButtons() })) }),
  );
  const store = {
    data,
    update: (c: (d: AppData) => AppData) => {
      data.value = c(data.value);
    },
  };
  return { data, control: createProfilesControl(store, () => 'ny') };
}

const ids = (d: AppData) => d.profiles.map((p) => p.id);

describe('#241 sporten i guiden', () => {
  it('#241 en orörd profil får sportens knappar och namn, utan en ny profil', () => {
    const { data, control } = setup();
    const before = ids(data.value);
    control.useSport('floorball', 'Innebandy');
    expect(ids(data.value)).toEqual(before);
    const profile = data.value.profiles[0]!;
    expect(profile.name).toBe('Innebandy');
    expect(profile.buttons.map((b) => b.builtIn)).toEqual(
      templateButtons('floorball').map((b) => b.builtIn),
    );
  });

  it('#241 en profil med egna låtar behålls, och sporten blir en ny profil', () => {
    const own = { trackUri: 'local:egen', startMs: 0, endMs: null };
    const { data, control } = setup((d) => ({
      ...d,
      profiles: d.profiles.map((p) => ({
        ...p,
        buttons: p.buttons.map((b, i) => (i === 0 ? { ...b, clips: [own] } : b)),
      })),
    }));
    control.useSport('bandy', 'Bandy');
    expect(data.value.profiles).toHaveLength(2);
    expect(data.value.activeProfileId).toBe('ny');
    expect(data.value.profiles[0]!.buttons[0]!.clips).toEqual([own]);
  });
});
