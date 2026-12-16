import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import type { SettingsControl } from '../../app/settings';
import type { Lang } from '../../i18n';
import { useI18n } from '../i18nContext';
import { ProfileField } from './ProfileField';
import type { ProfilesControl } from './ProfileSelect';

const MS_PER_S = 1_000;

const secondsText = (ms: number, decimal: string) => String(ms / MS_PER_S).replace('.', decimal);

export function LanguageField() {
  const i18n = useI18n();
  const { t } = i18n;
  return (
    <div class="field">
      <label for="language">{t('settings.language')}</label>
      <select
        id="language"
        value={i18n.lang.value}
        onChange={(e) => i18n.setLang(e.currentTarget.value as Lang)}
      >
        <option value="sv" lang="sv">
          Svenska
        </option>
        <option value="en" lang="en">
          English
        </option>
      </select>
    </div>
  );
}

export function FadeField({ control }: { control: SettingsControl }) {
  const { t } = useI18n();
  const [invalid, setInvalid] = useState(false);
  return (
    <div class="field">
      <label for="fade">{t('settings.fade')}</label>
      <input
        id="fade"
        inputMode="decimal"
        value={secondsText(control.settings.value.fadeMs, t('settings.decimal'))}
        onChange={(e) => setInvalid(!control.setFadeSeconds(e.currentTarget.value))}
      />
      {invalid ? (
        <p class="hint warn" role="alert">
          {t('settings.fade.invalid')}
        </p>
      ) : (
        <p class="hint">{t('settings.fade.hint')}</p>
      )}
    </div>
  );
}

export function VolumeField({ control }: { control: SettingsControl }) {
  const { t } = useI18n();
  const { volume } = control.settings.value;
  return (
    <div class="field">
      <label for="volume">
        {t('settings.volume')}: {volume}
      </label>
      <input
        id="volume"
        type="range"
        min={0}
        max={100}
        value={volume}
        onInput={(e) => control.setVolume(Number(e.currentTarget.value))}
      />
    </div>
  );
}

function SoundCard({ control }: { control: SettingsControl }) {
  const { t } = useI18n();
  return (
    <section class="card" data-card="sound">
      <h2>{t('settings.sound')}</h2>
      <VolumeField control={control} />
      <FadeField control={control} />
    </section>
  );
}

/** Om matchläget startar i helskärm (#218). */
function FullscreenField({ control }: { control: SettingsControl }) {
  const { t } = useI18n();
  return (
    <div class="field">
      <label class="inline">
        <input
          type="checkbox"
          checked={control.settings.value.fullscreen !== false}
          onChange={(e) => control.setFullscreen(e.currentTarget.checked)}
        />
        {t('settings.fullscreen')}
      </label>
    </div>
  );
}

export function TeamField({ control, side }: { control: SettingsControl; side: 'home' | 'away' }) {
  const { t } = useI18n();
  const profile = control.profile.value;
  const id = `team-${side}`;
  return (
    <div class="field">
      <label for={id}>{t(side === 'home' ? 'settings.homeTeam' : 'settings.awayTeam')}</label>
      <input
        id={id}
        value={side === 'home' ? profile.homeTeam : profile.awayTeam}
        maxLength={60}
        onInput={(e) => control.setTeam(side, e.currentTarget.value)}
      />
    </div>
  );
}

/**
 * Det som ställs in före matchen (#81), ett kort per sak (#269): Spotify-delarna som barn först
 * (#175), sedan matchen, ljudet, profilen och Allmänt (#319).
 */
export function SettingsView({
  control,
  profiles,
  children,
  share,
}: {
  control: SettingsControl;
  /** Profilerna (#32). */
  profiles?: ProfilesControl;
  children?: ComponentChildren;
  /** Dela profilen, sist i Profil-kortet (#303). */
  share?: ComponentChildren;
}) {
  const { t } = useI18n();
  return (
    <>
      {children}
      <section class="card" data-card="match">
        <h2>{t('settings.match')}</h2>
        <TeamField control={control} side="home" />
        <TeamField control={control} side="away" />
        <FullscreenField control={control} />
      </section>
      <SoundCard control={control} />
      {profiles && (
        <section class="card" data-card="profile">
          <h2>{t('profile.title')}</h2>
          <ProfileField control={profiles} />
          {share}
        </section>
      )}
      <section class="card" data-card="general">
        <h2>{t('settings.general')}</h2>
        <LanguageField />
      </section>
    </>
  );
}
