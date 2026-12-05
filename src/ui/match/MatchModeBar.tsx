import { useState } from 'preact/hooks';
import { useI18n } from '../i18nContext';

interface Props {
  active: boolean;
  /** Spotify är inloggat och vald enhet kan spela. */
  ready: boolean;
  onStart: (options: { fullscreen: boolean }) => void;
}

/** "Starta matchläge" med valfri helskärm, och en varning om Spotify inte är redo (#21). */
export function MatchModeBar({ active, ready, onStart }: Props) {
  const { t } = useI18n();
  const [fullscreen, setFullscreen] = useState(false);
  return (
    <div class="match-mode">
      <button type="button" class="primary" onClick={() => onStart({ fullscreen })}>
        {t('matchMode.start')}
      </button>
      <label class="inline">
        <input
          type="checkbox"
          checked={fullscreen}
          onChange={(e) => setFullscreen(e.currentTarget.checked)}
        />
        {t('matchMode.fullscreen')}
      </label>
      {active && <span class="hint ok">{t('matchMode.active')}</span>}
      {!ready && (
        <p class="message warn" role="alert">
          {t('matchMode.notReady')}
        </p>
      )}
    </div>
  );
}
