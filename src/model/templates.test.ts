import { describe, expect, it } from 'vitest';
import { en } from '../i18n/en';
import { sv } from '../i18n/sv';
import { parseProfile, SCHEMA_VERSION } from './model';
import { presetTracks, SPORTS, templateButtons } from './templates';

describe('#33 mallar per sport', () => {
  it('#33 det finns mallar för bandy, innebandy, basket och ishockey', () => {
    expect([...SPORTS].sort()).toEqual(['bandy', 'basketball', 'floorball', 'icehockey']);
  });

  it.each(SPORTS)('#33 mallen %s går igenom valideringen', (sport) => {
    const buttons = templateButtons(sport);
    const tracks = presetTracks(buttons);
    const parsed = parseProfile({ schemaVersion: SCHEMA_VERSION, id: 'p', buttons, tracks });
    expect(parsed.buttons).toEqual(buttons);
  });

  it.each(SPORTS)('#329 mallen %s spelar knapparnas låtar i tur och ordning', (sport) => {
    for (const b of templateButtons(sport)) {
      expect(b.pick).toBe('sequence');
      expect(b.away.pick).toBe('sequence');
    }
  });

  // Mallarna har förvalda låtar sedan #211. Bara inmarschen har ett intro (#214).
  it.each(SPORTS)('#33 mallen %s har knappar utan intro utom inmarschen', (sport) => {
    const buttons = templateButtons(sport);
    expect(buttons.length).toBeGreaterThanOrEqual(4);
    for (const b of buttons) if (b.builtIn !== 'warmup') expect(b.intro).toBeNull();
  });

  it.each(SPORTS)('#33 mallen %s har olika snabbtangenter och id', (sport) => {
    const buttons = templateButtons(sport);
    const keys = buttons
      .flatMap((b) => (b.group === 'team' ? [b.hotkey, b.away.hotkey] : [b.hotkey]))
      .filter((k) => k !== null);
    expect(new Set(keys).size).toBe(keys.length);
    expect(new Set(buttons.map((b) => b.id)).size).toBe(buttons.length);
  });

  it.each(SPORTS)('#33 mallen %s har namn på båda språken', (sport) => {
    expect(sv[`template.${sport}`]).toBeTruthy();
    expect(en[`template.${sport}`]).toBeTruthy();
    for (const b of templateButtons(sport)) {
      expect(b.builtIn).not.toBeNull();
      expect(sv[`button.builtIn.${b.builtIn!}`]).toBeTruthy();
      expect(en[`button.builtIn.${b.builtIn!}`]).toBeTruthy();
    }
  });

  it('#33 varje anrop ger en egen kopia', () => {
    const first = templateButtons('bandy');
    first[0]!.name = 'ändrad';
    expect(templateButtons('bandy')[0]!.name).toBe('');
  });
});

describe('#169 mallarnas lagknappar', () => {
  const TEAM = ['goal', 'corner', 'powerPlay', 'basket', 'threePointer', 'penalty', 'win'];
  const GENERAL = ['timeout', 'break', 'freeThrow', 'beforeMatch', 'warmup', 'draw', 'afterMatch'];

  it.each(SPORTS)('#169 mallen %s har lagknappar och allmänna knappar enligt kraven', (sport) => {
    for (const b of templateButtons(sport)) {
      if (TEAM.includes(b.builtIn!)) expect(b.group).toBe('team');
      else expect(GENERAL).toContain(b.builtIn);
      if (GENERAL.includes(b.builtIn!)) expect(b.group).toBe('general');
    }
  });

  it.each(SPORTS)('#169 mallen %s har inga motståndarknappar', (sport) => {
    const builtIns = templateButtons(sport).map((b) => b.builtIn);
    expect(builtIns).not.toContain('opponentGoal');
    expect(builtIns).not.toContain('opponentBasket');
  });

  it('#169 målets bortasida har en egen tangent', () => {
    const goal = templateButtons('floorball').find((b) => b.builtIn === 'goal');
    expect(goal?.away.hotkey).toBeTruthy();
    expect(goal?.away.hotkey).not.toBe(goal?.hotkey);
  });
});

describe('#263 bandy får timeout', () => {
  it('#263 bandymallen har en timeout-knapp före paus', () => {
    const ids = templateButtons('bandy').map((b) => b.builtIn);
    expect(ids).toContain('timeout');
    // Inmarsch står mellan dem sedan #372.
    expect(ids.indexOf('timeout')).toBe(ids.indexOf('break') - 2);
  });

  it('#263 en sparad bandyprofil utan timeout ändras inte', () => {
    const buttons = templateButtons('bandy').filter((b) => b.builtIn !== 'timeout');
    const tracks = presetTracks(buttons);
    const parsed = parseProfile({ schemaVersion: SCHEMA_VERSION, id: 'p', buttons, tracks });
    expect(parsed.buttons.map((b) => b.builtIn)).not.toContain('timeout');
  });
});
