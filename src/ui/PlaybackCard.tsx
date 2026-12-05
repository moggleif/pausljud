import { DeviceSelect } from './DeviceSelect';
import { ErrorMessages } from './ErrorMessages';
import { useI18n } from './i18nContext';
import type { PanelSession, PanelWeb } from './panelTypes';
import { WebPlayerWarning } from './WebPlayerWarning';

/** Var musiken spelas: webbläsaren eller en Spotify Connect-enhet (#83). */
export function PlaybackCard({ session, web }: { session: PanelSession; web: PanelWeb }) {
  const { t } = useI18n();
  return (
    <section class="card">
      <h2>{t('playback.title')}</h2>
      <DeviceSelect session={session} web={web} />
      <WebPlayerWarning session={session} web={web} />
      <ErrorMessages codes={[session.devicesError.value]} />
    </section>
  );
}
