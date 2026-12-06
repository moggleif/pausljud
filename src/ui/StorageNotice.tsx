import type { StorageStatus } from '../storage/appStore';
import type { Persistence } from '../storage/persist';
import { useI18n } from './i18nContext';

/** Om webbläsaren lovat att behålla data (#7), i Data-kortet (#177). */
export function PersistenceHint({ persistence }: { persistence: Persistence | null }) {
  const { t } = useI18n();
  if (persistence === 'granted') return <p class="hint">{t('storage.persisted')}</p>;
  if (persistence === 'denied') return <p class="hint">{t('storage.notPersisted')}</p>;
  return null;
}

/** Säger till om lagringen inte fungerar, och om webbläsaren lovat att behålla data (#7). */
export function StorageNotice({
  status,
  persistence,
}: {
  status: StorageStatus;
  persistence: Persistence | null;
}) {
  const { t } = useI18n();
  if (status === 'unavailable')
    return (
      <p class="notice warn" role="alert">
        {t('storage.unavailable')}
      </p>
    );
  return <PersistenceHint persistence={persistence} />;
}
