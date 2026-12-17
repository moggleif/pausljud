import type { ReadonlySignal } from '@preact/signals';
import type { UpdateMessage } from '../app/appUpdate';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { InstallControl } from '../app/install';
import type { ShareOutcome } from '../app/shareApp';
import type { ShareLinkResult } from '../io/shareLink';
import { useI18n } from './i18nContext';

export type View = 'match' | 'settings' | 'about';

/** Vyerna i menyn. Matchen är startsidan och nås med ✕ (#218). */
// Knappar ändras med pennan i matchvyn sedan #350.
const MENU_VIEWS = ['settings', 'about'] as const;

interface TopBarProps {
  view: View;
  onNavigate: (view: View) => void;
  /** Byggets version under namnet, eller tom (#226). */
  version: string;
  /** Ett tryck på namnet letar efter en ny version (#228). */
  update?: { check: () => void; message: ReadonlySignal<UpdateMessage | null> };
  /** Visa introduktionen i menyn. Grön tills guiden gåtts igenom till slut (#243). */
  intro?: { show: () => void; done: boolean };
  /** Installera som app, en liten grön knapp mellan dela och menyn (#290). */
  install?: Pick<InstallControl, 'kind' | 'install'>;
  /** Dela Pausljud, som i Libell (#280), och med profilen en meny med vad man delar (#324). */
  share?: ShareActions;
  /** Pennan som slår på och av ändra-läget i matchvyn (#297). */
  edit?: { active: boolean; toggle: () => void };
}

/** Dela appen, och den valda profilen med en länk eller en fil (#280, #324). */
interface ShareActions {
  share: () => Promise<ShareOutcome>;
  url: string;
  profile?: {
    link: () => Promise<ShareLinkResult>;
    /** Bara när profilen har egna ljudfiler, som inte följer med i en länk. */
    file?: () => Promise<void>;
  };
}

const TOAST_MS = 3_000;

const SHARE_ICON = (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
    <g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
      <circle cx="18" cy="5" r="2.5" />
      <circle cx="6" cy="12" r="2.5" />
      <circle cx="18" cy="19" r="2.5" />
      <path d="M8.2 10.7 15.8 6.3M8.2 13.3l7.6 4.4" />
    </g>
  </svg>
);

/** En kort ruta under knappen, som försvinner efter en stund. */
function useToast() {
  const [toast, setToast] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const show = (text: string | null) => {
    setToast(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), TOAST_MS);
  };
  return { toast, show };
}

/** Menyn med vad man vill dela: appen, profilen, och filen när den behövs (#324). */
function ShareMenu({
  share,
  profile,
  onPick,
}: {
  share: ShareActions;
  profile: NonNullable<ShareActions['profile']>;
  onPick: (action: () => Promise<string | null>) => void;
}) {
  const { t } = useI18n();
  const appText = async () => {
    const outcome = await share.share();
    if (outcome === 'shared') return null;
    return outcome === 'copied' ? t('share.copied') : share.url;
  };
  const linkText = async () => {
    const result = await profile.link();
    return result === 'copied' || result === 'failed' ? t(`profile.share.${result}`) : null;
  };
  const { file } = profile;
  return (
    <ul id={SHARE_MENU_ID} class="menu-list share-menu">
      <li>
        <button type="button" class="menu-item" onClick={() => onPick(appText)}>
          {t('share.app')}
        </button>
      </li>
      <li>
        <button type="button" class="menu-item" onClick={() => onPick(linkText)}>
          {t('share.profile')}
        </button>
      </li>
      {file && (
        <li>
          <button
            type="button"
            class="menu-item"
            onClick={() => onPick(async () => (await file(), null))}
          >
            {t('profile.shareFile')}
          </button>
        </li>
      )}
    </ul>
  );
}

const SHARE_MENU_ID = 'share-menu';

/**
 * Dela-knappen efter namnet (#280). Med en profil öppnar den en meny med vad man delar
 * (#324), annars delar den appen direkt. En kort ruta visar när något kopierats.
 */
function ShareButton({ share }: { share: ShareActions }) {
  const { t } = useI18n();
  const { toast, show } = useToast();
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const pick = (action: () => Promise<string | null>) => {
    setOpen(false);
    void action().then((text) => text !== null && show(text));
  };
  const close = () => {
    setOpen(false);
    toggle.current?.focus();
  };
  const direct = async () => {
    const outcome = await share.share();
    if (outcome !== 'shared') show(outcome === 'copied' ? t('share.copied') : share.url);
  };
  const label = t(share.profile ? 'share.menu' : 'share.app');
  return (
    <div
      class="share"
      onKeyDown={(e) => {
        if (open && e.key === 'Escape') close();
      }}
    >
      <button
        ref={toggle}
        type="button"
        class="secondary share-button"
        aria-label={label}
        title={label}
        aria-expanded={share.profile ? open : undefined}
        aria-controls={share.profile ? SHARE_MENU_ID : undefined}
        onClick={() => (share.profile ? setOpen(!open) : void direct())}
      >
        {SHARE_ICON}
      </button>
      {open && share.profile && <ShareMenu share={share} profile={share.profile} onPick={pick} />}
      <p class="update-message" role="status">
        {toast}
      </p>
    </div>
  );
}

/** Installera, en ikon med en pil ner i en bricka, när det går. På iOS visar knappen hjälpen om Lägg till på hemskärmen (#290). */
function InstallButton({ install }: { install: NonNullable<TopBarProps['install']> }) {
  const { t } = useI18n();
  const [hint, setHint] = useState(false);
  if (install.kind.value === null) return null;
  return (
    <>
      <button
        type="button"
        class="primary install-button"
        aria-label={t('install.button')}
        title={t('install.button')}
        onClick={() => {
          if (install.install() === 'hint') setHint(!hint);
        }}
      >
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <path
            d="M12 4v11m-5-5 5 5 5-5M5 16v3h14v-3"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      </button>
      {hint && (
        <p class="update-message" role="status">
          {t('install.hint')}
        </p>
      )}
    </>
  );
}

/** Namnet och versionen. Med uppdatering är de en knapp som letar efter en ny version (#228). */
function Name({ version, update }: Pick<TopBarProps, 'version' | 'update'>) {
  const { t } = useI18n();
  const versionLine = version && <span class="version">{version}</span>;
  if (!update) {
    return (
      <h1 class="identity">
        <span class="name">{t('app.title')}</span>
        {versionLine}
      </h1>
    );
  }
  // Det synliga namnet och versionen ingår i knappens namn, så att röststyrning hittar den.
  return (
    <h1 class="identity">
      <button type="button" class="identity-button" onClick={update.check}>
        <span class="name">{t('app.title')}</span> {versionLine}
        <span class="visually-hidden"> {t('update.check')}</span>
      </button>
    </h1>
  );
}

/** Namnet, med dela-knappen direkt efter (#280), och meddelandet om uppdateringen under. */
function Identity({ version, update, share }: Pick<TopBarProps, 'version' | 'update' | 'share'>) {
  const { t } = useI18n();
  const message = update?.message.value;
  return (
    <>
      <div class="identity-row">
        <Name version={version} update={update} />
        {share && <ShareButton share={share} />}
      </div>
      {update && (
        <p role="status" class="update-message">
          {message && t(`update.${message}`)}
        </p>
      )}
    </>
  );
}

/** Pennan för ändra-läget, bredvid menyn i matchvyn (#297). */
function EditToggle({ edit }: { edit: NonNullable<TopBarProps['edit']> }) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      class={edit.active ? 'secondary edit-mode on' : 'secondary edit-mode'}
      aria-label={t('match.editMode')}
      title={t('match.editMode')}
      aria-pressed={edit.active}
      onClick={edit.toggle}
    >
      <span aria-hidden="true">✏️</span>
    </button>
  );
}

const MENU_ID = 'main-menu';

/** Visa introduktionen, grön tills guiden gåtts igenom till slut (#243). */
function IntroItem({
  intro,
  onPick,
}: {
  intro: NonNullable<TopBarProps['intro']>;
  onPick: () => void;
}) {
  const { t } = useI18n();
  return (
    <li>
      <button
        type="button"
        class={intro.done ? 'menu-item' : 'menu-item primary'}
        onClick={() => {
          onPick();
          intro.show();
        }}
      >
        {t('nav.intro')}
      </button>
    </li>
  );
}

/** Menyn i matchvyn, som öppnar de andra vyerna (#218). Esc stänger och fokus går tillbaka. */
function Menu({ onNavigate, intro }: Pick<TopBarProps, 'onNavigate' | 'intro'>) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(false);
    toggle.current?.focus();
  };
  return (
    <nav
      class="menu"
      aria-label={t('nav.label')}
      onKeyDown={(e) => {
        if (open && e.key === 'Escape') close();
      }}
    >
      <button
        ref={toggle}
        type="button"
        class="secondary menu-button"
        aria-label={t('nav.menu')}
        aria-expanded={open}
        aria-controls={MENU_ID}
        onClick={() => setOpen(!open)}
      >
        <span aria-hidden="true">☰</span>
      </button>
      {open && (
        <ul id={MENU_ID} class="menu-list">
          {MENU_VIEWS.map((v) => (
            <li key={v}>
              <button type="button" class="menu-item" onClick={() => onNavigate(v)}>
                {t(`nav.${v}`)}
              </button>
            </li>
          ))}
          {intro && <IntroItem intro={intro} onPick={() => setOpen(false)} />}
        </ul>
      )}
    </nav>
  );
}

/** ✕ stänger vyn och går tillbaka till matchen (#218). */
function CloseButton({ onNavigate }: Pick<TopBarProps, 'onNavigate'>) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      class="secondary close-view"
      aria-label={t('nav.close')}
      onClick={() => onNavigate('match')}
    >
      <span aria-hidden="true">✕</span>
    </button>
  );
}

/**
 * Namnet med versionen till vänster. I matchvyn en meny till höger, i de andra vyerna
 * ✕ tillbaka till matchen (#218). Språket väljs i Inställningar (#265).
 */
export function TopBar(props: TopBarProps) {
  const { view, onNavigate, version, update, intro, share, install, edit } = props;
  const { t } = useI18n();
  // Under matchen behövs bara menyn, så att knapparna får plats (#183).
  const compact = view === 'match';
  return (
    <header class={compact ? 'topbar compact' : 'topbar'}>
      <div>
        <Identity version={version} update={update} share={share} />
        {!compact && <p class="tagline">{t('app.tagline')}</p>}
      </div>
      <div class="topbar-actions">
        {compact && edit && <EditToggle edit={edit} />}
        {install && <InstallButton install={install} />}
        {compact ? (
          <Menu onNavigate={onNavigate} intro={intro} />
        ) : (
          <CloseButton onNavigate={onNavigate} />
        )}
      </div>
    </header>
  );
}
