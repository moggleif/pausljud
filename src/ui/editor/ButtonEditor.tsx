import { useState } from 'preact/hooks';
import type { ButtonsControl } from '../../app/buttons';
import { GROUPS, type Button, type Side } from '../../model/types';
import { suggestHotkey } from '../../app/hotkeys';
import { soundCounts } from '../../app/soundSummary';
import { buttonLabel } from '../buttonLabel';
import { useI18n } from '../i18nContext';
import type { ClipPreview } from '../clip/ClipEditor';
import { ButtonForm, type LoadModelTrack } from './ButtonForm';
import type { TrackSearch } from './TrackAdder';

interface RowProps {
  button: Button;
  control: ButtonsControl;
  onEdit: (id: string) => void;
}

function ConfirmRemove({
  name,
  onConfirm,
  onCancel,
}: {
  name: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { t } = useI18n();
  const question = t('editor.confirmQuestion', { name });
  return (
    <span class="editor-actions" role="group" aria-label={question}>
      <span>{question}</span>
      <button type="button" class="danger" onClick={onConfirm}>
        {t('editor.confirmRemove')}
      </button>
      <button type="button" class="secondary" onClick={onCancel}>
        {t('editor.cancel')}
      </button>
    </span>
  );
}

/** Antal låtar på knappens sidor, och en markering när en sida saknar ljud (#193). */
function SoundSummary({ button }: { button: Button }) {
  const { t } = useI18n();
  const { home, away } = soundCounts(button);
  const text = (count: number) =>
    count === 0
      ? t('editor.summary.none')
      : count === 1
        ? t('editor.summary.one')
        : t('editor.summary.many', { count });
  const silent = home === 0 || away === 0;
  return (
    <span class={silent ? 'editor-summary warn' : 'editor-summary'}>
      {away === null
        ? text(home)
        : t('editor.summary.team', { home: text(home), away: text(away) })}
    </span>
  );
}

function ButtonRow({ button, control, onEdit }: RowProps) {
  const { t } = useI18n();
  const [confirming, setConfirming] = useState(false);
  const name = buttonLabel(button, t);
  return (
    <li class="editor-row">
      <span class="editor-swatch" style={{ '--button-color': button.color }} aria-hidden="true">
        {button.icon}
      </span>
      <span class="editor-text">
        <span class="editor-name">{name}</span>
        <SoundSummary button={button} />
      </span>
      {confirming ? (
        <ConfirmRemove
          name={name}
          onConfirm={() => control.remove(button.id)}
          onCancel={() => setConfirming(false)}
        />
      ) : (
        <span class="editor-actions">
          <button type="button" class="secondary" onClick={() => onEdit(button.id)}>
            {t('editor.edit')}
          </button>
          <button
            type="button"
            class="secondary"
            aria-label={t('editor.moveUp')}
            onClick={() => control.move(button.id, -1)}
          >
            ↑
          </button>
          <button
            type="button"
            class="secondary"
            aria-label={t('editor.moveDown')}
            onClick={() => control.move(button.id, 1)}
          >
            ↓
          </button>
          <button type="button" class="secondary" onClick={() => setConfirming(true)}>
            {t('editor.remove')}
          </button>
        </span>
      )}
    </li>
  );
}

/** Lagknapparna eller de allmänna knapparna, under sin rubrik (#169). */
function ButtonList({
  group,
  control,
  onEdit,
}: {
  group: Button['group'];
  control: ButtonsControl;
  onEdit: (id: string) => void;
}) {
  const { t } = useI18n();
  return (
    <section aria-labelledby={`editor-list-${group}`}>
      <h3 id={`editor-list-${group}`}>{t(`editor.list.${group}`)}</h3>
      <ul class="editor-list">
        {control.buttons.value
          .filter((b) => b.group === group)
          .map((b) => (
            <ButtonRow key={b.id} button={b} control={control} onEdit={onEdit} />
          ))}
      </ul>
    </section>
  );
}

/**
 * Skapa, ändra, sortera och ta bort knappar (#22), lagknappar och allmänna var för sig (#169).
 * Ändra och Ny knapp öppnar samma blad som i matchvyn (#305).
 */
export function ButtonEditor({
  control,
  loadTrack,
  preview,
  ...finder
}: TrackSearch & {
  control: ButtonsControl;
  loadTrack: LoadModelTrack;
  /** Provlyssning genom ljudmotorn (#23). */
  preview?: ClipPreview;
}) {
  const { t } = useI18n();
  const [editing, setEditing] = useState<string | null>(null);
  const [created, setCreated] = useState<string | null>(null);
  const buttons = control.buttons.value;
  const current = buttons.find((b) => b.id === editing);
  return (
    <section class="card">
      <h2>{t('editor.title')}</h2>
      {GROUPS.map((group) => (
        <ButtonList key={group} group={group} control={control} onEdit={setEditing} />
      ))}
      <button
        type="button"
        class="primary"
        onClick={() => {
          const id = control.add({ hotkey: suggestHotkey(buttons) });
          setCreated(id);
          setEditing(id);
        }}
      >
        {t('editor.add')}
      </button>
      {current && (
        <ButtonSheet
          buttonId={current.id}
          control={control}
          loadTrack={loadTrack}
          preview={preview}
          {...finder}
          isNew={current.id === created}
          onClose={() => setEditing(null)}
        />
      )}
    </section>
  );
}

type SheetProps = TrackSearch & {
  control: ButtonsControl;
  loadTrack: LoadModelTrack;
  preview?: ClipPreview;
  buttonId: string;
  isNew: boolean;
  /** Sidan man tryckte på i matchvyn (#299). */
  side?: Side;
  onClose: () => void;
};

/** En knapps formulär som ett blad över matchvyn, med ✕ och Klar (#220). */
export function ButtonSheet({ buttonId, onClose, control, ...rest }: SheetProps) {
  const { t } = useI18n();
  const current = control.buttons.value.find((b) => b.id === buttonId);
  if (!current) return null;
  return (
    <div
      class="sheet"
      role="dialog"
      aria-modal="true"
      aria-label={buttonLabel(current, t) || t('editor.unnamed')}
    >
      <div class="sheet-body">
        <button
          type="button"
          class="secondary close-view sheet-close"
          aria-label={t('nav.close')}
          onClick={onClose}
        >
          <span aria-hidden="true">✕</span>
        </button>
        <ButtonForm button={current} control={control} {...rest} onDone={onClose} />
      </div>
    </div>
  );
}
