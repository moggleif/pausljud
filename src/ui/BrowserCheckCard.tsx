import type { BrowserReport, DrmStatus } from '../browser/check';
import type { MessageKey } from '../i18n';
import { useI18n } from './i18nContext';

const DRM_TEXT: Record<DrmStatus, MessageKey> = {
  supported: 'browser.drm.supported',
  missing: 'browser.drm.missing',
  unknown: 'browser.drm.unknown',
};

const DRM_ICON: Record<DrmStatus, string> = { supported: '✓', missing: '✗', unknown: '?' };

/** Webbläsarkontrollen (#40), fälld när den inte behövs (#175). */
export function BrowserCheckCard({
  report,
  open = true,
}: {
  report: BrowserReport | null;
  open?: boolean;
}) {
  const { t } = useI18n();
  return (
    <section class="card browser-check">
      <details open={open}>
        <summary>
          <h2>{t('browser.title')}</h2>
        </summary>
        <BrowserCheckResult report={report} />
      </details>
    </section>
  );
}

function BrowserCheckResult({ report }: { report: BrowserReport | null }) {
  const { t } = useI18n();
  return (
    <>
      {report === null ? (
        <p>{t('browser.checking')}</p>
      ) : (
        <>
          <p class={`status ${report.drm}`}>
            <span class="icon" aria-hidden="true">
              {DRM_ICON[report.drm]}
            </span>
            <span>{t(DRM_TEXT[report.drm])}</span>
          </p>
          {report.advice.length > 0 && (
            <ul class="advice">
              {report.advice.map((key) => (
                <li key={key}>{t(key)}</li>
              ))}
            </ul>
          )}
        </>
      )}
    </>
  );
}
