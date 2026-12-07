import { signal } from '@preact/signals';
import { describe, expect, it } from 'vitest';
import { parseAppData, SCHEMA_VERSION } from '../model/model';
import { sv } from '../i18n/sv';
import { defaultButtons, templateButtons, type Sport } from '../model/templates';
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

/** Namnen som gränssnittet ger en sport, och Standard. */
const names = (sport: Sport | null) => (sport ? sv[`template.${sport}`] : sv['profile.new']);

const builtIns = (d: AppData) =>
  d.profiles.find((p) => p.id === d.activeProfileId)!.buttons.map((b) => b.builtIn);

const activeOf = (d: AppData) => d.profiles.find((p) => p.id === d.activeProfileId)!;

/** Två orörda profiler, där den andra är vald. */
const twoProfiles = (d: AppData): AppData => ({
  ...d,
  profiles: [...d.profiles, { ...d.profiles[0]!, id: 'andra', name: 'P14' }],
  activeProfileId: 'andra',
});

describe('#241 sporten i guiden', () => {
  it('#241 en orörd profil får sportens knappar och namn, utan en ny profil', () => {
    const { data, control } = setup();
    const before = ids(data.value);
    control.useSport('floorball', names);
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
    control.useSport('bandy', names);
    expect(data.value.profiles).toHaveLength(2);
    expect(data.value.activeProfileId).toBe('ny');
    expect(data.value.profiles[0]!.buttons[0]!.clips).toEqual([own]);
  });
});

describe('#267 sporten i Inställningar', () => {
  it('#267 profilen minns sporten som valts', () => {
    const { data, control } = setup();
    control.useSport('bandy', names);
    expect(activeOf(data.value).sport).toBe('bandy');
    expect(control.active.value.sport).toBe('bandy');
  });

  it('#267 en orörd profil bland flera får sportens knappar utan en ny profil', () => {
    const { data, control } = setup(twoProfiles);
    const before = ids(data.value);
    control.useSport('icehockey', names);
    expect(ids(data.value)).toEqual(before);
    expect(builtIns(data.value)).toEqual(templateButtons('icehockey').map((b) => b.builtIn));
  });

  it('#267 ett eget namn behålls, men ett namn från sporten följer med bytet', () => {
    const { data, control } = setup(twoProfiles);
    control.useSport('bandy', names);
    expect(activeOf(data.value).name).toBe('P14');
    control.rename('');
    control.useSport('bandy', names);
    expect(activeOf(data.value).name).toBe(sv['template.bandy']);
    control.useSport('floorball', names);
    expect(activeOf(data.value).name).toBe(sv['template.floorball']);
  });

  it('#267 Standard ger standardknapparna och ingen sport', () => {
    const { data, control } = setup();
    control.useSport('bandy', names);
    control.useSport(null, names);
    expect(builtIns(data.value)).toEqual(defaultButtons().map((b) => b.builtIn));
    expect(activeOf(data.value).sport).toBeUndefined();
  });

  it('#267 egna låtar går inte förlorade när sporten byts bland flera profiler', () => {
    const own = { trackUri: 'local:egen', startMs: 0, endMs: null };
    const { data, control } = setup((d) => {
      const two = twoProfiles(d);
      return {
        ...two,
        profiles: two.profiles.map((p) =>
          p.id === 'andra'
            ? { ...p, buttons: p.buttons.map((b, i) => (i === 0 ? { ...b, clips: [own] } : b)) }
            : p,
        ),
      };
    });
    control.useSport('basketball', names);
    expect(data.value.profiles).toHaveLength(3);
    expect(data.value.profiles.find((p) => p.id === 'andra')!.buttons[0]!.clips).toEqual([own]);
    expect(activeOf(data.value).sport).toBe('basketball');
  });

  it('#267 Ny profil får standardknapparna, och #33 sedan en sports knappar', () => {
    const { data, control } = setup();
    control.add(sv['profile.new']);
    expect(data.value.profiles).toHaveLength(2);
    expect(builtIns(data.value)).toEqual(defaultButtons().map((b) => b.builtIn));
    control.useSport('basketball', names);
    expect(data.value.profiles).toHaveLength(2);
    expect(builtIns(data.value)).toEqual(templateButtons('basketball').map((b) => b.builtIn));
  });
});
