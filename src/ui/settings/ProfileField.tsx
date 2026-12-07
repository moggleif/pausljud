import { useState } from 'preact/hooks';
import { useI18n } from '../i18nContext';
import { ProfileSelect, type ProfilesControl } from './ProfileSelect';
import { sportNames } from './sportNames';
import { SportField } from './SportField';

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
      <SportField
        id="profile-sport"
        sport={active.sport ?? null}
        onChange={(sport) => control.useSport(sport, sportNames(t))}
      />
      <div class="row">
        <button type="button" class="secondary" onClick={() => control.add(t('profile.new'))}>
          {t('profile.add')}
        </button>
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
