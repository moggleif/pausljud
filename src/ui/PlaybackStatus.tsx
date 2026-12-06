import { useEffect, useState } from 'preact/hooks';
import type { I18n } from '../i18n';
import type { ClipState } from '../spotify/clipTest';
import { useI18n } from './i18nContext';

const COUNTDOWN_REFRESH_MS = 200;
const MS_PER_SECOND = 1000;

/** Rendera om medan ett klipp spelar, så att nedräkningen syns. */
function useTicker(active: boolean) {
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setTick((n) => n + 1), COUNTDOWN_REFRESH_MS);
    return () => clearInterval(id);
  }, [active]);
}

function statusText(state: ClipState, t: I18n['t']): string {
  if (state.phase === 'starting') return t('panel.status.starting');
  if (state.phase !== 'playing') return t('panel.status.idle');
  if (state.endsAt === null) return t('panel.status.playingOpen');
  const left = Math.max(0, Math.ceil((state.endsAt - Date.now()) / MS_PER_SECOND));
  return t('panel.status.playing', { left });
}

/** Visar om ett klipp startar eller spelar, och hur länge det är kvar. */
export function PlaybackStatus({ state }: { state: ClipState }) {
  const { t } = useI18n();
  useTicker(state.phase === 'playing' && state.endsAt !== null);
  return (
    <div class="playback-status" role="status">
      <p>{statusText(state, t)}</p>
      {state.latencyMs !== null && (
        <p class="hint">{t('panel.latency', { ms: state.latencyMs })}</p>
      )}
    </div>
  );
}
