// @vitest-environment jsdom
import { cleanup, fireEvent, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sv } from '../../i18n/sv';
import { renderWithI18n } from '../../test/renderWithI18n';
import { MatchModeBar } from './MatchModeBar';

afterEach(cleanup);

describe('#21 starta matchläge i matchvyn', () => {
  it('#21 knappen startar matchläget, med helskärm om den är vald', () => {
    // Valet om helskärm finns i Inställningar sedan #218, så knappen skickar inget val.
    const onStart = vi.fn();
    renderWithI18n(<MatchModeBar active={false} ready onStart={onStart} />);
    fireEvent.click(screen.getByRole('button', { name: sv['matchMode.start'] }));
    expect(onStart).toHaveBeenCalledOnce();
  });

  it('#21 varning visas om Spotify inte är redo', () => {
    renderWithI18n(<MatchModeBar active={false} ready={false} onStart={vi.fn()} />);
    expect(screen.getByRole('alert').textContent).toBe(sv['matchMode.notReady']);
  });

  it('#21 när Spotify är redo visas ingen varning', () => {
    renderWithI18n(<MatchModeBar active={false} ready onStart={vi.fn()} />);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('#21 i matchläge visas att det är igång', () => {
    renderWithI18n(<MatchModeBar active ready onStart={vi.fn()} />);
    expect(screen.getByText(sv['matchMode.active'])).toBeTruthy();
  });
});

describe('#183 matchlägesraden tar en rad när matchläget är igång', () => {
  it('#183 i matchläge visas varken startknapp eller helskärmsval', () => {
    renderWithI18n(<MatchModeBar active ready onStart={vi.fn()} />);
    expect(screen.queryByRole('button', { name: sv['matchMode.start'] })).toBeNull();
    expect(screen.queryByLabelText(sv['matchMode.fullscreen'])).toBeNull();
  });

  it('#183 före matchläget visas startknapp och helskärmsval', () => {
    // Helskärmsvalet flyttade till Inställningar i #218.
    renderWithI18n(<MatchModeBar active={false} ready onStart={vi.fn()} />);
    expect(screen.getByRole('button', { name: sv['matchMode.start'] })).toBeTruthy();
  });

  it('#218 matchläget och helskärmen är en knapp utan eget helskärmsval', () => {
    renderWithI18n(<MatchModeBar active={false} ready onStart={vi.fn()} />);
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });
});

describe('#179 varningen leder till inställningarna', () => {
  it('#179 varningen om Spotify har en knapp som öppnar Inställningar', () => {
    const onOpenSettings = vi.fn();
    renderWithI18n(
      <MatchModeBar
        active={false}
        ready={false}
        onStart={vi.fn()}
        onOpenSettings={onOpenSettings}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: sv['matchMode.openSettings'] }));
    expect(onOpenSettings).toHaveBeenCalledOnce();
  });
});
