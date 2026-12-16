// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/preact';
import { useState } from 'preact/hooks';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sv } from '../../i18n/sv';
import type { Clip, Track } from '../../model/types';
import { renderWithI18n } from '../../test/renderWithI18n';
import { ClipEditor, type ClipPreview } from './ClipEditor';

const TRACK: Track = {
  uri: 'spotify:track:4cOdK2wGLETKBW3PvgPWqT',
  name: 'Segerlåten',
  artists: 'Bandet',
  durationMs: 200_000,
  image: '',
};

function Harness({
  initial,
  onChange,
  preview,
}: {
  initial: Clip;
  onChange: (clip: Clip) => void;
  preview: ClipPreview;
}) {
  const [clip, setClip] = useState(initial);
  return (
    <ClipEditor
      clip={clip}
      track={TRACK}
      preview={preview}
      onChange={(next) => {
        onChange(next);
        setClip(next);
      }}
    />
  );
}

function show(initial: Clip = { trackUri: TRACK.uri, startMs: 30_000, endMs: 60_000 }) {
  let clip = initial;
  const onChange = vi.fn((next: Clip) => {
    clip = next;
  });
  const preview = { play: vi.fn(), stop: vi.fn(), position: vi.fn(async () => 42_300) };
  renderWithI18n(<Harness initial={initial} onChange={onChange} preview={preview} />);
  return { onChange, preview, current: () => clip };
}

const part = (name: string) => within(screen.getByRole('group', { name }));

afterEach(cleanup);

describe('#23 klippredigeraren', () => {
  it('#23 tidsfältet godtar m:ss, m:ss,s och sekunder', () => {
    const s = show();
    const field = part(sv['clip.start']).getByLabelText(sv['clip.time']);
    fireEvent.change(field, { target: { value: '0:45' } });
    expect(s.current().startMs).toBe(45_000);
    fireEvent.change(field, { target: { value: '0:41,5' } });
    expect(s.current().startMs).toBe(41_500);
    fireEvent.change(field, { target: { value: '12' } });
    expect(s.current().startMs).toBe(12_000);
  });

  it('#23 ogiltig tid visar fel och ändrar inget', () => {
    const s = show();
    fireEvent.change(part(sv['clip.start']).getByLabelText(sv['clip.time']), {
      target: { value: 'en halv' },
    });
    expect(screen.getByRole('alert').textContent).toBe(sv['clip.invalidTime']);
    expect(s.onChange).not.toHaveBeenCalled();
  });

  it('#23 start efter slut visar fel och ändrar inget', () => {
    const s = show();
    fireEvent.change(part(sv['clip.start']).getByLabelText(sv['clip.time']), {
      target: { value: '1:30' },
    });
    expect(screen.getByRole('alert').textContent).toBe(sv['clip.startAfterEnd']);
    expect(s.onChange).not.toHaveBeenCalled();
  });

  it('#23 ±1 s och ±0,1 s ändrar tiden och stannar inom låten', () => {
    const s = show({ trackUri: TRACK.uri, startMs: 500, endMs: 199_500 });
    fireEvent.click(part(sv['clip.start']).getByRole('button', { name: sv['clip.plusTenth'] }));
    expect(s.current().startMs).toBe(600);
    fireEvent.click(part(sv['clip.start']).getByRole('button', { name: sv['clip.minusSecond'] }));
    expect(s.current().startMs).toBe(0);
    fireEvent.click(part(sv['clip.end']).getByRole('button', { name: sv['clip.plusSecond'] }));
    expect(s.current().endMs).toBe(200_000);
    fireEvent.click(part(sv['clip.end']).getByRole('button', { name: sv['clip.minusTenth'] }));
    expect(s.current().endMs).toBe(199_900);
  });

  it('#23 skjutreglaget ändrar tiden', () => {
    const s = show();
    fireEvent.input(part(sv['clip.end']).getByLabelText(sv['clip.slider']), {
      target: { value: '75000' },
    });
    expect(s.current().endMs).toBe(75_000);
  });

  it('#23 "Markera här" sätter start eller slut till aktuell position', async () => {
    const s = show({ trackUri: TRACK.uri, startMs: 0, endMs: null });
    fireEvent.click(part(sv['clip.start']).getByRole('button', { name: sv['clip.markHere'] }));
    await waitFor(() => expect(s.current().startMs).toBe(42_300));
  });

  it('#23 nollställ ger låtens början respektive slut', () => {
    const s = show();
    fireEvent.click(part(sv['clip.start']).getByRole('button', { name: sv['clip.fromStart'] }));
    expect(s.current().startMs).toBe(0);
    fireEvent.click(part(sv['clip.end']).getByRole('button', { name: sv['clip.toEnd'] }));
    expect(s.current().endMs).toBeNull();
  });

  it('#23 provlyssna spelar klippet precis som i matchen', () => {
    const s = show();
    fireEvent.click(screen.getByRole('button', { name: sv['clip.preview'] }));
    expect(s.preview.play).toHaveBeenCalledWith({
      trackUri: TRACK.uri,
      startMs: 30_000,
      endMs: 60_000,
    });
  });
});

describe('#36 provlyssningens position', () => {
  it('#36 uppspelningspositionen visas under provlyssning', async () => {
    const preview = { play: vi.fn(), stop: vi.fn(), position: vi.fn(async () => 12_000) };
    renderWithI18n(
      <Harness
        initial={{ trackUri: TRACK.uri, startMs: 10_000, endMs: 30_000 }}
        onChange={vi.fn()}
        preview={preview}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: sv['clip.preview'] }));
    expect(
      await screen.findByLabelText(sv['timeline.position'].replace('{time}', '0:12,0')),
    ).toBeTruthy();
  });
});

describe('#315 hitta rätt ställe i låten', () => {
  const svText = sv as Record<string, string>;
  const button = (key: string) => screen.getByRole('button', { name: svText[key] ?? key });
  const findButton = (key: string) => screen.findByRole('button', { name: svText[key] ?? key });

  it('#315 Spela spelar låten från där du är, och knappen blir Pausa', async () => {
    const s = show();
    fireEvent.click(button('clip.play'));
    expect(s.preview.play).toHaveBeenCalledWith({
      trackUri: TRACK.uri,
      startMs: 30_000,
      endMs: null,
    });
    expect(await findButton('clip.pause')).toBeTruthy();
  });

  it('#315 Pausa stoppar, och Spela fortsätter där den pausade', async () => {
    const s = show();
    fireEvent.click(button('clip.play'));
    fireEvent.click(await findButton('clip.pause'));
    expect(s.preview.stop).toHaveBeenCalledOnce();
    fireEvent.click(await findButton('clip.play'));
    expect(s.preview.play).toHaveBeenLastCalledWith({
      trackUri: TRACK.uri,
      startMs: 42_300,
      endMs: null,
    });
  });

  it('#315 Start här och Slut här sätter start och slut där du är', async () => {
    const s = show({ trackUri: TRACK.uri, startMs: 0, endMs: null });
    fireEvent.click(button('clip.play'));
    await findButton('clip.pause');
    fireEvent.click(button('clip.endHere'));
    expect(s.current().endMs).toBe(42_300);
    cleanup();
    const t = show({ trackUri: TRACK.uri, startMs: 0, endMs: null });
    fireEvent.click(button('clip.play'));
    await findButton('clip.pause');
    fireEvent.click(button('clip.startHere'));
    expect(t.current().startMs).toBe(42_300);
  });

  it('#315 ett tryck på tidslinjen flyttar dit du är', () => {
    const s = show();
    const bar = screen.getByRole('group', { name: sv['timeline.label'] });
    bar.getBoundingClientRect = () => ({ left: 0, width: 1_000 }) as DOMRect;
    fireEvent.click(bar, { clientX: 250 });
    expect(screen.getByLabelText(sv['timeline.position'].replace('{time}', '0:50,0'))).toBeTruthy();
    fireEvent.click(button('clip.startHere'));
    expect(s.current().startMs).toBe(50_000);
  });

  it('#315 stegen och tidsfälten ligger under Finjustera, hopfällt', () => {
    show();
    for (const edge of ['clip.start', 'clip.end'] as const) {
      const details = screen.getByRole('group', { name: sv[edge] }).closest('details');
      expect(details, edge).not.toBeNull();
      expect(details!.open).toBe(false);
      expect(details!.querySelector('summary')?.textContent).toBe(svText['clip.fineTune']);
    }
  });

  it('#315 start och slut har var sin färgklass på knapparna', () => {
    show();
    expect(button('clip.startHere').classList.contains('edge-start')).toBe(true);
    expect(button('clip.endHere').classList.contains('edge-end')).toBe(true);
  });

  it('#315 texterna finns på båda språken', async () => {
    const { en } = await import('../../i18n/en');
    for (const key of [
      'clip.play',
      'clip.pause',
      'clip.startHere',
      'clip.endHere',
      'clip.fineTune',
    ]) {
      expect(svText[key], key).toBeTruthy();
      expect((en as Record<string, string>)[key], key).toBeTruthy();
    }
  });
});
