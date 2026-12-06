import { useI18n } from '../i18nContext';

/**
 * En diskret rad överst i inställningarna när det är dags för en säkerhetskopia (#37),
 * med en knapp som sparar den direkt (#195).
 */
export function BackupReminder({ due, onBackup }: { due: boolean; onBackup?: () => void }) {
  const { t } = useI18n();
  if (!due) return null;
  return (
    <div class="notice reminder">
      <p>{t('data.reminder')}</p>
      {onBackup && (
        <button type="button" class="secondary" onClick={onBackup}>
          {t('data.reminder.save')}
        </button>
      )}
    </div>
  );
}
