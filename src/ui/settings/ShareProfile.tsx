import { useState } from 'preact/hooks';
import type { ShareLinkResult } from '../../io/shareLink';
import type { DataControl } from '../data/DataCard';
import { useI18n } from '../i18nContext';

interface ShareProfileProps {
  control: Pick<DataControl, 'share' | 'shareLink'>;
  /** Egna ljudfiler följer inte med i en länk, så då finns också filen (#303). */
  hasLocalFiles: boolean;
}

/** Dela till en annan telefon med en länk (#249), och visa när den kopierats. */
function ShareLink({ shareLink }: { shareLink: () => Promise<ShareLinkResult> }) {
  const { t } = useI18n();
  const [result, setResult] = useState<ShareLinkResult | null>(null);
  return (
    <>
      <p class="hint">{t('profile.share.hint')}</p>
      <button
        type="button"
        class="secondary"
        onClick={() => {
          setResult(null);
          void shareLink().then(setResult);
        }}
      >
        {t('profile.share')}
      </button>
      <p role="status" class="hint">
        {(result === 'copied' || result === 'failed') && t(`profile.share.${result}`)}
      </p>
    </>
  );
}

/** Dela som fil, med de egna ljudfilerna (#25, #31). */
function ShareFile({ share }: Pick<DataControl, 'share'>) {
  const { t } = useI18n();
  return (
    <>
      <p class="hint">{t('profile.shareFile.hint')}</p>
      <button type="button" class="secondary" onClick={() => void share(true)}>
        {t('profile.shareFile')}
      </button>
    </>
  );
}

/** Dela profilen i Profil-kortet, som i Libell där delningen sitter på fordonet (#303). */
export function ShareProfile({ control, hasLocalFiles }: ShareProfileProps) {
  return (
    <div class="field">
      {control.shareLink && <ShareLink shareLink={control.shareLink} />}
      {(hasLocalFiles || !control.shareLink) && <ShareFile share={control.share} />}
    </div>
  );
}
