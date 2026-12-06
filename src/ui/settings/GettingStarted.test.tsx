// @vitest-environment jsdom
import { cleanup, fireEvent, screen, within } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GettingStartedStep } from '../../app/gettingStarted';
import { sv } from '../../i18n/sv';
import { renderWithI18n } from '../../test/renderWithI18n';
import { GettingStarted } from './GettingStarted';

afterEach(cleanup);

const steps = (source: boolean, sounds: boolean, match: boolean): GettingStartedStep[] => [
  { id: 'source', done: source },
  { id: 'sounds', done: sounds, withSound: sounds ? 2 : 0, total: 6 },
  { id: 'match', done: match },
];

function show(list: GettingStartedStep[], dismissed = false) {
  const onGo = vi.fn();
  const onDismiss = vi.fn();
  renderWithI18n(
    <GettingStarted steps={list} dismissed={dismissed} onGo={onGo} onDismiss={onDismiss} />,
  );
  return { onGo, onDismiss };
}

describe('#173 kortet Kom igång', () => {
  it('#173 visar tre steg med status för varje', () => {
    show(steps(true, false, false));
    const items = within(screen.getByRole('list')).getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(items[0]!.textContent).toContain(sv['start.done']);
    expect(items[1]!.textContent).toContain(sv['start.todo']);
    expect(items[1]!.textContent).toContain(
      sv['start.sounds'].replace('{count}', '0').replace('{total}', '6'),
    );
    expect(items[2]!.textContent).toContain(sv['start.todo']);
  });

  it('#173 varje steg har en knapp som leder rätt', () => {
    const { onGo } = show(steps(false, false, false));
    fireEvent.click(screen.getByRole('button', { name: sv['start.go.source'] }));
    fireEvent.click(screen.getByRole('button', { name: sv['start.go.sounds'] }));
    fireEvent.click(screen.getByRole('button', { name: sv['start.go.match'] }));
    expect(onGo.mock.calls).toEqual([['source'], ['sounds'], ['match']]);
  });

  it('#173 kortet går att stänga', () => {
    const { onDismiss } = show(steps(false, false, false));
    fireEvent.click(screen.getByRole('button', { name: sv['start.dismiss'] }));
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it('#173 när alla steg är klara visas inget kort', () => {
    show(steps(true, true, true));
    expect(screen.queryByRole('heading', { name: sv['start.title'] })).toBeNull();
  });

  it('#173 ett stängt kort visas inte', () => {
    show(steps(false, false, false), true);
    expect(screen.queryByRole('heading', { name: sv['start.title'] })).toBeNull();
  });
});
