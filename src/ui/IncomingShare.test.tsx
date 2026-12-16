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

function show(state: IncomingState, newcomer = false) {
  const control = { state: signal(state), use: vi.fn(), dismiss: vi.fn(), newcomer };
  const onOpenSpotify = vi.fn();
  renderWithI18n(<IncomingShare control={control} onOpenSpotify={onOpenSpotify} />);
  return { ...control, onOpenSpotify };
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
    ] as const;
    for (const key of keys) {
      expect(sv[key]).toBeTruthy();
      expect(en[key]).toBeTruthy();
    }
  });
});

describe('#295 delad länk förklarar Pausljud och nästa steg', () => {
  const svText = sv as Record<string, string>;
  const preview = { name: 'P13', buttons: 9, tracks: 7, localFiles: 0 };

  it('#295 för en ny person står en mening om vad Pausljud är, före innehållet', () => {
    show(preview, true);
    const about = within(dialog()).getByText(sv['about.text']);
    const summary = within(dialog()).getByText(
      sv['share.incoming.summary'].replace('{buttons}', '9').replace('{tracks}', '7'),
    );
    expect(!!(about.compareDocumentPosition(summary) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(
      true,
    );
  });

  it('#295 med Spotify kopplat står ingen förklaring', () => {
    show(preview, false);
    expect(within(dialog()).queryByText(sv['about.text'])).toBeNull();
  });

  it('#295 efter Använd visas nästa steg, och Koppla Spotify öppnar Inställningar', () => {
    const control = show('next', true);
    const next = screen.getByRole('dialog', { name: svText['share.incoming.next.title'] ?? '—' });
    expect(within(next).getByText(svText['share.incoming.next.text'] ?? '—')).toBeTruthy();
    fireEvent.click(
      within(next).getByRole('button', { name: svText['share.incoming.next.spotify'] ?? '—' }),
    );
    expect(control.onOpenSpotify).toHaveBeenCalledOnce();
  });

  it('#295 Titta runt först stänger nästa steg', () => {
    const control = show('next', true);
    fireEvent.click(screen.getByRole('button', { name: sv['intro.later'] }));
    expect(control.dismiss).toHaveBeenCalledOnce();
    expect(control.onOpenSpotify).not.toHaveBeenCalled();
  });

  it('#295 texterna finns på svenska och engelska', () => {
    for (const key of [
      'share.incoming.next.title',
      'share.incoming.next.text',
      'share.incoming.next.spotify',
    ]) {
      expect(svText[key], key).toBeTruthy();
      expect((en as Record<string, string>)[key], key).toBeTruthy();
    }
    expect(svText['share.incoming.next.text']).toMatch(/Premium/);
    expect(svText['share.incoming.next.text']).toMatch(/ljudfiler/);
  });
});
