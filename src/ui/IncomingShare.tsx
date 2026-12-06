import type { ReadonlySignal } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import type { IncomingState, SharePreview } from '../app/incomingShare';
import { useI18n } from './i18nContext';

interface IncomingShareProps {
  control: { state: ReadonlySignal<IncomingState>; use: () => void; dismiss: () => void };
}

/** Vad länken innehåller, och Använd eller Inte nu. */
function Preview({ preview, control }: { preview: SharePreview } & IncomingShareProps) {
  const { t } = useI18n();
  return (
    <>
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

/**
 * En delad länk när appen öppnas, som i Libell (#249): vad den innehåller innan något
 * sparas, i stället för introt.
 */
export function IncomingShare({ control }: IncomingShareProps) {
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
          {t('share.incoming.title')}
        </h2>
        {state === 'invalid' ? (
          <Invalid control={control} />
        ) : (
          <Preview preview={state} control={control} />
        )}
      </div>
    </div>
  );
}
