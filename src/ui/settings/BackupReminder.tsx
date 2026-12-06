import { useI18n } from '../i18nContext';

/** En diskret rad överst i inställningarna när det är dags för en säkerhetskopia (#37). */
export function BackupReminder({ due }: { due: boolean }) {
  const { t } = useI18n();
  if (!due) return null;
  return <p class="notice">{t('data.reminder')}</p>;
}
