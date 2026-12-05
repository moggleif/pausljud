import type { Signal } from '@preact/signals';
import { useEffect, useState } from 'preact/hooks';
import type { MessageKey } from '../i18n';
import type { ClipRequest, ClipState } from '../spotify/clipTest';
import { describeTarget, type Device } from '../spotify/devices';
import { errorCodeOf, type SpotifyErrorCode } from '../spotify/errors';
import type { PlaybackTarget } from '../spotify/playback';
import { parseTrackId, type Track } from '../spotify/tracks';
import type { WebPlayerStatus } from '../spotify/webPlayer';
import { parseClipForm } from './clipForm';
import { errorMessageKey } from './errorText';
import { useI18n } from './i18nContext';
import { TrackCard } from './TrackCard';

const WEB_OPTION = 'web';
const COUNTDOWN_REFRESH_MS = 200;

export interface PanelSession {
  target: Signal<PlaybackTarget>;
  devices: Signal<Device[]>;
  devicesError: Signal<SpotifyErrorCode | null>;
  refreshDevices(): Promise<void>;
  selectTarget(target: PlaybackTarget): void;
}

export interface PanelWeb {
  status: Signal<WebPlayerStatus>;
  error: Signal<SpotifyErrorCode | null>;
  activate(): Promise<void>;
}

export interface PanelClip {
  state: Signal<ClipState>;
  run(request: ClipRequest): Promise<void>;
}

interface Props {
  session: PanelSession;
  web: PanelWeb;
  clip: PanelClip;
  loadTrack: (id: string) => Promise<Track>;
}

const WEB_SUFFIX: Partial<Record<WebPlayerStatus, MessageKey>> = {
  idle: 'panel.device.webStarting',
  connecting: 'panel.device.webStarting',
  error: 'panel.device.webUnavailable',
};

/** Laddar låten för en giltig länk, så att den kan visas innan man spelar. */
function useTrack(link: string, loadTrack: Props['loadTrack']) {
  const [track, setTrack] = useState<Track | null>(null);
  const [error, setError] = useState<SpotifyErrorCode | null>(null);
  const id = parseTrackId(link);

  useEffect(() => {
    setError(null);
    if (!id) {
      setTrack(null);
      return;
    }
    let current = true;
    loadTrack(id).then(
      (loaded) => {
        if (current) setTrack(loaded);
      },
      (e: unknown) => {
        if (current) setError(errorCodeOf(e));
      },
    );
    return () => {
      current = false;
    };
  }, [id, loadTrack]);

  return { track: track?.id === id ? track : null, error };
}

/** Rendera om medan ett klipp spelar, så att nedräkningen syns. */
function useTicker(active: boolean) {
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setTick((n) => n + 1), COUNTDOWN_REFRESH_MS);
    return () => clearInterval(id);
  }, [active]);
}

function DeviceSelect({ session, web }: Pick<Props, 'session' | 'web'>) {
  const { t } = useI18n();
  const target = session.target.value;
  const devices = session.devices.value;
  const { missing } = describeTarget(target, devices);
  const suffix = WEB_SUFFIX[web.status.value];

  const select = (value: string) =>
    session.selectTarget(
      value === WEB_OPTION ? { kind: 'web' } : { kind: 'connect', deviceId: value },
    );

  return (
    <div class="field">
      <label for="device">{t('panel.device')}</label>
      <div class="row">
        <select
          id="device"
          value={target.kind === 'web' ? WEB_OPTION : target.deviceId}
          onChange={(e) => select((e.target as HTMLSelectElement).value)}
        >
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

function PlaybackStatus({ state }: { state: ClipState }) {
  const { t } = useI18n();
  useTicker(state.phase === 'playing' && state.endsAt !== null);

  let text = t('panel.status.idle');
  if (state.phase === 'starting') text = t('panel.status.starting');
  if (state.phase === 'playing') {
    text =
      state.endsAt === null
        ? t('panel.status.playingOpen')
        : t('panel.status.playing', {
            left: Math.max(0, Math.ceil((state.endsAt - Date.now()) / 1000)),
          });
  }
  return (
    <div class="playback-status" role="status">
      <p>{text}</p>
      {state.latencyMs !== null && (
        <p class="hint">{t('panel.latency', { ms: state.latencyMs })}</p>
      )}
    </div>
  );
}

// eslint-disable-next-line max-lines-per-function -- Befintlig kod, delas upp i #99.
export function PlaybackTestCard({ session, web, clip, loadTrack }: Props) {
  const { t } = useI18n();
  const [link, setLink] = useState('');
  const [start, setStart] = useState('0:00');
  const [length, setLength] = useState('15');
  const [formError, setFormError] = useState<MessageKey | null>(null);
  const { track, error: trackError } = useTrack(link, loadTrack);

  const state = clip.state.value;
  const webUnusable = session.target.value.kind === 'web' && web.status.value === 'error';
  const errors = [state.error, trackError, session.devicesError.value].filter(
    (e): e is SpotifyErrorCode => e !== null,
  );

  const play = (event: Event) => {
    event.preventDefault();
    const parsed = parseClipForm({ link, start, length });
    if (!parsed.ok) {
      setFormError(parsed.error);
      return;
    }
    setFormError(null);
    // Måste anropas direkt i klicket: webbläsare kräver ett klick innan ljud får spelas.
    void web.activate();
    void clip.run({
      uri: `spotify:track:${parsed.trackId}`,
      startMs: parsed.startMs,
      lengthMs: parsed.lengthMs,
      target: session.target.value,
    });
  };

  const input = (setter: (v: string) => void) => (e: Event) =>
    setter((e.target as HTMLInputElement).value);

  return (
    <section class="card">
      <h2>{t('panel.title')}</h2>
      <p>{t('panel.intro')}</p>
      <DeviceSelect session={session} web={web} />
      {webUnusable && (
        <p class="message warn" role="alert">
          {t('panel.webNotUsable')}
          {web.error.value ? ` ${t(errorMessageKey(web.error.value))}` : ''}
        </p>
      )}
      <form class="clip-form" onSubmit={play}>
        <div class="field">
          <label for="clip-link">{t('panel.link')}</label>
          <input
            id="clip-link"
            value={link}
            onInput={input(setLink)}
            placeholder="https://open.spotify.com/track/…"
            autocomplete="off"
          />
        </div>
        {track && <TrackCard track={track} />}
        <div class="row">
          <div class="field">
            <label for="clip-start">{t('panel.start')}</label>
            <input id="clip-start" value={start} onInput={input(setStart)} inputMode="decimal" />
          </div>
          <div class="field">
            <label for="clip-length">{t('panel.length')}</label>
            <input id="clip-length" value={length} onInput={input(setLength)} inputMode="decimal" />
          </div>
        </div>
        {formError && (
          <p class="message warn" role="alert">
            {t(formError)}
          </p>
        )}
        <button type="submit" class="primary play">
          {t('panel.play')}
        </button>
      </form>
      {errors.map((code) => (
        <p key={code} class="message error" role="alert">
          {t(errorMessageKey(code))}
        </p>
      ))}
      <PlaybackStatus state={state} />
    </section>
  );
}
