// @vitest-environment jsdom
import { cleanup, fireEvent, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sv } from '../../i18n/sv';
import type { Clip, Track } from '../../model/types';
import { renderWithI18n } from '../../test/renderWithI18n';
import { dragEdge, Timeline, timeAtX } from './Timeline';

const TRACK: Track = {
  uri: 'spotify:track:4cOdK2wGLETKBW3PvgPWqT',
  name: 'Segerlåten',
  artists: 'Bandet',
  durationMs: 200_000,
  image: '',
};

const CLIP: Clip = { trackUri: TRACK.uri, startMs: 30_000, endMs: 60_000 };

afterEach(cleanup);

describe('#36 tidslinjen räknar', () => {
  it('#36 en plats på tidslinjen blir en tid i låten', () => {
    const bar = { left: 100, width: 1_000 };
    expect(timeAtX(600, bar, 200_000)).toBe(100_000);
    expect(timeAtX(100, bar, 200_000)).toBe(0);
  });

  it('#36 start och slut stannar inom låtens längd', () => {
    const bar = { left: 100, width: 1_000 };
    expect(timeAtX(0, bar, 200_000)).toBe(0);
    expect(timeAtX(5_000, bar, 200_000)).toBe(200_000);
    expect(dragEdge(CLIP, { edge: 'end', timeMs: 500_000, durationMs: 200_000 }).endMs).toBe(
      200_000,
    );
  });

  it('#36 start kan inte dras förbi slut', () => {
    const dragged = dragEdge(CLIP, { edge: 'start', timeMs: 90_000, durationMs: 200_000 });
    expect(dragged.startMs).toBeLessThan(dragged.endMs!);
    expect(dragged.endMs).toBe(60_000);
  });

  it('#36 slut kan inte dras före start', () => {
    const dragged = dragEdge(CLIP, { edge: 'end', timeMs: 10_000, durationMs: 200_000 });
    expect(dragged.endMs).toBeGreaterThan(dragged.startMs);
    expect(dragged.startMs).toBe(30_000);
  });

  it('#36 ett klipp till låtens slut kan få ett slut', () => {
    const open = { ...CLIP, endMs: null };
    expect(dragEdge(open, { edge: 'end', timeMs: 90_000, durationMs: 200_000 }).endMs).toBe(90_000);
  });
});

describe('#36 tidslinjen i klippredigeraren', () => {
  function show(position: number | null = null, clip = CLIP) {
    const onChange = vi.fn();
    renderWithI18n(<Timeline clip={clip} track={TRACK} position={position} onChange={onChange} />);
    return onChange;
  }

  it('#36 start och slut syns som reglage med sin tid', () => {
    show();
    const start = screen.getByRole('slider', { name: sv['clip.start'] });
    const end = screen.getByRole('slider', { name: sv['clip.end'] });
    expect(start.getAttribute('aria-valuenow')).toBe('30000');
    expect(end.getAttribute('aria-valuenow')).toBe('60000');
    expect(start.getAttribute('aria-valuemax')).toBe('200000');
  });

  it('#36 start flyttas med piltangenterna', () => {
    const onChange = show();
    fireEvent.keyDown(screen.getByRole('slider', { name: sv['clip.start'] }), {
      key: 'ArrowRight',
    });
    expect(onChange).toHaveBeenCalledWith({ ...CLIP, startMs: 31_000 });
  });

  it('#36 start kan inte flyttas förbi slut med tangenterna', () => {
    const onChange = show(null, { ...CLIP, startMs: 59_500 });
    fireEvent.keyDown(screen.getByRole('slider', { name: sv['clip.start'] }), {
      key: 'ArrowRight',
    });
    const [next] = onChange.mock.calls[0] as [Clip];
    expect(next.startMs).toBeLessThan(60_000);
  });

  it('#36 start dras med pekaren', () => {
    const onChange = show();
    const bar = screen.getByRole('group', { name: sv['timeline.label'] });
    bar.getBoundingClientRect = () => ({ left: 0, width: 1_000 }) as DOMRect;
    const start = screen.getByRole('slider', { name: sv['clip.start'] });
    fireEvent.pointerDown(start, { clientX: 150, pointerId: 1 });
    fireEvent.pointerMove(start, { clientX: 200, pointerId: 1 });
    fireEvent.pointerUp(start, { pointerId: 1 });
    expect(onChange).toHaveBeenLastCalledWith({ ...CLIP, startMs: 40_000 });
  });

  it('#36 uppspelningspositionen visas under provlyssning', () => {
    show(45_000);
    const marker = screen.getByLabelText(sv['timeline.position'].replace('{time}', '0:45,0'));
    expect(marker).toBeTruthy();
  });

  it('#36 utan provlyssning syns ingen position', () => {
    show(null);
    expect(screen.queryByLabelText(/Spelar nu/)).toBeNull();
  });
});
