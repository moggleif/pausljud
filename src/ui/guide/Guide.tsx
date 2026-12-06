import type { Signal } from '@preact/signals';
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { GuideControl, GuideStep } from '../../app/guide';
import type { SettingsControl } from '../../app/settings';
import { SPORTS, type Sport } from '../../model/templates';
import { useI18n } from '../i18nContext';
import type { LoadedSpotify } from '../panelTypes';
import { PlaybackCard } from '../PlaybackCard';
import { SpotifyCard, type SpotifyCardSession } from '../SpotifyCard';
import { FadeField, LanguageField, TeamField, VolumeField } from '../settings/SettingsView';

export interface GuideProps {
  guide: GuideControl;
  settings: SettingsControl;
  /** Sporten byter knapparna (#241). */
  profiles: { useSport(sport: Sport, name: string): void };
  spotify: Signal<LoadedSpotify | null>;
  pendingSession: SpotifyCardSession;
  clientId: () => string;
  redirectUri: string;
  copyText: (text: string) => Promise<void>;
  /** Startar matchläget och visar matchvyn. */
  onStartMatch: () => void;
}

/** Spotify eller egna ljudfiler, som bestämmer guidens tredje steg. */
function SourceStep({ guide }: { guide: GuideControl }) {
  const { t } = useI18n();
  return (
    <fieldset class="guide-choice">
      <legend class="visually-hidden">{t('guide.step.source')}</legend>
      {(['spotify', 'local'] as const).map((source) => (
        <label key={source} class="inline">
          <input
            type="radio"
            name="guide-source"
            checked={guide.source.value === source}
            onChange={() => guide.setSource(source)}
          />
          {t(`guide.source.${source}`)}
        </label>
      ))}
    </fieldset>
  );
}

/** Samma Spotify-kort som i Inställningar, och var musiken spelar när man loggat in. */
function SpotifyStep(props: GuideProps) {
  const loaded = props.spotify.value;
  return (
    <>
      <SpotifyCard
        session={loaded?.session ?? props.pendingSession}
        clientId={props.clientId()}
        redirectUri={props.redirectUri}
        copyText={props.copyText}
      />
      {loaded?.session.loggedIn.value && <PlaybackCard session={loaded.session} web={loaded.web} />}
    </>
  );
}

function SportField({
  sport,
  onChange,
}: {
  sport: Sport | null;
  onChange: (s: Sport | null) => void;
}) {
  const { t } = useI18n();
  return (
    <div class="field">
      <label for="guide-sport">{t('guide.sport')}</label>
      <select
        id="guide-sport"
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

function ReadingStep() {
  const { t } = useI18n();
  return (
    <ul class="guide-list">
      <li>{t('guide.reading.buttons')}</li>
      <li>{t('guide.reading.stop')}</li>
      <li>{t('guide.reading.pencil')}</li>
      <li>{t('guide.reading.menu')}</li>
    </ul>
  );
}

interface StepProps {
  step: GuideStep;
  props: GuideProps;
  sport: Sport | null;
  setSport: (sport: Sport | null) => void;
}

/** Stegets innehåll, med samma fält som Inställningar. */
function StepContent({ step, props, sport, setSport }: StepProps) {
  const { t } = useI18n();
  const { settings } = props;
  const content: Record<GuideStep, () => ComponentChildren> = {
    language: () => <LanguageField />,
    source: () => <SourceStep guide={props.guide} />,
    spotify: () => <SpotifyStep {...props} />,
    local: () => <p>{t('guide.local.text')}</p>,
    sport: () => <SportField sport={sport} onChange={setSport} />,
    teams: () => (
      <>
        <TeamField control={settings} side="home" />
        <TeamField control={settings} side="away" />
      </>
    ),
    sound: () => (
      <>
        <VolumeField control={settings} />
        <FadeField control={settings} />
      </>
    ),
    reading: () => <ReadingStep />,
    start: () => <p>{t('guide.start.text')}</p>,
  };
  return <>{content[step]()}</>;
}

/** En rad om vad som händer om steget lämnas ogjort, där det finns något att lämna. */
const NOTES: Partial<Record<GuideStep, 'guide.spotify.note' | 'guide.sport.note'>> = {
  spotify: 'guide.spotify.note',
  sport: 'guide.sport.note',
};

interface ControlsProps {
  guide: GuideControl;
  onSave?: () => void;
  onStartMatch: () => void;
}

/** Tillbaka, Hoppa över där Nästa sparar, och Nästa, eller Starta matchläge sist. */
function Controls({ guide, onSave, onStartMatch }: ControlsProps) {
  const { t } = useI18n();
  const last = guide.index.value === guide.total.value - 1;
  return (
    <div class="guide-controls">
      {guide.index.value > 0 && (
        <button type="button" class="secondary" onClick={guide.back}>
          {t('guide.back')}
        </button>
      )}
      {onSave && (
        <button type="button" class="secondary" onClick={guide.next}>
          {t('guide.skip')}
        </button>
      )}
      {last ? (
        <button
          type="button"
          class="primary"
          onClick={() => {
            guide.finish();
            onStartMatch();
          }}
        >
          {t('matchMode.start')}
        </button>
      ) : (
        <button
          type="button"
          class="primary"
          onClick={() => {
            onSave?.();
            guide.next();
          }}
        >
          {t('guide.next')}
        </button>
      )}
    </div>
  );
}

/**
 * Guiden steg för steg, som i Libell (#241): räknaren och ✕ överst, stegets innehåll i
 * mitten, och Tillbaka och Nästa nederst. Bara innehållet rullar.
 */
export function Guide(props: GuideProps) {
  const { t } = useI18n();
  const { guide } = props;
  const [sport, setSport] = useState<Sport | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const step = guide.step.value;
  useEffect(() => heading.current?.focus(), [step]);
  const note = NOTES[step];
  const onSave =
    step === 'sport' && sport
      ? () => props.profiles.useSport(sport, t(`template.${sport}`))
      : undefined;
  return (
    <div class="guide" role="dialog" aria-modal="true" aria-label={t('guide.title')}>
      <div class="guide-head">
        <span class="guide-count">
          {guide.index.value + 1} / {guide.total.value}
        </span>
        <button
          type="button"
          class="secondary close-view"
          aria-label={t('guide.close')}
          onClick={guide.close}
        >
          <span aria-hidden="true">✕</span>
        </button>
      </div>
      <h2 ref={heading} tabIndex={-1}>
        {t(`guide.step.${step}`)}
      </h2>
      <div class="guide-content">
        <StepContent step={step} props={props} sport={sport} setSport={setSport} />
      </div>
      {note && <p class="hint guide-note">{t(note)}</p>}
      <Controls guide={guide} onSave={onSave} onStartMatch={props.onStartMatch} />
    </div>
  );
}
