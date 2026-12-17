import type { MessageKey } from '../i18n';
import { describeTarget } from '../spotify/devices';
import type { PlaybackTarget } from '../spotify/playback';
import type { WebPlayerStatus } from '../spotify/webPlayer';
import { useI18n } from './i18nContext';
import type { PanelSession, PanelWeb } from './panelTypes';

const WEB_OPTION = 'web';

const WEB_SUFFIX: Partial<Record<WebPlayerStatus, MessageKey>> = {
  idle: 'panel.device.webStarting',
  connecting: 'panel.device.webStarting',
  error: 'panel.device.webUnavailable',
};

const targetFor = (value: string): PlaybackTarget =>
  value === WEB_OPTION ? { kind: 'web' } : { kind: 'connect', deviceId: value };

interface Props {
  session: PanelSession;
  web: PanelWeb;
}

function DeviceOptions({ session, web }: Props) {
  const { t } = useI18n();
  const target = session.target.value;
  const devices = session.devices.value;
  const { missing } = describeTarget(target, devices);
  const suffix = WEB_SUFFIX[web.status.value];
  return (
    <>
      <option value={WEB_OPTION}>
        {t('panel.device.web')}
        {suffix ? ` (${t(suffix)})` : ''}
      </option>
      {devices.map((d) => (
        <option key={d.id} value={d.id} disabled={d.restricted}>
          {d.name} ({d.type}){d.restricted ? ` – ${t('panel.device.restricted')}` : ''}
        </option>
      ))}
      {target.kind === 'connect' && missing && (
        <option value={target.deviceId}>
          {target.deviceId.slice(0, 8)}… ({t('panel.device.missing')})
        </option>
      )}
    </>
  );
}

/** Val av enhet: webbläsaren eller en Spotify Connect-enhet. */
/** Bara i Spotify-kortet sedan #352. */
export function DeviceSelect({ session, web }: Props) {
  const { t } = useI18n();
  const target = session.target.value;
  return (
    <div class="field device-select">
      <label for="device">{t('panel.device')}</label>
      <div class="row">
        <select
          id="device"
          value={target.kind === 'web' ? WEB_OPTION : target.deviceId}
          onChange={(e) => {
            session.selectTarget(targetFor(e.currentTarget.value));
          }}
        >
          <DeviceOptions session={session} web={web} />
        </select>
        <button
          type="button"
          class="secondary"
          onClick={() => {
            void session.refreshDevices();
          }}
        >
          {t('panel.device.refresh')}
        </button>
      </div>
      <p class="hint">{t('panel.device.hint')}</p>
    </div>
  );
}
