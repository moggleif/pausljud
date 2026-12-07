import type { ReadonlySignal } from '@preact/signals';
import type { SportNames } from '../../app/profiles';
import type { Sport } from '../../model/templates';
import { useI18n } from '../i18nContext';

interface ProfileRef {
  id: string;
  name: string;
}

/** Det som profilvalet behöver (#32). */
export interface ProfilesControl {
  profiles: ReadonlySignal<ProfileRef[]>;
  active: ReadonlySignal<ProfileRef & { sport?: Sport }>;
  add(name: string): void;
  /** Sporten i profilkortet, som i guiden (#267). */
  useSport(sport: Sport | null, names: SportNames): void;
  rename(name: string): void;
  copy(name: string): void;
  remove(): void;
  select(id: string): void;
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
