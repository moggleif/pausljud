import { useEffect, useRef, useState } from 'preact/hooks';
import type { ButtonsControl } from '../../app/buttons';
import { duplicateHotkeys, hotkeyFromInput } from '../../app/hotkeys';
import { BUTTON_COLORS } from '../../app/buttons';
import { soundOf } from '../../model/sides';
import type { Button, Side, Sound } from '../../model/types';
import { buttonLabel } from '../buttonLabel';
import { useI18n } from '../i18nContext';
import type { ClipPreview } from '../clip/ClipEditor';
import { ClipList } from './ClipList';
import type { LoadModelTrack, TrackSearch } from './TrackAdder';

export type { LoadModelTrack } from './TrackAdder';

const GROUPS = ['team', 'general'] as const;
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

interface SideProps extends FormProps {
  side: Side;
}

const useSound = ({ button, side, control }: SideProps) => ({
  sound: soundOf(button, side),
  change: (patch: Partial<Sound>) => control.changeSound(button.id, side, patch),
});

function HotkeyField(props: SideProps) {
  const { t } = useI18n();
  const { sound, change } = useSound(props);
  const [reserved, setReserved] = useState(false);
  const duplicate =
    sound.hotkey !== null && duplicateHotkeys(props.control.buttons.value).has(sound.hotkey);
  const warning = reserved
    ? 'editor.hotkey.reserved'
    : duplicate
      ? 'editor.hotkey.duplicate'
      : null;
  const id = `button-hotkey-${props.side}`;
  return (
    <div class="field">
      <label for={id}>{t('editor.hotkey')}</label>
      <input
        id={id}
        value={sound.hotkey ?? ''}
        maxLength={2}
        autocomplete="off"
        onInput={(e) => {
          const result = hotkeyFromInput(e.currentTarget.value);
          setReserved(!result.ok);
          if (result.ok) change({ hotkey: result.hotkey });
          else e.currentTarget.value = sound.hotkey ?? '';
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

/** Lagknapp eller allmän knapp (#169). */
function GroupField({ button, control }: FormProps) {
  const { t } = useI18n();
  return (
    <div class="field">
      <label for="button-group">{t('editor.group')}</label>
      <select
        id="button-group"
        value={button.group}
        onChange={(e) =>
          control.change(button.id, { group: e.currentTarget.value as Button['group'] })
        }
      >
        {GROUPS.map((g) => (
          <option key={g} value={g}>
            {t(`editor.group.${g}`)}
          </option>
        ))}
      </select>
      <p class="hint">{t('editor.group.hint')}</p>
    </div>
  );
}

function PlayFields(props: SideProps) {
  const { t } = useI18n();
  const { sound, change } = useSound(props);
  const pickId = `button-pick-${props.side}`;
  const autoId = `button-auto-${props.side}`;
  return (
    <>
      <div class="field">
        <label for={pickId}>{t('editor.pick')}</label>
        <select
          id={pickId}
          value={sound.pick}
          onChange={(e) => change({ pick: e.currentTarget.value as Sound['pick'] })}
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
          id={autoId}
          type="checkbox"
          checked={sound.autoContinue}
          onChange={(e) => change({ autoContinue: e.currentTarget.checked })}
        />
        <label for={autoId}>{t('editor.autoContinue')}</label>
      </div>
      <MaxPlayTime {...props} />
    </>
  );
}

/** Sekunder till millisekunder, eller ingen gräns för tomt och ogiltigt (#216). */
const maxFromSeconds = (text: string): number | undefined => {
  const seconds = Number(text);
  return text.trim() !== '' && Number.isFinite(seconds) && seconds > 0
    ? Math.round(seconds * 1000)
    : undefined;
};

/** Längsta speltid för sidan (#216). */
function MaxPlayTime(props: SideProps) {
  const { t } = useI18n();
  const { sound, change } = useSound(props);
  const id = `button-max-${props.side}`;
  const hintId = `${id}-hint`;
  return (
    <div class="field">
      <label for={id}>{t('editor.maxSeconds')}</label>
      <input
        id={id}
        type="number"
        min={1}
        inputMode="numeric"
        aria-describedby={hintId}
        value={sound.maxMs === undefined ? '' : sound.maxMs / 1000}
        onInput={(e) => change({ maxMs: maxFromSeconds(e.currentTarget.value) })}
      />
      <p class="hint" id={hintId}>
        {t('editor.maxSeconds.hint')}
      </p>
    </div>
  );
}

type SoundProps = SideProps & TrackSearch & { loadTrack: LoadModelTrack; preview?: ClipPreview };

/** Rubriken för en sida: lagets namn när det finns (#169). */
function useLegend({ button, side, control }: SideProps): string {
  const { t } = useI18n();
  if (button.group === 'general') return t('editor.sound');
  const team = control.teams.value[side];
  const label = t(`editor.side.${side}`);
  return team ? `${label} · ${team}` : label;
}

/** Tangent, låtar och låtval för en sida av knappen. */
function SoundFields(props: SoundProps) {
  const { button, side, control, ...rest } = props;
  return (
    <fieldset class="sound">
      <legend>{useLegend(props)}</legend>
      <HotkeyField button={button} side={side} control={control} />
      <ClipList button={button} side={side} control={control} {...rest} />
      <PlayFields button={button} side={side} control={control} />
    </fieldset>
  );
}

/** Formuläret för en knapp: utseende, grupp, och ljud för varje sida (#169). */
export function ButtonForm({
  onDone,
  ...props
}: FormProps &
  TrackSearch & {
    loadTrack: LoadModelTrack;
    onDone: () => void;
    preview?: ClipPreview;
    /** En ny knapp visar utseendet öppet (#193). */
    isNew?: boolean;
  }) {
  const { t } = useI18n();
  const { button, control, isNew = false } = props;
  const heading = useRef<HTMLHeadingElement>(null);
  // Fokus, och därmed rullning, till formuläret när en knapp öppnas (#193).
  useEffect(() => heading.current?.focus(), [button.id]);
  const sides: Side[] = button.group === 'team' ? ['home', 'away'] : ['home'];
  return (
    <form
      class="editor-form"
      onSubmit={(e) => {
        e.preventDefault();
        onDone();
      }}
    >
      <h3 ref={heading} tabIndex={-1}>
        {buttonLabel(button, t) || t('editor.unnamed')}
      </h3>
      {sides.map((side) => (
        <SoundFields key={side} side={side} {...props} />
      ))}
      <details class="looks" open={isNew}>
        <summary>{t('editor.looks')}</summary>
        <LooksFields button={button} control={control} />
        <GroupField button={button} control={control} />
      </details>
      <button type="submit" class="primary">
        {t('editor.done')}
      </button>
    </form>
  );
}
