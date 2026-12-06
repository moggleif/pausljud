import { describe, expect, it } from 'vitest';
import { EMPTY_SOUND, soundKey } from '../model/sides';
import type { Button } from '../model/types';
import { buttonForKey, duplicateHotkeys, hotkeyFromInput, suggestHotkey } from './hotkeys';

const button = (id: string, hotkey: string | null): Button => ({
  id,
  name: id,
  builtIn: null,
  color: '#2f5fb3',
  icon: '',
  group: 'general',
  hotkey,
  intro: null,
  clips: [],
  pick: 'first',
  autoContinue: false,
  away: EMPTY_SOUND,
});

describe('#20 snabbtangenter', () => {
  it('#20 tangenten hittar sin knapp, oavsett stor eller liten bokstav', () => {
    const buttons = [button('a', 'm'), button('b', '1')];
    expect(buttonForKey(buttons, 'm')?.key).toBe('a');
    expect(buttonForKey(buttons, 'M')?.key).toBe('a');
    expect(buttonForKey(buttons, '1')?.key).toBe('b');
    expect(buttonForKey(buttons, 'x')).toBeUndefined();
  });

  it('#20 nya knappar får ett ledigt förslag', () => {
    expect(suggestHotkey([])).toBe('1');
    expect(suggestHotkey([button('a', '1'), button('b', '2')])).toBe('3');
    const taken = '1234567890abcdefghijklmnopqrstuvwxyz'.split('').map((k) => button(k, k));
    expect(suggestHotkey(taken)).toBeNull();
  });

  it('#20 samma tangent på två knappar hittas', () => {
    const buttons = [button('a', 'm'), button('b', 'm'), button('c', 'x'), button('d', null)];
    expect([...duplicateHotkeys(buttons)]).toEqual(['m']);
  });

  it('#20 mellanslag och Esc kan inte väljas, de tillhör STOPP', () => {
    expect(hotkeyFromInput(' ')).toEqual({ ok: false, reason: 'reserved' });
    expect(hotkeyFromInput('Escape')).toEqual({ ok: false, reason: 'reserved' });
    expect(hotkeyFromInput('M')).toEqual({ ok: true, hotkey: 'm' });
    expect(hotkeyFromInput('')).toEqual({ ok: true, hotkey: null });
    expect(hotkeyFromInput('ab')).toEqual({ ok: true, hotkey: 'b' });
  });
});

describe('#169 tangenter för lagknappar', () => {
  const team = (id: string, home: string | null, away: string | null): Button => ({
    ...button(id, home),
    group: 'team',
    away: { ...EMPTY_SOUND, hotkey: away },
  });

  it('#169 bortasidans tangent hittar bortasidan', () => {
    const buttons = [team('goal', 'm', 'b')];
    expect(buttonForKey(buttons, 'b')?.key).toBe(soundKey('goal', 'away'));
    expect(buttonForKey(buttons, 'm')?.key).toBe(soundKey('goal', 'home'));
  });

  it('#169 en allmän knapps gömda bortatangent räknas inte', () => {
    const general = { ...team('paus', 'p', 'q'), group: 'general' as const };
    expect(buttonForKey([general], 'q')).toBeUndefined();
    expect([...duplicateHotkeys([general, button('x', 'q')])]).toEqual([]);
  });

  it('#169 dubbletter och förslag räknar med båda sidor', () => {
    expect([...duplicateHotkeys([team('a', '1', 'm'), button('b', 'm')])]).toEqual(['m']);
    expect(suggestHotkey([team('a', '1', '2')])).toBe('3');
  });
});
