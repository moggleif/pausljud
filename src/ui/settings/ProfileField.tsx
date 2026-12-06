import { useState } from 'preact/hooks';
import { SPORTS, type Sport } from '../../model/templates';
import { useI18n } from '../i18nContext';
import { ProfileSelect, type ProfilesControl } from './ProfileSelect';

function RemoveProfile({ control }: { control: ProfilesControl }) {
  const { t } = useI18n();
  const [asking, setAsking] = useState(false);
  const onlyOne = control.profiles.value.length < 2;
  if (!asking)
    return (
      <button type="button" class="secondary" disabled={onlyOne} onClick={() => setAsking(true)}>
        {t('profile.remove')}
      </button>
    );
  const question = t('profile.remove.question', {
    name: control.active.value.name || t('profile.unnamed'),
  });
  return (
    <span class="editor-actions" role="group" aria-label={question}>
      <span>{question}</span>
      <button
        type="button"
        class="danger"
        onClick={() => {
          setAsking(false);
          control.remove();
        }}
      >
        {t('profile.remove.confirm')}
      </button>
      <button type="button" class="secondary" onClick={() => setAsking(false)}>
        {t('editor.cancel')}
      </button>
    </span>
  );
}

/** Ny profil, med standardknapparna eller en sports mall (#33). */
function NewProfile({ control }: { control: ProfilesControl }) {
  const { t } = useI18n();
  const [sport, setSport] = useState<Sport | null>(null);
  return (
    <>
      <div class="field">
        <label for="profile-template">{t('profile.template')}</label>
        <select
          id="profile-template"
          value={sport ?? ''}
          onChange={(e) => setSport(SPORTS.find((s) => s === e.currentTarget.value) ?? null)}
        >
          <option value="">{t('profile.template.default')}</option>
          {SPORTS.map((s) => (
            <option key={s} value={s}>
              {t(`template.${s}`)}
            </option>
          ))}
        </select>
      </div>
      <button
        type="button"
        class="secondary"
        onClick={() => control.add(sport ? t(`template.${sport}`) : t('profile.new'), sport)}
      >
        {t('profile.add')}
      </button>
    </>
  );
}

/** Välj, skapa, byt namn på, kopiera och ta bort profiler. */
export function ProfileField({
  control,
  withSelect = true,
}: {
  control: ProfilesControl;
  /** Utan profilvalet, när det redan står i matchkortet (#175). */
  withSelect?: boolean;
}) {
  const { t } = useI18n();
  const active = control.active.value;
  return (
    <>
      {withSelect && <ProfileSelect control={control} id="profile" />}
      <div class="field">
        <label for="profile-name">{t('profile.name')}</label>
        <input
          id="profile-name"
          value={active.name}
          maxLength={60}
          onInput={(e) => control.rename(e.currentTarget.value)}
        />
      </div>
      <div class="row">
        <NewProfile control={control} />
        <button
          type="button"
          class="secondary"
          onClick={() =>
            control.copy(t('profile.copyName', { name: active.name || t('profile.unnamed') }))
          }
        >
          {t('profile.copy')}
        </button>
        <RemoveProfile control={control} />
      </div>
    </>
  );
}
