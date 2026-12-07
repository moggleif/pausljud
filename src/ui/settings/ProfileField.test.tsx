// @vitest-environment jsdom
import { signal } from '@preact/signals';
import { cleanup, fireEvent, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sv } from '../../i18n/sv';
import { SPORTS, type Sport } from '../../model/templates';
import { renderWithI18n } from '../../test/renderWithI18n';
import { ProfileField } from './ProfileField';

afterEach(cleanup);

function show(count = 2, sport: Sport | null = 'bandy') {
  const all = [
    { id: 'a', name: 'Bandy', sport: sport ?? undefined },
    { id: 'b', name: 'Innebandy' },
  ].slice(0, count);
  const control = {
    profiles: signal(all),
    active: signal(all[0]!),
    add: vi.fn(),
    useSport: vi.fn(),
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

// Mallvalet under Ny profil ersattes av Sport-fältet i #267, som i guiden.
describe('#267 sporten i profilkortet', () => {
  const sportField = () =>
    screen.getByRole<HTMLSelectElement>('combobox', { name: sv['guide.sport'] });

  it('#267 profilkortet har Sport-fältet med samma val som guiden', () => {
    show();
    const values = [...sportField().options].map((o) => o.value);
    expect(values).toEqual(['', ...SPORTS]);
    expect(sportField().options[0]!.text).toBe(sv['profile.template.default']);
  });

  it('#267 fältet visar den aktiva profilens sport, eller Standard', () => {
    show();
    expect(sportField().value).toBe('bandy');
    cleanup();
    show(2, null);
    expect(sportField().value).toBe('');
  });

  it('#267 byte av sport skickas vidare med namnen på valt språk', () => {
    const control = show();
    fireEvent.change(sportField(), { target: { value: 'floorball' } });
    expect(control.useSport).toHaveBeenCalledOnce();
    const [sport, names] = control.useSport.mock.calls[0] as [Sport, (s: Sport | null) => string];
    expect(sport).toBe('floorball');
    expect(names('floorball')).toBe(sv['template.floorball']);
    fireEvent.change(sportField(), { target: { value: '' } });
    expect(control.useSport).toHaveBeenLastCalledWith(null, expect.any(Function));
  });

  it('#267 Ny profil har inget mallval och får standardknapparna', () => {
    const control = show();
    expect(screen.queryByLabelText(sv['profile.template'])).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: sv['profile.add'] }));
    expect(control.add).toHaveBeenCalledWith(sv['profile.new']);
  });
});
