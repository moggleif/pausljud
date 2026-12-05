import { useState } from 'preact/hooks';
import type { ButtonsControl } from '../../app/buttons';
import { duplicateHotkeys, hotkeyFromInput } from '../../app/hotkeys';
import { BUTTON_COLORS } from '../../app/buttons';
import type { Button } from '../../model/types';
import { buttonLabel } from '../buttonLabel';
import { useI18n } from '../i18nContext';
import type { ClipPreview } from '../clip/ClipEditor';
import { ClipList } from './ClipList';
import type { LoadModelTrack, TrackSearch } from './TrackAdder';

export type { LoadModelTrack } from './TrackAdder';

const GROUPS = ['home', 'general', 'away'] as const;
const PICKS = ['first', 'sequence', 'random'] as const;

interface FormProps {
  button: Button;
  control: ButtonsControl;
}

function LooksFields({ button, control }: FormProps) {
  const { t } = useI18n();
  const change = (patch: Partial<Button>) => control.change(button.id, patch);
  return (
    <>
      <div class="field">
        <label for="button-name">{t('editor.name')}</label>
        <input
          id="button-name"
          value={button.name}
          placeholder={buttonLabel({ ...button, name: '' }, t)}
          maxLength={60}
          onInput={(e) => change({ name: e.currentTarget.value })}
        />
      </div>
      <div class="field">
        <label for="button-color">{t('editor.color')}</label>
        <select
          id="button-color"
          value={button.color}
          onChange={(e) => change({ color: e.currentTarget.value })}
        >
          {BUTTON_COLORS.map((color, index) => (
            <option key={color} value={color}>
              {t(`editor.colors.${index}` as 'editor.colors.0')}
            </option>
          ))}
        </select>
      </div>
      <div class="field">
        <label for="button-icon">{t('editor.icon')}</label>
        <input
          id="button-icon"
          value={button.icon}
          maxLength={16}
          onInput={(e) => change({ icon: e.currentTarget.value })}
        />
      </div>
    </>
  );
}

function HotkeyField({ button, control }: FormProps) {
  const { t } = useI18n();
  const [reserved, setReserved] = useState(false);
  const duplicate =
    button.hotkey !== null && duplicateHotkeys(control.buttons.value).has(button.hotkey);
  const warning = reserved
    ? 'editor.hotkey.reserved'
    : duplicate
      ? 'editor.hotkey.duplicate'
      : null;
  return (
    <div class="field">
      <label for="button-hotkey">{t('editor.hotkey')}</label>
      <input
        id="button-hotkey"
        value={button.hotkey ?? ''}
        maxLength={2}
        autocomplete="off"
        onInput={(e) => {
          const result = hotkeyFromInput(e.currentTarget.value);
          setReserved(!result.ok);
          if (result.ok) control.change(button.id, { hotkey: result.hotkey });
          else e.currentTarget.value = button.hotkey ?? '';
        }}
      />
      {warning ? (
        <p class="hint warn" role="alert">
          {t(warning)}
        </p>
      ) : (
        <p class="hint">{t('editor.hotkey.hint')}</p>
      )}
    </div>
  );
}

function PlaceFields({ button, control }: FormProps) {
  const { t } = useI18n();
  const change = (patch: Partial<Button>) => control.change(button.id, patch);
  return (
    <>
      <div class="field">
        <label for="button-group">{t('editor.group')}</label>
        <select
          id="button-group"
          value={button.group}
          onChange={(e) => change({ group: e.currentTarget.value as Button['group'] })}
        >
          {GROUPS.map((g) => (
            <option key={g} value={g}>
              {t(`match.group.${g}`)}
            </option>
          ))}
        </select>
      </div>
      <HotkeyField button={button} control={control} />
    </>
  );
}

function PlayFields({ button, control }: FormProps) {
  const { t } = useI18n();
  return (
    <>
      <div class="field">
        <label for="button-pick">{t('editor.pick')}</label>
        <select
          id="button-pick"
          value={button.pick}
          onChange={(e) =>
            control.change(button.id, { pick: e.currentTarget.value as Button['pick'] })
          }
        >
          {PICKS.map((p) => (
            <option key={p} value={p}>
              {t(`editor.pick.${p}`)}
            </option>
          ))}
        </select>
      </div>
      <div class="field checkbox">
        <input
          id="button-auto"
          type="checkbox"
          checked={button.autoContinue}
          onChange={(e) => control.change(button.id, { autoContinue: e.currentTarget.checked })}
        />
        <label for="button-auto">{t('editor.autoContinue')}</label>
      </div>
    </>
  );
}

/** Formuläret för en knapp: utseende, plats, låtar och låtval. */
export function ButtonForm({
  button,
  control,
  loadTrack,
  onDone,
  preview,
  ...finder
}: FormProps &
  TrackSearch & { loadTrack: LoadModelTrack; onDone: () => void; preview?: ClipPreview }) {
  const { t } = useI18n();
  return (
    <form
      class="editor-form"
      onSubmit={(e) => {
        e.preventDefault();
        onDone();
      }}
    >
      <h3>{buttonLabel(button, t) || t('editor.unnamed')}</h3>
      <LooksFields button={button} control={control} />
      <PlaceFields button={button} control={control} />
      <ClipList
        button={button}
        control={control}
        loadTrack={loadTrack}
        preview={preview}
        {...finder}
      />
      <PlayFields button={button} control={control} />
      <button type="submit" class="primary">
        {t('editor.done')}
      </button>
    </form>
  );
}
