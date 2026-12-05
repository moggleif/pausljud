// @vitest-environment jsdom
import { renderWithI18n } from '../test/renderWithI18n';
import { cleanup, fireEvent, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sv } from '../i18n/sv';
import { StopBar } from './StopBar';

function show(playing = false) {
  const onStop = vi.fn();
  renderWithI18n(
    <>
      <input aria-label="fält" />
      <StopBar onStop={onStop} playing={playing} />
    </>,
  );
  return {
    onStop,
    button: screen.getByRole('button', { name: new RegExp(sv['stop.label']) }),
    input: screen.getByLabelText('fält'),
  };
}

afterEach(cleanup);

describe('#19 STOPP-knappen', () => {
  it('#19 klick stoppar', () => {
    const { onStop, button } = show();
    fireEvent.click(button);
    expect(onStop).toHaveBeenCalledTimes(1);
  });

  it('#19 mellanslag stoppar', () => {
    const { onStop } = show();
    fireEvent.keyDown(document.body, { key: ' ' });
    expect(onStop).toHaveBeenCalledTimes(1);
  });

  it('#19 mellanslag i ett fält stoppar inte', () => {
    const { onStop, input } = show();
    fireEvent.keyDown(input, { key: ' ' });
    expect(onStop).not.toHaveBeenCalled();
  });

  it('#19 Esc stoppar alltid, även i ett fält', () => {
    const { onStop, input } = show();
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(onStop).toHaveBeenCalledTimes(1);
  });

  it('#19 knappen markeras när något spelar', () => {
    const { button } = show(true);
    expect(button.classList.contains('playing')).toBe(true);
  });

  it('#19 kortkommandona tas bort när knappen försvinner', () => {
    const { onStop } = show();
    cleanup();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onStop).not.toHaveBeenCalled();
  });
});
