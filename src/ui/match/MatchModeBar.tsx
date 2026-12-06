import { useI18n } from '../i18nContext';

interface Props {
  active: boolean;
  /** Spotify är inloggat och vald enhet kan spela. */
  ready: boolean;
  /** Startar matchläget, i helskärm om det är valt i Inställningar (#218). */
  onStart: () => void;
  /** Öppnar Inställningar vid Spotify-kortet (#179). */
  onOpenSettings?: () => void;
}

/**
 * "Starta matchläge", och en varning om Spotify inte är redo (#21). Helskärm väljs i
 * Inställningar (#218).
 * När matchläget är igång krymper raden till en markering (#183).
 */
export function MatchModeBar({ active, ready, onStart, onOpenSettings }: Props) {
  const { t } = useI18n();
  return (
    <div class="match-mode">
      {active ? (
        <span class="hint ok">{t('matchMode.active')}</span>
      ) : (
        <button type="button" class="primary" onClick={() => onStart()}>
          {t('matchMode.start')}
        </button>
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
