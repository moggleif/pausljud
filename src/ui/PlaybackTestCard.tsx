import { ClipForm } from './ClipForm';
import { DeviceSelect } from './DeviceSelect';
import { ErrorMessages } from './ErrorMessages';
import { useI18n } from './i18nContext';
import type { LoadTrack, PanelClip, PanelSession, PanelWeb } from './panelTypes';
import { PlaybackStatus } from './PlaybackStatus';
import { useClipForm } from './useClipForm';
import { useTrack } from './useTrack';
import { WebPlayerWarning } from './WebPlayerWarning';

interface Props {
  session: PanelSession;
  web: PanelWeb;
  clip: PanelClip;
  loadTrack: LoadTrack;
}

/** Testpanelen: välj enhet, klistra in en låt och spela ett klipp. */
export function PlaybackTestCard({ session, web, clip, loadTrack }: Props) {
  const { t } = useI18n();
  const form = useClipForm({ session, web, clip });
  const { track, error: trackError } = useTrack(form.link, loadTrack);
  const state = clip.state.value;
  return (
    <section class="card">
      <h2>{t('panel.title')}</h2>
      <p>{t('panel.intro')}</p>
      <DeviceSelect session={session} web={web} />
      <WebPlayerWarning session={session} web={web} />
      <ClipForm form={form} track={track} />
      <ErrorMessages codes={[state.error, trackError, session.devicesError.value]} />
      <PlaybackStatus state={state} />
    </section>
  );
}
