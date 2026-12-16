import type { ReadonlySignal } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import type { IncomingState, SharePreview } from '../app/incomingShare';
import { useI18n } from './i18nContext';

interface IncomingShareProps {
  control: {
    state: ReadonlySignal<IncomingState>;
    use: () => void;
    dismiss: () => void;
    /** Spotify är inte kopplat: förklara Pausljud och visa nästa steg (#295). */
    newcomer?: boolean;
  };
  /** Koppla Spotify i nästa steg öppnar Inställningar (#295). */
  onOpenSpotify?: () => void;
}

/** Vad länken innehåller, och Använd eller Inte nu. */
function Preview({ preview, control }: { preview: SharePreview } & IncomingShareProps) {
  const { t } = useI18n();
  return (
    <>
      {control.newcomer && <p>{t('about.text')}</p>}
      <p class="share-name">{preview.name}</p>
      <p>
        {t('share.incoming.summary', {
          buttons: preview.buttons,
          tracks: preview.tracks,
        })}
      </p>
      {preview.localFiles > 0 && (
        <p class="hint">{t('share.incoming.localFiles', { count: preview.localFiles })}</p>
      )}
      <div class="intro-actions">
        <button type="button" class="primary" onClick={control.use}>
          {t('share.incoming.use')}
        </button>
        <button type="button" class="secondary" onClick={control.dismiss}>
          {t('share.incoming.later')}
        </button>
      </div>
    </>
  );
}

/** En trasig länk: ett meddelande och Stäng. */
function Invalid({ control }: IncomingShareProps) {
  const { t } = useI18n();
  return (
    <>
      <p role="alert">{t('share.incoming.invalid')}</p>
      <div class="intro-actions">
        <button type="button" class="primary" onClick={control.dismiss}>
          {t('share.incoming.close')}
        </button>
      </div>
    </>
  );
}

/** Nästa steg efter Använd för den som inte kopplat Spotify (#295). */
function NextStep({ control, onOpenSpotify }: IncomingShareProps) {
  const { t } = useI18n();
  return (
    <>
      <p>{t('share.incoming.next.text')}</p>
      <div class="intro-actions">
        {onOpenSpotify && (
          <button type="button" class="primary" onClick={onOpenSpotify}>
            {t('share.incoming.next.spotify')}
          </button>
        )}
      </div>
      <button type="button" class="link" onClick={control.dismiss}>
        {t('intro.later')}
      </button>
    </>
  );
}

/** Dialogens innehåll för läget: förhandsvisning, trasig länk eller nästa steg. */
function Content({ state, ...props }: IncomingShareProps & { state: NonNullable<IncomingState> }) {
  if (state === 'invalid') return <Invalid control={props.control} />;
  if (state === 'next') return <NextStep {...props} />;
  return <Preview preview={state} control={props.control} />;
}

/**
 * En delad länk när appen öppnas, som i Libell (#249): vad den innehåller innan något
 * sparas, i stället för introt.
 */
export function IncomingShare({ control, onOpenSpotify }: IncomingShareProps) {
  const { t } = useI18n();
  const heading = useRef<HTMLHeadingElement>(null);
  const state = control.state.value;
  useEffect(() => {
    if (state) heading.current?.focus();
  }, [state]);
  if (!state) return null;
  return (
    <div class="intro" role="dialog" aria-modal="true" aria-labelledby="incoming-title">
      <div class="intro-body">
        <h2 id="incoming-title" ref={heading} tabIndex={-1}>
          {t(state === 'next' ? 'share.incoming.next.title' : 'share.incoming.title')}
        </h2>
        <Content state={state} control={control} onOpenSpotify={onOpenSpotify} />
      </div>
    </div>
  );
}
