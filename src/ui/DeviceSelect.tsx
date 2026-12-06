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

interface SelectProps extends Props {
  /** Fältets id, så att valet kan finnas både i inställningarna och i matchvyn (#189). */
  id?: string;
  /** Utan tipset under, i matchvyn (#189). */
  compact?: boolean;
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
export function DeviceSelect({ session, web, id = 'device', compact = false }: SelectProps) {
  const { t } = useI18n();
  const target = session.target.value;
  return (
    <div class={compact ? 'field device-select compact' : 'field device-select'}>
      <label for={id}>{t('panel.device')}</label>
      <div class="row">
        <select
          id={id}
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
          aria-label={compact ? t('panel.device.refresh') : undefined}
          onClick={() => {
            void session.refreshDevices();
          }}
        >
          {compact ? <span aria-hidden="true">↻</span> : t('panel.device.refresh')}
        </button>
      </div>
      {!compact && <p class="hint">{t('panel.device.hint')}</p>}
    </div>
  );
}
