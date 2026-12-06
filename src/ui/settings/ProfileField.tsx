import type { ReadonlySignal } from '@preact/signals';
import { useState } from 'preact/hooks';
import { SPORTS, type Sport } from '../../model/templates';
import { useI18n } from '../i18nContext';

interface ProfileRef {
  id: string;
  name: string;
}

/** Det som profilvalet behöver (#32). */
export interface ProfilesControl {
  profiles: ReadonlySignal<ProfileRef[]>;
  active: ReadonlySignal<ProfileRef>;
  add(name: string, sport: Sport | null): void;
  rename(name: string): void;
  copy(name: string): void;
  remove(): void;
  select(id: string): void;
}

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

/** Snabbt byte av aktiv profil, i inställningarna och i matchvyn. */
export function ProfileSelect({ control, id }: { control: ProfilesControl; id: string }) {
  const { t } = useI18n();
  return (
    <div class="field">
      <label for={id}>{t('profile.select')}</label>
      <select
        id={id}
        value={control.active.value.id}
        onChange={(e) => control.select(e.currentTarget.value)}
      >
        {control.profiles.value.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name || t('profile.unnamed')}
          </option>
        ))}
      </select>
    </div>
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
export function ProfileField({ control }: { control: ProfilesControl }) {
  const { t } = useI18n();
  const active = control.active.value;
  return (
    <>
      <ProfileSelect control={control} id="profile" />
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
