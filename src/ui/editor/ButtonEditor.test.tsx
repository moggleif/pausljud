// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/preact';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createButtonsControl, withDefaultButtons } from '../../app/buttons';
import { sv } from '../../i18n/sv';
import type { Track } from '../../model/types';
import { createAppStore } from '../../storage/appStore';
import { openIndexedDb } from '../../storage/documents';
import { renderWithI18n } from '../../test/renderWithI18n';
import { ButtonEditor } from './ButtonEditor';
import { withoutPresetSongs } from '../../test/withoutPresetSongs';

const SONG: Track = {
  uri: 'spotify:track:4cOdK2wGLETKBW3PvgPWqT',
  name: 'Segerlåten',
  artists: 'Bandet',
  durationMs: 200_000,
  image: '',
};

async function show({ defaults = true } = {}) {
  const store = createAppStore({ open: () => openIndexedDb(new IDBFactory()) });
  await store.load();
  // Utan de förvalda låtarna (#211), så att testerna börjar från knappar utan ljud.
  if (defaults) store.update((d) => withoutPresetSongs(withDefaultButtons(d)));
  let next = 0;
  const control = createButtonsControl(store, () => `ny${++next}`);
  const loadTrack = vi.fn(async (id: string) => ({ ...SONG, uri: `spotify:track:${id}` }));
  renderWithI18n(<ButtonEditor control={control} loadTrack={loadTrack} />);
  return { store, control, loadTrack };
}

/** Fälten för en sida i formuläret för en lagknapp (#169). */
const side = (which: 'home' | 'away') =>
  within(screen.getByRole('group', { name: new RegExp(sv[`editor.side.${which}`]) }));

const names = () =>
  screen.getAllByRole('listitem').map((li) => li.querySelector('.editor-name')?.textContent);

afterEach(cleanup);

describe('#22 knappredigeraren', () => {
  it('#22 första gången visas standardknapparna på valt språk', async () => {
    await show();
    // Inmarsch och utmarsch ramar in de allmänna knapparna sedan #214.
    expect(names()).toEqual([
      sv['button.builtIn.goal'],
      sv['button.builtIn.corner'],
      sv['button.builtIn.penalty'],
      sv['button.builtIn.win'],
      sv['button.builtIn.warmup'],
      sv['button.builtIn.timeout'],
      sv['button.builtIn.break'],
      sv['button.builtIn.afterMatch'],
    ]);
  });

  it('#22 skapa en knapp och ge den ett namn', async () => {
    const s = await show({ defaults: false });
    fireEvent.click(screen.getByRole('button', { name: sv['editor.add'] }));
    fireEvent.input(screen.getByLabelText(sv['editor.name']), { target: { value: 'Uppvärmning' } });
    expect(s.control.buttons.value[0]?.name).toBe('Uppvärmning');
    expect(names()).toEqual(['Uppvärmning']);
  });

  it('#22 sortera med upp och ner', async () => {
    await show();
    const corner = screen.getAllByRole('listitem')[1]!;
    fireEvent.click(within(corner).getByRole('button', { name: sv['editor.moveUp'] }));
    expect(names().slice(0, 2)).toEqual([sv['button.builtIn.corner'], sv['button.builtIn.goal']]);
    fireEvent.click(
      within(screen.getAllByRole('listitem')[0]!).getByRole('button', {
        name: sv['editor.moveDown'],
      }),
    );
    expect(names().slice(0, 2)).toEqual([sv['button.builtIn.goal'], sv['button.builtIn.corner']]);
  });

  it('#22 borttagning kräver bekräftelse', async () => {
    const s = await show();
    const goal = screen.getAllByRole('listitem')[0]!;
    fireEvent.click(within(goal).getByRole('button', { name: sv['editor.remove'] }));
    expect(s.control.buttons.value).toHaveLength(8);
    fireEvent.click(screen.getByRole('button', { name: sv['editor.cancel'] }));
    expect(s.control.buttons.value).toHaveLength(8);
    fireEvent.click(within(goal).getByRole('button', { name: sv['editor.remove'] }));
    fireEvent.click(screen.getByRole('button', { name: sv['editor.confirmRemove'] }));
    expect(s.control.buttons.value).toHaveLength(7);
    expect(names()[0]).toBe(sv['button.builtIn.corner']);
  });

  it('#22 namn, färg, ikon, grupp, snabbtangent, låtval och auto-fortsättning ändras i formuläret', async () => {
    const s = await show({ defaults: false });
    fireEvent.click(screen.getByRole('button', { name: sv['editor.add'] }));
    fireEvent.input(screen.getByLabelText(sv['editor.name']), { target: { value: 'Mål' } });
    // Färgen väljs bland färgade rutor sedan #343, inte i en lista.
    fireEvent.click(screen.getByRole('radio', { name: sv['editor.colors.3'] }));
    fireEvent.input(screen.getByLabelText(sv['editor.icon']), { target: { value: '⚽' } });
    fireEvent.change(screen.getByLabelText(sv['editor.group']), { target: { value: 'general' } });
    fireEvent.change(screen.getByLabelText(sv['editor.group']), { target: { value: 'team' } });
    fireEvent.input(side('home').getByLabelText(sv['editor.hotkey']), { target: { value: 'M' } });
    fireEvent.change(side('home').getByLabelText(sv['editor.pick']), {
      target: { value: 'random' },
    });
    fireEvent.click(side('home').getByLabelText(sv['editor.autoContinue']));
    expect(s.control.buttons.value[0]).toMatchObject({
      name: 'Mål',
      color: '#8a2be2',
      icon: '⚽',
      group: 'team',
      hotkey: 'm',
      pick: 'random',
      autoContinue: true,
    });
  });

  it('#22 en låt läggs till med en Spotify-länk, och kan bli intro', async () => {
    const s = await show({ defaults: false });
    fireEvent.click(screen.getByRole('button', { name: sv['editor.add'] }));
    fireEvent.input(side('home').getByLabelText(sv['editor.trackLink']), {
      target: { value: 'https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT?si=x' },
    });
    fireEvent.click(side('home').getByRole('button', { name: sv['editor.addTrack'] }));
    await waitFor(() => expect(s.control.buttons.value[0]?.clips).toHaveLength(1));
    expect(s.loadTrack).toHaveBeenCalledWith('4cOdK2wGLETKBW3PvgPWqT');
    expect(s.control.tracks.value.map((t) => t.uri)).toEqual([SONG.uri]);
    expect(screen.getAllByText(/Segerlåten/).length).toBeGreaterThan(0);
    fireEvent.change(side('home').getByLabelText(sv['editor.intro']), {
      target: { value: SONG.uri },
    });
    expect(s.control.buttons.value[0]?.intro).toEqual({
      trackUri: SONG.uri,
      startMs: 0,
      endMs: null,
    });
  });

  it('#22 en ogiltig länk ger ett fel och lägger inte till något', async () => {
    const s = await show({ defaults: false });
    fireEvent.click(screen.getByRole('button', { name: sv['editor.add'] }));
    fireEvent.input(side('home').getByLabelText(sv['editor.trackLink']), {
      target: { value: 'https://open.spotify.com/album/4cOdK2wGLETKBW3PvgPWqT' },
    });
    fireEvent.click(side('home').getByRole('button', { name: sv['editor.addTrack'] }));
    expect(screen.getByRole('alert').textContent).toBe(sv['editor.trackLink.invalid']);
    expect(s.loadTrack).not.toHaveBeenCalled();
  });

  it('#22 en låt tas bort från knappen', async () => {
    const s = await show({ defaults: false });
    const id = s.control.add();
    s.control.addTrack(SONG);
    s.control.change(id, { clips: [{ trackUri: SONG.uri, startMs: 0, endMs: null }] });
    fireEvent.click(await screen.findByRole('button', { name: new RegExp(sv['editor.edit']) }));
    fireEvent.click(screen.getByRole('button', { name: sv['editor.removeClip'] }));
    expect(s.control.buttons.value[0]?.clips).toEqual([]);
  });
});

describe('#169 lagknappar och allmänna knappar i inställningarna', () => {
  it('#169 lagknappar och allmänna knappar står under var sin rubrik', async () => {
    await show();
    const team = screen.getByRole('region', { name: sv['editor.list.team'] });
    const general = screen.getByRole('region', { name: sv['editor.list.general'] });
    expect(within(team).getByText(sv['button.builtIn.penalty'])).toBeTruthy();
    expect(within(team).getByText(sv['button.builtIn.goal'])).toBeTruthy();
    expect(within(general).getByText(sv['button.builtIn.break'])).toBeTruthy();
    expect(within(general).queryByText(sv['button.builtIn.goal'])).toBeNull();
  });

  it('#169 en lagknapp har ljud för hemma och borta med lagnamnen', async () => {
    const s = await show();
    s.store.update((d) => ({
      ...d,
      profiles: d.profiles.map((p) => ({ ...p, homeTeam: 'Vikingarna', awayTeam: 'Örnarna' })),
    }));
    const goal = screen.getAllByRole('listitem')[0]!;
    fireEvent.click(within(goal).getByRole('button', { name: sv['editor.edit'] }));
    const home = screen.getByRole('group', { name: new RegExp(sv['editor.side.home']) });
    const away = screen.getByRole('group', { name: new RegExp(sv['editor.side.away']) });
    expect(home.querySelector('legend')?.textContent).toContain('Vikingarna');
    expect(away.querySelector('legend')?.textContent).toContain('Örnarna');
    expect(side('away').getByLabelText(sv['editor.hotkey'])).toHaveProperty('value', 'b');
  });

  it('#169 bortasidans låtar ändras utan att hemmasidan ändras', async () => {
    const s = await show({ defaults: false });
    fireEvent.click(screen.getByRole('button', { name: sv['editor.add'] }));
    fireEvent.input(side('away').getByLabelText(sv['editor.trackLink']), {
      target: { value: 'https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT' },
    });
    fireEvent.click(side('away').getByRole('button', { name: sv['editor.addTrack'] }));
    await waitFor(() => expect(s.control.buttons.value[0]?.away.clips).toHaveLength(1));
    expect(s.control.buttons.value[0]?.clips).toEqual([]);
    fireEvent.change(side('away').getByLabelText(sv['editor.pick']), {
      target: { value: 'random' },
    });
    expect(s.control.buttons.value[0]?.away.pick).toBe('random');
    expect(s.control.buttons.value[0]?.pick).toBe('sequence');
  });

  it('#169 en allmän knapp har bara ett ljud', async () => {
    await show({ defaults: false });
    fireEvent.click(screen.getByRole('button', { name: sv['editor.add'] }));
    fireEvent.change(screen.getByLabelText(sv['editor.group']), { target: { value: 'general' } });
    expect(screen.queryByRole('group', { name: new RegExp(sv['editor.side.away']) })).toBeNull();
    expect(screen.getAllByLabelText(sv['editor.hotkey'])).toHaveLength(1);
  });
});

describe('#193 knapplistan visar vilka knappar som har ljud', () => {
  const row = (name: string) =>
    screen
      .getAllByRole('listitem')
      .find((li) => li.querySelector('.editor-name')?.textContent === name)!;
  const summary = (name: string) => row(name).querySelector('.editor-summary')?.textContent;
  const team = (home: string, away: string) =>
    sv['editor.summary.team'].replace('{home}', home).replace('{away}', away);

  it('#193 en lagknapp visar ljudet för hemma och borta', async () => {
    const s = await show();
    const none = sv['editor.summary.none'];
    expect(summary(sv['button.builtIn.goal'])).toBe(team(none, none));
    const clip = { trackUri: SONG.uri, startMs: 0, endMs: null };
    s.control.changeSound('goal', 'home', { clips: [clip, clip] });
    s.control.changeSound('goal', 'away', { clips: [clip] });
    await waitFor(() =>
      expect(summary(sv['button.builtIn.goal'])).toBe(
        team(sv['editor.summary.many'].replace('{count}', '2'), sv['editor.summary.one']),
      ),
    );
  });

  it('#193 en allmän knapp visar sitt ljud', async () => {
    const s = await show();
    expect(summary(sv['button.builtIn.timeout'])).toBe(sv['editor.summary.none']);
    s.control.changeSound('timeout', 'home', {
      clips: [{ trackUri: SONG.uri, startMs: 0, endMs: null }],
    });
    await waitFor(() =>
      expect(summary(sv['button.builtIn.timeout'])).toBe(sv['editor.summary.one']),
    );
  });

  it('#193 efter Ändra ligger fokus i formuläret', async () => {
    await show();
    fireEvent.click(
      within(row(sv['button.builtIn.corner'])).getByRole('button', { name: sv['editor.edit'] }),
    );
    const heading = screen.getByRole('heading', { level: 3, name: sv['button.builtIn.corner'] });
    expect(document.activeElement).toBe(heading);
  });

  it('#193 ljuden kommer före utseendet, som är fällt för en befintlig knapp', async () => {
    await show();
    fireEvent.click(
      within(row(sv['button.builtIn.goal'])).getByRole('button', { name: sv['editor.edit'] }),
    );
    const name = screen.getByLabelText(sv['editor.name']);
    const sound = side('home').getByLabelText(sv['editor.hotkey']);
    expect(sound.compareDocumentPosition(name) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const looks = name.closest('details');
    expect(looks?.querySelector('summary')?.textContent).toBe(sv['editor.looks']);
    expect(looks?.open).toBe(false);
  });

  it('#193 för en ny knapp är utseendet öppet', async () => {
    await show({ defaults: false });
    fireEvent.click(screen.getByRole('button', { name: sv['editor.add'] }));
    expect(screen.getByLabelText(sv['editor.name']).closest('details')?.open).toBe(true);
  });
});

describe('#216 längsta speltid per knapp', () => {
  it('#216 fältet sätter och tar bort gränsen för varje sida', async () => {
    const s = await show({ defaults: false });
    fireEvent.click(screen.getByRole('button', { name: sv['editor.add'] }));
    fireEvent.input(side('home').getByLabelText(sv['editor.maxSeconds']), {
      target: { value: '20' },
    });
    fireEvent.input(side('away').getByLabelText(sv['editor.maxSeconds']), {
      target: { value: '900' },
    });
    expect(s.control.buttons.value[0]?.maxMs).toBe(20_000);
    expect(s.control.buttons.value[0]?.away.maxMs).toBe(900_000);
    fireEvent.input(side('home').getByLabelText(sv['editor.maxSeconds']), {
      target: { value: '' },
    });
    expect(s.control.buttons.value[0]?.maxMs).toBeUndefined();
  });

  it('#216 ett ogiltigt värde ger ingen gräns', async () => {
    const s = await show({ defaults: false });
    fireEvent.click(screen.getByRole('button', { name: sv['editor.add'] }));
    for (const value of ['0', '-3', 'abc']) {
      fireEvent.input(side('home').getByLabelText(sv['editor.maxSeconds']), {
        target: { value },
      });
      expect(s.control.buttons.value[0]?.maxMs).toBeUndefined();
    }
  });
});

describe('#305 Knappar-vyn öppnar samma blad som matchvyn', () => {
  it('#305 Ändra öppnar knappens blad som en dialog, och Klar stänger det', async () => {
    await show();
    expect(screen.queryByRole('dialog')).toBeNull();
    const goal = screen.getAllByRole('listitem')[0]!;
    fireEvent.click(within(goal).getByRole('button', { name: sv['editor.edit'] }));
    const sheet = screen.getByRole('dialog', { name: sv['button.builtIn.goal'] });
    fireEvent.click(within(sheet).getByRole('button', { name: sv['editor.done'] }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('#305 Ny knapp öppnar bladet, och ✕ stänger det', async () => {
    await show({ defaults: false });
    fireEvent.click(screen.getByRole('button', { name: sv['editor.add'] }));
    const sheet = screen.getByRole('dialog');
    fireEvent.click(within(sheet).getByRole('button', { name: sv['nav.close'] }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('#339 av/på-rad för nästa låt', () => {
  it('#339 Spela nästa låt är en brytare per sida, och ett tryck på texten växlar den', async () => {
    const s = await show({ defaults: false });
    fireEvent.click(screen.getByRole('button', { name: sv['editor.add'] }));
    const toggle = side('home').getByRole<HTMLInputElement>('switch', {
      name: sv['editor.autoContinue'],
    });
    expect(toggle.checked).toBe(false);
    fireEvent.click(side('home').getByText(sv['editor.autoContinue']));
    expect(s.control.buttons.value[0]).toMatchObject({ autoContinue: true });
  });
});

describe('#343 knappens blad med färg och form', () => {
  it('#343 färgen väljs bland färgade rutor som har färgens namn', async () => {
    const s = await show({ defaults: false });
    fireEvent.click(screen.getByRole('button', { name: sv['editor.add'] }));
    const colors = within(screen.getByRole('group', { name: sv['editor.color'] }));
    const radios = colors.getAllByRole<HTMLInputElement>('radio');
    expect(radios).toHaveLength(8);
    for (let i = 0; i < 8; i += 1) {
      const name = sv[`editor.colors.${i}` as 'editor.colors.0'];
      expect(colors.getByRole('radio', { name })).toBe(radios[i]);
    }
    fireEvent.click(colors.getByRole('radio', { name: sv['editor.colors.5'] }));
    expect(s.control.buttons.value[0]?.color).toBe('#00707a');
    expect(
      colors.getByRole<HTMLInputElement>('radio', { name: sv['editor.colors.5'] }).checked,
    ).toBe(true);
  });

  it('#343 överst står knappen i sin färg med ikon och namn', async () => {
    const s = await show();
    const goalRow = screen
      .getAllByRole('listitem')
      .find((li) => li.querySelector('.editor-name')?.textContent === sv['button.builtIn.goal'])!;
    fireEvent.click(within(goalRow).getByRole('button', { name: sv['editor.edit'] }));
    const goal = s.control.buttons.value.find((b) => b.builtIn === 'goal');
    const heading = screen.getByRole('heading', { level: 3, name: sv['button.builtIn.goal'] });
    expect(heading.style.getPropertyValue('--button-color')).toBe(goal?.color);
    expect(heading.textContent).toContain(goal?.icon);
  });
});
