import type { Track } from '../spotify/tracks';
import { useI18n } from './i18nContext';
import { TrackCard } from './TrackCard';
import type { ClipFormState } from './useClipForm';

const valueOf = (setter: (value: string) => void) => (e: Event) => {
  setter((e.currentTarget as HTMLInputElement).value);
};

/** Formuläret för låtlänk, starttid och längd. */
export function ClipForm({ form, track }: { form: ClipFormState; track: Track | null }) {
  const { t } = useI18n();
  return (
    <form class="clip-form" onSubmit={form.play}>
      <div class="field">
        <label for="clip-link">{t('panel.link')}</label>
        <input
          id="clip-link"
          value={form.link}
          onInput={valueOf(form.setLink)}
          placeholder="https://open.spotify.com/track/…"
          autocomplete="off"
        />
      </div>
      {track && <TrackCard track={track} />}
      <div class="row">
        <div class="field">
          <label for="clip-start">{t('panel.start')}</label>
          <input
            id="clip-start"
            value={form.start}
            onInput={valueOf(form.setStart)}
            inputMode="decimal"
          />
        </div>
        <div class="field">
          <label for="clip-length">{t('panel.length')}</label>
          <input
            id="clip-length"
            value={form.length}
            onInput={valueOf(form.setLength)}
            inputMode="decimal"
          />
        </div>
      </div>
      {form.error && (
        <p class="message warn" role="alert">
          {t(form.error)}
        </p>
      )}
      <button type="submit" class="primary play">
        {t('panel.play')}
      </button>
    </form>
  );
}
