import { errorMessageKey } from './errorText';
import { useI18n } from './i18nContext';
import type { PanelSession, PanelWeb } from './panelTypes';

/** Varnar när webbläsaren är vald som enhet men webbspelaren inte fungerar. */
export function WebPlayerWarning({ session, web }: { session: PanelSession; web: PanelWeb }) {
  const { t } = useI18n();
  const unusable = session.target.value.kind === 'web' && web.status.value === 'error';
  if (!unusable) return null;
  const error = web.error.value;
  return (
    <p class="message warn" role="alert">
      {t('panel.webNotUsable')}
      {error ? ` ${t(errorMessageKey(error))}` : ''}
    </p>
  );
}
