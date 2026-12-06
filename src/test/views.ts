import { fireEvent, screen } from '@testing-library/preact';
import { sv } from '../i18n/sv';

type ViewName = 'match' | 'buttons' | 'settings';
type Texts = Pick<typeof sv, 'nav.menu' | 'nav.close' | 'nav.buttons' | 'nav.settings'>;

/**
 * Byter vy som en användare gör: ✕ tillbaka till matchen och därifrån menyn (#218).
 */
export function openView(view: ViewName, texts: Texts = sv) {
  const close = screen.queryByRole('button', { name: texts['nav.close'] });
  if (close) fireEvent.click(close);
  if (view === 'match') return;
  fireEvent.click(screen.getByRole('button', { name: texts['nav.menu'] }));
  fireEvent.click(screen.getByRole('button', { name: texts[`nav.${view}`] }));
}
