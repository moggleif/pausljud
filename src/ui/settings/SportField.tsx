import { SPORTS, type Sport } from '../../model/templates';
import { useI18n } from '../i18nContext';

/** Sporten, eller Standard, med samma fält i guiden och i Inställningar (#241, #267). */
export function SportField({
  id,
  sport,
  onChange,
}: {
  id: string;
  sport: Sport | null;
  onChange: (sport: Sport | null) => void;
}) {
  const { t } = useI18n();
  return (
    <div class="field">
      <label for={id}>{t('guide.sport')}</label>
      <select
        id={id}
        value={sport ?? ''}
        onChange={(e) => onChange(SPORTS.find((s) => s === e.currentTarget.value) ?? null)}
      >
        <option value="">{t('profile.template.default')}</option>
        {SPORTS.map((s) => (
          <option key={s} value={s}>
            {t(`template.${s}`)}
          </option>
        ))}
      </select>
    </div>
  );
}
