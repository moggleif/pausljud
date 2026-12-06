// @vitest-environment jsdom
import { cleanup, fireEvent, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { en } from '../../i18n/en';
import { sv } from '../../i18n/sv';
import { renderWithI18n } from '../../test/renderWithI18n';
import { BackupReminder } from './BackupReminder';

afterEach(cleanup);

describe('#37 diskret påminnelse', () => {
  it('#37 påminnelsen visas när det är dags', () => {
    renderWithI18n(<BackupReminder due />);
    expect(screen.getByText(sv['data.reminder'])).toBeTruthy();
  });

  it('#37 påminnelsen syns inte annars', () => {
    renderWithI18n(<BackupReminder due={false} />);
    expect(screen.queryByText(sv['data.reminder'])).toBeNull();
  });
});

describe('#195 spara säkerhetskopian direkt från påminnelsen', () => {
  it('#195 påminnelsen har en knapp som sparar', () => {
    const onBackup = vi.fn();
    renderWithI18n(<BackupReminder due onBackup={onBackup} />);
    fireEvent.click(screen.getByRole('button', { name: sv['data.reminder.save'] }));
    expect(onBackup).toHaveBeenCalledOnce();
  });

  it('#195 texten hänvisar inte längre ner på sidan', () => {
    expect(sv['data.reminder']).not.toMatch(/längre ner/);
    expect(en['data.reminder']).not.toMatch(/further down|below/i);
  });
});
