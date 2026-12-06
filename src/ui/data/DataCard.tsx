import type { ShareLinkResult } from '../../io/shareLink';
import type { ReadonlySignal } from '@preact/signals';
import { useState } from 'preact/hooks';
import type { ModelErrorCode } from '../../model/errors';
import type { Persistence } from '../../storage/persist';
import { useI18n } from '../i18nContext';
import { PersistenceHint } from '../StorageNotice';

/** Det som datakortet kan göra med appens data. */
export interface DataControl {
  /** Sparar en säkerhetskopia, med inloggningen om `includeLogin` (#24). */
  backup(includeLogin: boolean): Promise<void>;
  /** Sparar knappar och låtar utan Spotify-uppgifter (#25). */
  share(includeAudio: boolean): Promise<void>;
  /** Delar en länk med den valda profilen, eller kopierar den (#249). */
  shareLink?: () => Promise<ShareLinkResult>;
  /** Läser en fil utan att spara något, eller ger varför den inte går att läsa (#26). */
  prepareImport(text: string): ImportResult;
  /** Raderar allt som sparats i webbläsaren, även inloggningen (#27). */
  eraseAll(): Promise<void>;
  /** Läser en ZIP med data och ljudfiler utan att spara något (#31). */
  prepareArchive?: (bytes: Uint8Array) => Promise<ImportResult>;
  /** När senaste säkerhetskopian sparades (#37). */
  lastBackup: ReadonlySignal<Date | null>;
  /** Hur många byte de egna ljudfilerna tar, eller null om det inte är känt (#30). */
  audioBytes?: ReadonlySignal<number | null>;
}

const BYTES_PER_MB = 1_000_000;

function AudioUsage({ bytes }: { bytes: number | null | undefined }) {
  const { t, lang } = useI18n();
  if (bytes === null || bytes === undefined) return null;
  const size = new Intl.NumberFormat(lang.value, { maximumFractionDigits: 1 }).format(
    bytes / BYTES_PER_MB,
  );
  return <p class="hint">{t('local.usage', { size: `${size} MB` })}</p>;
}

function LastBackup({ date }: { date: Date | null }) {
  const { t, lang } = useI18n();
  if (!date) return <p class="hint">{t('data.backup.never')}</p>;
  const text = new Intl.DateTimeFormat(lang.value, { dateStyle: 'medium' }).format(date);
  return <p class="hint">{t('data.backup.last', { date: text })}</p>;
}

function EraseField({ control }: { control: DataControl }) {
  const { t } = useI18n();
  const [asking, setAsking] = useState(false);
  if (!asking)
    return (
      <button type="button" class="secondary" onClick={() => setAsking(true)}>
        {t('data.erase')}
      </button>
    );
  return (
    <div class="erase-question">
      <p class="hint warn">{t('data.erase.question')}</p>
      <div class="row">
        <button type="button" class="danger" onClick={() => void control.eraseAll()}>
          {t('data.erase.confirm')}
        </button>
        <button type="button" class="secondary" onClick={() => setAsking(false)}>
          {t('data.erase.cancel')}
        </button>
      </div>
    </div>
  );
}

/** En fil som väntar på bekräftelse, eller felet om den inte går att läsa. */
export type ImportResult =
  | ModelErrorCode
  | {
      kind: 'backup' | 'share';
      summary: { buttons: number; tracks: number; files?: number };
      confirm(): void | Promise<void>;
    };

type ImportState = ImportResult | 'done' | null;

const isZip = (file: File) =>
  file.type === 'application/zip' || file.name.toLowerCase().endsWith('.zip');

function ImportQuestion({
  pending,
  onDone,
}: {
  pending: Exclude<ImportResult, ModelErrorCode>;
  onDone: (state: ImportState) => void;
}) {
  const { t } = useI18n();
  return (
    <div class="import-question">
      <p>
        {pending.summary.files === undefined
          ? t('data.import.summary', pending.summary)
          : t('data.import.summaryFiles', { ...pending.summary, files: pending.summary.files })}
      </p>
      <p class="hint warn">
        {t(pending.kind === 'backup' ? 'data.import.replacesAll' : 'data.import.replacesButtons')}
      </p>
      <div class="row">
        <button
          type="button"
          class="primary"
          onClick={() => {
            void Promise.resolve(pending.confirm()).then(() => onDone('done'));
          }}
        >
          {t('data.import.confirm')}
        </button>
        <button type="button" class="secondary" onClick={() => onDone(null)}>
          {t('data.import.cancel')}
        </button>
      </div>
    </div>
  );
}

function ImportStatus({
  state,
  onDone,
}: {
  state: ImportState;
  onDone: (state: ImportState) => void;
}) {
  const { t } = useI18n();
  if (state === null) return null;
  if (state === 'done') return <p role="status">{t('data.import.done')}</p>;
  if (typeof state === 'string')
    return (
      <p class="hint warn" role="alert">
        {t(`data.import.${state}`)}
      </p>
    );
  return <ImportQuestion pending={state} onDone={onDone} />;
}

function ImportField({ control }: { control: DataControl }) {
  const { t } = useI18n();
  const [state, setState] = useState<ImportState>(null);
  return (
    <div class="field">
      <label for="import-file">{t('data.import')}</label>
      <input
        id="import-file"
        type="file"
        accept="application/json,.json,application/zip,.zip"
        onChange={(e) => {
          const file = e.currentTarget.files?.[0];
          e.currentTarget.value = '';
          if (!file) return;
          const archive = control.prepareArchive;
          if (archive && isZip(file))
            void file
              .arrayBuffer()
              .then(async (buffer) => setState(await archive(new Uint8Array(buffer))));
          else void file.text().then((text) => setState(control.prepareImport(text)));
        }}
      />
      <ImportStatus state={state} onDone={setState} />
    </div>
  );
}

function ShareField({ control }: { control: DataControl }) {
  const { t } = useI18n();
  const [includeAudio, setIncludeAudio] = useState(true);
  const hasAudio = (control.audioBytes?.value ?? 0) > 0;
  return (
    <>
      <p class="hint">{t('data.share.hint')}</p>
      {hasAudio && (
        <div class="field checkbox">
          <input
            id="share-audio"
            type="checkbox"
            checked={includeAudio}
            onChange={(e) => setIncludeAudio(e.currentTarget.checked)}
          />
          <label for="share-audio">{t('data.share.includeAudio')}</label>
        </div>
      )}
      <button
        type="button"
        class="secondary"
        onClick={() => void control.share(hasAudio && includeAudio)}
      >
        {t('data.share')}
      </button>
    </>
  );
}

function ShareLinkField({ shareLink }: { shareLink: () => Promise<ShareLinkResult> }) {
  const { t } = useI18n();
  const [result, setResult] = useState<ShareLinkResult | null>(null);
  return (
    <>
      <p class="hint">{t('data.shareLink.hint')}</p>
      <button
        type="button"
        class="secondary"
        onClick={() => {
          setResult(null);
          void shareLink().then(setResult);
        }}
      >
        {t('data.shareLink')}
      </button>
      <p role="status" class="hint">
        {(result === 'copied' || result === 'failed') && t(`data.shareLink.${result}`)}
      </p>
    </>
  );
}

function BackupField({ control }: { control: DataControl }) {
  const { t } = useI18n();
  const [includeLogin, setIncludeLogin] = useState(false);
  return (
    <>
      <p class="hint">{t('data.backup.hint')}</p>
      <div class="field checkbox">
        <input
          id="include-login"
          type="checkbox"
          checked={includeLogin}
          onChange={(e) => setIncludeLogin(e.currentTarget.checked)}
        />
        <label for="include-login">{t('data.includeLogin')}</label>
      </div>
      {includeLogin && (
        <p class="hint warn" role="alert">
          {t('data.includeLogin.warning')}
        </p>
      )}
      <button type="button" class="secondary" onClick={() => void control.backup(includeLogin)}>
        {t('data.backup')}
      </button>
    </>
  );
}

/** Säkerhetskopia och andra sätt att flytta appens data. */
export function DataCard({
  control,
  persistence = null,
}: {
  control: DataControl;
  /** Om webbläsaren lovat att behålla data (#177). */
  persistence?: Persistence | null;
}) {
  const { t } = useI18n();
  return (
    <section class="card">
      <h2>{t('data.title')}</h2>
      <PersistenceHint persistence={persistence} />
      <AudioUsage bytes={control.audioBytes?.value} />
      <h3>{t('data.backup.title')}</h3>
      <LastBackup date={control.lastBackup.value} />
      <BackupField control={control} />
      <h3>{t('data.share.title')}</h3>
      <ShareField control={control} />
      {control.shareLink && <ShareLinkField shareLink={control.shareLink} />}
      <h3>{t('data.import.title')}</h3>
      <ImportField control={control} />
      <h3>{t('data.erase.title')}</h3>
      <EraseField control={control} />
    </section>
  );
}
