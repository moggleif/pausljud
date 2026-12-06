// @vitest-environment jsdom
import { signal } from '@preact/signals';
import { cleanup, fireEvent, screen, within } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { IncomingState } from '../app/incomingShare';
import { en } from '../i18n/en';
import { sv } from '../i18n/sv';
import { renderWithI18n } from '../test/renderWithI18n';
import { IncomingShare } from './IncomingShare';

afterEach(cleanup);

function show(state: IncomingState) {
  const control = { state: signal(state), use: vi.fn(), dismiss: vi.fn() };
  renderWithI18n(<IncomingShare control={control} />);
  return control;
}

const dialog = () => screen.getByRole('dialog', { name: sv['share.incoming.title'] });

describe('#249 förhandsvisningen av en delad länk', () => {
  it('#249 visar namnet och antalet knappar och låtar, och Använd sparar', () => {
    const control = show({ name: 'P13', buttons: 9, tracks: 7, localFiles: 0 });
    expect(within(dialog()).getByText('P13')).toBeTruthy();
    expect(
      within(dialog()).getByText(
        sv['share.incoming.summary'].replace('{buttons}', '9').replace('{tracks}', '7'),
      ),
    ).toBeTruthy();
    expect(within(dialog()).queryByText(/ljudfil/)).toBeNull();
    fireEvent.click(within(dialog()).getByRole('button', { name: sv['share.incoming.use'] }));
    expect(control.use).toHaveBeenCalledOnce();
  });

  it('#249 Inte nu stänger utan att spara', () => {
    const control = show({ name: 'P13', buttons: 9, tracks: 7, localFiles: 0 });
    fireEvent.click(within(dialog()).getByRole('button', { name: sv['share.incoming.later'] }));
    expect(control.dismiss).toHaveBeenCalledOnce();
    expect(control.use).not.toHaveBeenCalled();
  });

  it('#249 egna ljudfiler som inte följer med nämns', () => {
    show({ name: 'P13', buttons: 9, tracks: 7, localFiles: 2 });
    expect(
      within(dialog()).getByText(sv['share.incoming.localFiles'].replace('{count}', '2')),
    ).toBeTruthy();
  });

  it('#249 en trasig länk ger ett meddelande som går att stänga', () => {
    const control = show('invalid');
    expect(within(dialog()).getByText(sv['share.incoming.invalid'])).toBeTruthy();
    expect(within(dialog()).queryByRole('button', { name: sv['share.incoming.use'] })).toBeNull();
    fireEvent.click(within(dialog()).getByRole('button', { name: sv['share.incoming.close'] }));
    expect(control.dismiss).toHaveBeenCalledOnce();
  });

  it('#249 utan länk visas ingenting', () => {
    show(null);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('#249 texterna finns på svenska och engelska', () => {
    const keys = [
      'share.incoming.title',
      'share.incoming.summary',
      'share.incoming.localFiles',
      'share.incoming.use',
      'share.incoming.later',
      'share.incoming.invalid',
      'share.incoming.close',
      'data.shareLink',
      'data.shareLink.hint',
      'data.shareLink.copied',
      'data.shareLink.failed',
    ] as const;
    for (const key of keys) {
      expect(sv[key]).toBeTruthy();
      expect(en[key]).toBeTruthy();
    }
  });
});
