import { describe, expect, it } from 'vitest';
import { memoryStore } from '../test/memoryStore';
import { parseAppData, SCHEMA_VERSION } from '../model/model';
import { defaultButtons } from '../model/templates';
import type { AppData, Clip } from '../model/types';
import { BACKUP_REMINDER_DAYS, createBackupStatus, hasSomethingToSave } from './backupReminder';

const DAY_MS = 86_400_000;
const START = new Date(2026, 11, 5, 12).getTime();

function status(initial: Record<string, string> = {}) {
  const store = memoryStore(initial);
  const clock = { now: START };
  const backup = createBackupStatus({ store, now: () => clock.now });
  return { store, clock, backup };
}

describe('#37 påminnelse om säkerhetskopia', () => {
  it('#37 utan säkerhetskopia visas påminnelsen', () => {
    const { backup } = status();
    expect(backup.last.value).toBeNull();
    expect(backup.due()).toBe(true);
  });

  it('#37 senaste säkerhetskopians datum sparas och visas', () => {
    const { backup, store } = status();
    backup.record();
    expect(backup.last.value?.getTime()).toBe(START);
    const again = createBackupStatus({ store, now: () => START });
    expect(again.last.value?.getTime()).toBe(START);
  });

  it('#37 påminnelsen försvinner efter en ny säkerhetskopia', () => {
    const { backup } = status();
    backup.record();
    expect(backup.due()).toBe(false);
  });

  it('#37 påminnelsen visas efter inställd tid', () => {
    const { backup, clock } = status();
    backup.record();
    clock.now = START + BACKUP_REMINDER_DAYS * DAY_MS - 1;
    expect(backup.due()).toBe(false);
    clock.now = START + BACKUP_REMINDER_DAYS * DAY_MS;
    expect(backup.due()).toBe(true);
  });

  it('#37 ett trasigt sparat datum räknas som ingen kopia', () => {
    const { backup } = status({ 'pausljud.backup.last': 'inte ett datum' });
    expect(backup.last.value).toBeNull();
    expect(backup.due()).toBe(true);
  });
});

describe('#177 ingen påminnelse innan det finns något att spara', () => {
  const data = (clips: Clip[], awayClips: Clip[] = []): AppData => {
    const base = parseAppData({ schemaVersion: SCHEMA_VERSION });
    const profile = base.profiles[0]!;
    // Målet är en lagknapp, så båda sidorna finns (#214 lade en allmän knapp först).
    const buttons = defaultButtons().map((b) =>
      b.builtIn === 'goal' ? { ...b, clips, away: { ...b.away, clips: awayClips } } : b,
    );
    return { ...base, profiles: [profile, { ...profile, id: 'andra', buttons }] };
  };
  const clip: Clip = { trackUri: 'local:tuta', startMs: 0, endMs: null };

  it('#177 utan låtar på någon knapp finns inget att spara', () => {
    expect(hasSomethingToSave(data([]))).toBe(false);
  });

  it('#177 en låt på någon sida i någon profil räcker', () => {
    expect(hasSomethingToSave(data([clip]))).toBe(true);
    expect(hasSomethingToSave(data([], [clip]))).toBe(true);
  });
});
