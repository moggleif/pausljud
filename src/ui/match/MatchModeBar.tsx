import { useState } from 'preact/hooks';
import { useI18n } from '../i18nContext';

interface Props {
  active: boolean;
  /** Spotify är inloggat och vald enhet kan spela. */
  ready: boolean;
  onStart: (options: { fullscreen: boolean }) => void;
  /** Öppnar Inställningar vid Spotify-kortet (#179). */
  onOpenSettings?: () => void;
}

/** Startknappen och valet av helskärm, före matchläget. */
function StartControls({ onStart }: Pick<Props, 'onStart'>) {
  const { t } = useI18n();
  const [fullscreen, setFullscreen] = useState(false);
  return (
    <>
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
    </>
  );
}

/**
 * "Starta matchläge" med valfri helskärm, och en varning om Spotify inte är redo (#21).
 * När matchläget är igång krymper raden till en markering (#183).
 */
export function MatchModeBar({ active, ready, onStart, onOpenSettings }: Props) {
  const { t } = useI18n();
  return (
    <div class="match-mode">
      {active ? (
        <span class="hint ok">{t('matchMode.active')}</span>
      ) : (
        <StartControls onStart={onStart} />
      )}
      {!ready && (
        <div class="match-warning">
          <p class="message warn" role="alert">
            {t('matchMode.notReady')}
          </p>
          {onOpenSettings && (
            <button type="button" class="secondary" onClick={onOpenSettings}>
              {t('matchMode.openSettings')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
