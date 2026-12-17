import type { ButtonsControl } from '../../app/buttons';
import type { Side } from '../../model/types';
import { buttonLabel } from '../buttonLabel';
import { useI18n } from '../i18nContext';
import type { ClipPreview } from '../clip/ClipEditor';
import { ButtonForm, type LoadModelTrack } from './ButtonForm';
import type { TrackSearch } from './TrackAdder';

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
