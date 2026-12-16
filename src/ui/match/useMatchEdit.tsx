import { useState } from 'preact/hooks';
import { suggestHotkey } from '../../app/hotkeys';
import type { ButtonsControl } from '../../app/buttons';
import type { ClipPreview } from '../clip/ClipEditor';
import type { LoadModelTrack, TrackSearch } from '../editor/TrackAdder';
import { LazyButtonSheet } from '../editor/LazyButtonEditor';
import type { Side } from '../../model/types';
import type { MatchEdit } from './MatchView';

export type MatchButtons = TrackSearch & {
  control: ButtonsControl;
  loadTrack: LoadModelTrack;
  preview?: ClipPreview;
};

/**
 * Pennans ändra-läge i matchvyn (#220): ett tryck på en knapp öppnar dess formulär som ett
 * blad, och Ny knapp skapar en knapp i kolumnens grupp. Utan knappredigeraren finns ingen penna.
 */
export function useMatchEdit(buttons?: MatchButtons) {
  const [active, setActive] = useState(false);
  const [open, setOpen] = useState<{ id: string; isNew: boolean; side?: Side } | null>(null);
  if (!buttons) return { active: false, edit: undefined, sheet: null };
  const { control } = buttons;
  const edit: MatchEdit = {
    active,
    toggle: () => {
      setActive(!active);
      setOpen(null);
    },
    onEdit: (id, side) => setOpen({ id, isNew: false, side }),
    onAdd: (group) => {
      const id = control.add({ group, hotkey: suggestHotkey(control.buttons.value) });
      setOpen({ id, isNew: true });
    },
  };
  const sheet = open && (
    <LazyButtonSheet
      {...buttons}
      buttonId={open.id}
      isNew={open.isNew}
      side={open.side}
      onClose={() => setOpen(null)}
    />
  );
  return { active, edit, sheet };
}
