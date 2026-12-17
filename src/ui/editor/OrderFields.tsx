import { useState } from 'preact/hooks';
import type { ButtonsControl } from '../../app/buttons';
import type { Button } from '../../model/types';
import { buttonLabel } from '../buttonLabel';
import { useI18n } from '../i18nContext';

/** Frågar en gång innan en knapp tas bort (#22). */
export function ConfirmRemove({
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

/** Flytta upp och ned inom gruppen (#345). */
function MoveButtons({
  id,
  index,
  count,
  control,
}: {
  id: string;
  index: number;
  count: number;
  control: ButtonsControl;
}) {
  const { t } = useI18n();
  return (
    <div class="row">
      <button
        type="button"
        class="secondary"
        disabled={index <= 0}
        onClick={() => control.move(id, -1)}
      >
        <span aria-hidden="true">↑</span> {t('editor.moveUp')}
      </button>
      <button
        type="button"
        class="secondary"
        disabled={index >= count - 1}
        onClick={() => control.move(id, 1)}
      >
        <span aria-hidden="true">↓</span> {t('editor.moveDown')}
      </button>
    </div>
  );
}

/** Knappens plats i sin grupp, flytta upp och ned, och ta bort den (#345). */
export function OrderFields({
  button,
  control,
  onRemoved,
}: {
  button: Button;
  control: ButtonsControl;
  onRemoved: () => void;
}) {
  const { t } = useI18n();
  const [confirming, setConfirming] = useState(false);
  const group = control.buttons.value.filter((b) => b.group === button.group);
  const index = group.findIndex((b) => b.id === button.id);
  return (
    <fieldset class="order">
      <legend>{t('editor.order')}</legend>
      <p>{t('editor.position', { n: index + 1, count: group.length })}</p>
      <MoveButtons id={button.id} index={index} count={group.length} control={control} />
      {confirming ? (
        <ConfirmRemove
          name={buttonLabel(button, t)}
          onConfirm={() => {
            onRemoved();
            control.remove(button.id);
          }}
          onCancel={() => setConfirming(false)}
        />
      ) : (
        <button type="button" class="destructive" onClick={() => setConfirming(true)}>
          {t('editor.removeButton')}
        </button>
      )}
    </fieldset>
  );
}
