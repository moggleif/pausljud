import { useState } from 'preact/hooks';
import type { ButtonsControl } from '../../app/buttons';
import { GROUPS, type Button } from '../../model/types';
import { suggestHotkey } from '../../app/hotkeys';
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

function ButtonRow({ button, control, onEdit }: RowProps) {
  const { t } = useI18n();
  const [confirming, setConfirming] = useState(false);
  const name = buttonLabel(button, t);
  return (
    <li class="editor-row">
      <span class="editor-swatch" style={{ '--button-color': button.color }} aria-hidden="true">
        {button.icon}
      </span>
      <span class="editor-name">{name}</span>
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

/** Skapa, ändra, sortera och ta bort knappar (#22), lagknappar och allmänna var för sig (#169). */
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
  const buttons = control.buttons.value;
  const current = buttons.find((b) => b.id === editing);
  return (
    <section class="card">
      <h2>{t('editor.title')}</h2>
      {GROUPS.map((group) => (
        <section key={group} aria-labelledby={`editor-list-${group}`}>
          <h3 id={`editor-list-${group}`}>{t(`editor.list.${group}`)}</h3>
          <ul class="editor-list">
            {buttons
              .filter((b) => b.group === group)
              .map((b) => (
                <ButtonRow key={b.id} button={b} control={control} onEdit={setEditing} />
              ))}
          </ul>
        </section>
      ))}
      <button
        type="button"
        class="primary"
        onClick={() => setEditing(control.add({ hotkey: suggestHotkey(buttons) }))}
      >
        {t('editor.add')}
      </button>
      {current && (
        <ButtonForm
          button={current}
          control={control}
          loadTrack={loadTrack}
          preview={preview}
          {...finder}
          onDone={() => setEditing(null)}
        />
      )}
    </section>
  );
}
