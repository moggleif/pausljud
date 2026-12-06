// @vitest-environment jsdom
import { signal } from '@preact/signals';
import { cleanup, fireEvent, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sv } from '../../i18n/sv';
import { renderWithI18n } from '../../test/renderWithI18n';
import { ProfileField } from './ProfileField';

afterEach(cleanup);

function show(count = 2) {
  const all = [
    { id: 'a', name: 'Bandy' },
    { id: 'b', name: 'Innebandy' },
  ].slice(0, count);
  const control = {
    profiles: signal(all),
    active: signal(all[0]!),
    add: vi.fn(),
    rename: vi.fn(),
    copy: vi.fn(),
    remove: vi.fn(),
    select: vi.fn(),
  };
  renderWithI18n(<ProfileField control={control} />);
  return control;
}

describe('#32 profiler i inställningarna', () => {
  it('#32 byte av profil skickas vidare', () => {
    const control = show();
    fireEvent.change(screen.getByLabelText(sv['profile.select']), { target: { value: 'b' } });
    expect(control.select).toHaveBeenCalledWith('b');
  });

  it('#32 namnet ändras', () => {
    const control = show();
    fireEvent.input(screen.getByLabelText(sv['profile.name']), { target: { value: 'Basket' } });
    expect(control.rename).toHaveBeenCalledWith('Basket');
  });

  it('#32 ny och kopiera skickas vidare', () => {
    const control = show();
    fireEvent.click(screen.getByRole('button', { name: sv['profile.add'] }));
    fireEvent.click(screen.getByRole('button', { name: sv['profile.copy'] }));
    expect(control.add).toHaveBeenCalledOnce();
    expect(control.copy).toHaveBeenCalledOnce();
  });

  it('#32 ta bort frågar först', async () => {
    const control = show();
    fireEvent.click(screen.getByRole('button', { name: sv['profile.remove'] }));
    expect(control.remove).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole('button', { name: sv['profile.remove.confirm'] }));
    expect(control.remove).toHaveBeenCalledOnce();
  });

  it('#32 den sista profilen kan inte tas bort', () => {
    show(1);
    const remove = screen.getByRole<HTMLButtonElement>('button', { name: sv['profile.remove'] });
    expect(remove.disabled).toBe(true);
  });
});

describe('#33 ny profil från en mall', () => {
  it('#33 en ny profil kan utgå från en sport', () => {
    const control = show();
    fireEvent.change(screen.getByLabelText(sv['profile.template']), {
      target: { value: 'basketball' },
    });
    fireEvent.click(screen.getByRole('button', { name: sv['profile.add'] }));
    expect(control.add).toHaveBeenCalledWith(sv['template.basketball'], 'basketball');
  });

  it('#33 utan vald mall får den nya profilen standardknapparna', () => {
    const control = show();
    fireEvent.click(screen.getByRole('button', { name: sv['profile.add'] }));
    expect(control.add).toHaveBeenCalledWith(sv['profile.new'], null);
  });
});
