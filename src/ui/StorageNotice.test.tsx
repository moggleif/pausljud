// @vitest-environment jsdom
import { cleanup, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it } from 'vitest';
import { sv } from '../i18n/sv';
import { renderWithI18n } from '../test/renderWithI18n';
import { StorageNotice } from './StorageNotice';

afterEach(cleanup);

describe('#7 lagringens läge visas', () => {
  it('#7 om IndexedDB inte går att öppna visas ett begripligt fel', () => {
    renderWithI18n(<StorageNotice status="unavailable" persistence={null} />);
    expect(screen.getByRole('alert').textContent).toBe(sv['storage.unavailable']);
  });

  it('#7 beviljad beständig lagring visas', () => {
    renderWithI18n(<StorageNotice status="ready" persistence="granted" />);
    expect(screen.getByText(sv['storage.persisted'])).toBeTruthy();
  });

  it('#7 nekad beständig lagring visas', () => {
    renderWithI18n(<StorageNotice status="ready" persistence="denied" />);
    expect(screen.getByText(sv['storage.notPersisted'])).toBeTruthy();
  });

  it('#7 utan svar visas inget', () => {
    const { container } = renderWithI18n(<StorageNotice status="ready" persistence={null} />);
    expect(container.textContent).toBe('');
  });
});
