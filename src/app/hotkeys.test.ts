import { describe, expect, it } from 'vitest';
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
});

describe('#20 snabbtangenter', () => {
  it('#20 tangenten hittar sin knapp, oavsett stor eller liten bokstav', () => {
    const buttons = [button('a', 'm'), button('b', '1')];
    expect(buttonForKey(buttons, 'm')?.id).toBe('a');
    expect(buttonForKey(buttons, 'M')?.id).toBe('a');
    expect(buttonForKey(buttons, '1')?.id).toBe('b');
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
