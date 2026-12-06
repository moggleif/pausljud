// @vitest-environment jsdom
import { cleanup, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it } from 'vitest';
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
