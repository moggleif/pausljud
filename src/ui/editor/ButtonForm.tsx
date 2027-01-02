import { Toggle } from '../Toggle';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { ButtonsControl } from '../../app/buttons';
import { duplicateHotkeys, hotkeyFromInput } from '../../app/hotkeys';
import { BUTTON_COLORS } from '../../app/buttons';
import { soundOf } from '../../model/sides';
import type { Button, Side, Sound } from '../../model/types';
import { buttonLabel } from '../buttonLabel';
import { useI18n } from '../i18nContext';
import type { ClipPreview } from '../clip/ClipEditor';
import { ClipList, IntroField } from './ClipList';
import { PlaylistField, SourceChoice } from './PlaylistField';
import { OrderFields } from './OrderFields';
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
      <ColorField color={button.color} onChange={(color) => change({ color })} />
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

/** Färgen väljs bland färgade rutor med färgens namn för skärmläsare (#343). */
function ColorField({ color, onChange }: { color: string; onChange: (color: string) => void }) {
  const { t } = useI18n();
  return (
    <fieldset class="swatches">
      <legend>{t('editor.color')}</legend>
      {BUTTON_COLORS.map((c, index) => (
        <label key={c} class="swatch" style={{ '--button-color': c }}>
          <input
            type="radio"
            name="button-color"
            value={c}
            checked={color === c}
            onChange={() => onChange(c)}
          />
          <span class="visually-hidden">{t(`editor.colors.${index}` as 'editor.colors.0')}</span>
        </label>
      ))}
    </fieldset>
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

/** Hur knappen väljer bland sina låtar (#17). */
function PickFields(props: SideProps) {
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
      <Toggle
        id={autoId}
        label={t('editor.autoContinue')}
        checked={sound.autoContinue}
        onChange={(autoContinue) => change({ autoContinue })}
      />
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

/** Låtarna först för en sida av knappen, och tangent, intro och låtval under Mer (#299). */
function SoundFields(props: SoundProps) {
  const { t } = useI18n();
  const { button, side, control, ...rest } = props;
  // Bara allmänna knappar spelar länge nog för en spellista (#369).
  const choosable = button.group === 'general';
  const fromPlaylist = choosable && soundOf(button, side).usePlaylist === true;
  const Songs = fromPlaylist ? PlaylistField : ClipList;
  return (
    <fieldset class="sound">
      <legend>{useLegend(props)}</legend>
      {choosable && <SourceChoice button={button} side={side} control={control} />}
      <Songs button={button} side={side} control={control} {...rest} />
      <details class="more">
        <summary>{t('editor.more')}</summary>
        <HotkeyField button={button} side={side} control={control} />
        <IntroField button={button} side={side} control={control} preview={rest.preview} />
        {!fromPlaylist && <PickFields button={button} side={side} control={control} />}
        <MaxPlayTime button={button} side={side} control={control} />
      </details>
    </fieldset>
  );
}

/** En lagknapp från matchvyn visar sidan man tryckte på, en ny knapp båda (#299). */
function sidesToShow(button: Button, isNew: boolean, side?: Side): Side[] {
  if (button.group === 'general') return ['home'];
  return side && !isNew ? [side] : ['home', 'away'];
}

/**
 * Formuläret för en knapp: utseende, grupp, och ljud för varje sida (#169). Knappen står i sin
 * färg överst, och delarna är kort med knappens färg i kanten (#343).
 */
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
    /** Bara den här sidan av en lagknapp (#299). */
    side?: Side;
  }) {
  const { t } = useI18n();
  const { button, control, isNew = false, side, ...rest } = props;
  const heading = useRef<HTMLHeadingElement>(null);
  // Fokus, och därmed rullning, till formuläret när en knapp öppnas (#193).
  useEffect(() => heading.current?.focus(), [button.id]);
  const sides = sidesToShow(button, isNew, side);
  return (
    <form
      class="editor-form"
      style={{ '--button-color': button.color }}
      onSubmit={(e) => {
        e.preventDefault();
        onDone();
      }}
    >
      <h3 ref={heading} tabIndex={-1} style={{ '--button-color': button.color }}>
        <span aria-hidden="true">{button.icon}</span>{' '}
        {buttonLabel(button, t) || t('editor.unnamed')}
      </h3>
      {sides.map((s) => (
        <SoundFields key={s} side={s} button={button} control={control} {...rest} />
      ))}
      <details class="looks" open={isNew}>
        <summary>{t('editor.looks')}</summary>
        <LooksFields button={button} control={control} />
        <GroupField button={button} control={control} />
      </details>
      {!isNew && <OrderFields button={button} control={control} onRemoved={onDone} />}
      <button type="submit" class="primary">
        {t('editor.done')}
      </button>
    </form>
  );
}
