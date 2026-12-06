// @vitest-environment jsdom
import { cleanup, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it } from 'vitest';
import { renderWithI18n } from '../test/renderWithI18n';
import { TopBar } from './TopBar';

afterEach(cleanup);

describe('#226 versionen under namnet', () => {
  it('#226 versionen står under namnet, även i matchvyn', () => {
    renderWithI18n(<TopBar view="match" onNavigate={() => undefined} version="0.4.0 – CR232" />);
    const version = screen.getByText('0.4.0 – CR232');
    expect(version.classList.contains('version')).toBe(true);
    expect(version.closest('header')).not.toBeNull();
  });

  it('#226 utan version visas ingen versionsrad', () => {
    const { container } = renderWithI18n(
      <TopBar view="settings" onNavigate={() => undefined} version="" />,
    );
    expect(container.querySelector('.version')).toBeNull();
  });
});
