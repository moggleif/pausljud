import { describe, expect, it } from 'vitest';
import { en } from '../i18n/en';
import { sv } from '../i18n/sv';
import { defaultButtons, presetTracks, SPORTS, templateButtons } from './templates';
import type { Button } from './types';

const SETS: [string, () => Button[]][] = [
  ['standard', defaultButtons],
  ...SPORTS.map((sport): [string, () => Button[]] => [sport, () => templateButtons(sport)]),
];
/** Bandymallen har Morgans egna, kortare listor som börjar om (#361). */
const LONG_SETS = SETS.filter(([name]) => name !== 'bandy');
const MINUTE_MS = 60_000;

/** Hur länge knappens låtar räcker när de spelas efter varandra. */
function playTimeMs(buttons: readonly Button[], button: Button): number {
  const library = new Map(presetTracks(buttons).map((t) => [t.uri, t.durationMs]));
  return button.clips.reduce((sum, clip) => sum + (library.get(clip.trackUri) ?? 0), 0);
}

const find = (buttons: readonly Button[], builtIn: string): Button => {
  const button = buttons.find((b) => b.builtIn === builtIn);
  expect(button, builtIn).toBeDefined();
  return button!;
};

describe('#214 knappar för inmarsch och efter match, och en längre paus', () => {
  it.each(SETS)('#214 %s har Inmarsch och Efter match som allmänna knappar', (_, make) => {
    const buttons = make();
    for (const builtIn of ['warmup', 'afterMatch'] as const) {
      expect(find(buttons, builtIn).group).toBe('general');
      expect(sv[`button.builtIn.${builtIn}`]).toBeTruthy();
      expect(en[`button.builtIn.${builtIn}`]).toBeTruthy();
    }
  });

  it.each(LONG_SETS)('#214 Inmarsch i %s har intro och minst 10 minuters låtar', (_, make) => {
    const buttons = make();
    const warmup = find(buttons, 'warmup');
    expect(warmup.intro).not.toBeNull();
    expect(warmup.autoContinue).toBe(true);
    expect(playTimeMs(buttons, warmup)).toBeGreaterThanOrEqual(10 * MINUTE_MS);
  });

  it.each(SETS)('#214 Efter match i %s räcker minst 10 minuter', (_, make) => {
    const buttons = make();
    const after = find(buttons, 'afterMatch');
    expect(after.autoContinue).toBe(true);
    expect(playTimeMs(buttons, after)).toBeGreaterThanOrEqual(10 * MINUTE_MS);
  });

  it.each(LONG_SETS)('#214 Paus i %s räcker minst 15 minuter', (_, make) => {
    const buttons = make();
    const pause = find(buttons, 'break');
    expect(pause.autoContinue).toBe(true);
    expect(playTimeMs(buttons, pause)).toBeGreaterThanOrEqual(15 * MINUTE_MS);
  });

  it.each(SETS)('#214 snabbtangenterna i %s är olika', (_, make) => {
    const keys = make()
      .flatMap((b) => (b.group === 'team' ? [b.hotkey, b.away.hotkey] : [b.hotkey]))
      .filter((k) => k !== null);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
