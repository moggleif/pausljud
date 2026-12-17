import { fireEvent, screen } from '@testing-library/preact';
import { useMatchEdit, type MatchButtons } from '../ui/match/useMatchEdit';

const ADD = 'test: ny knapp';
const EDIT = 'test: ändra ';

/**
 * Pennans ändra-läge utan resten av matchvyn (#350): Ny knapp och ett tryck på en knapp
 * öppnar samma blad som i matchvyn, genom den riktiga useMatchEdit.
 */
export function EditHarness({ buttons }: { buttons: MatchButtons }) {
  const editing = useMatchEdit(buttons);
  return (
    <>
      <button type="button" onClick={() => editing.edit?.onAdd('team')}>
        {ADD}
      </button>
      {buttons.control.buttons.value.map((b) => (
        <button key={b.id} type="button" onClick={() => editing.edit?.onEdit(b.id)}>
          {EDIT + b.id}
        </button>
      ))}
      {editing.sheet}
    </>
  );
}

/** Skapar en ny knapp och väntar på dess blad. */
export async function openNew() {
  fireEvent.click(screen.getByRole('button', { name: ADD }));
  return screen.findByRole('dialog');
}

/** Öppnar bladet för knappen med id och väntar på det. */
export async function openButton(id: string) {
  fireEvent.click(await screen.findByRole('button', { name: EDIT + id }));
  return screen.findByRole('dialog');
}
