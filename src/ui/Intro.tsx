import type { ReadonlySignal } from '@preact/signals';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { InstallControl } from '../app/install';
import { useI18n } from './i18nContext';

interface IntroProps {
  control: { open: ReadonlySignal<boolean>; start: () => void; later: () => void };
  /** Samma erbjudande som raden under rubriken, så frågan visas bara en gång (#224). */
  install?: InstallControl;
}

/** Installera i introt, när webbläsaren erbjuder det, eller hjälpen på iOS. */
function IntroInstall({ install }: { install: InstallControl }) {
  const { t } = useI18n();
  const [hint, setHint] = useState(false);
  if (install.kind.value === null) return null;
  return (
    <>
      <button
        type="button"
        class="secondary"
        onClick={() => {
          if (install.install() === 'hint') setHint(!hint);
        }}
      >
        {t('install.button')}
      </button>
      {hint && <p class="hint">{t('install.hint')}</p>}
    </>
  );
}

/**
 * Introt vid första besöket, som i Libell (#239): välkommen, vad appen är och vad man gör,
 * Kom igång, Installera när det går, och Titta runt först.
 */
export function Intro({ control, install }: IntroProps) {
  const { t } = useI18n();
  const heading = useRef<HTMLHeadingElement>(null);
  const open = control.open.value;
  useEffect(() => {
    if (open) heading.current?.focus();
  }, [open]);
  if (!open) return null;
  return (
    <div class="intro" role="dialog" aria-modal="true" aria-labelledby="intro-title">
      <div class="intro-body">
        <img class="intro-icon" src="./icon.svg" alt="" width={96} height={96} />
        <h2 id="intro-title" ref={heading} tabIndex={-1}>
          {t('intro.title')}
        </h2>
        <p>{t('about.text')}</p>
        <p>{t('intro.how')}</p>
        <div class="intro-actions">
          <button type="button" class="primary" onClick={control.start}>
            {t('intro.start')}
          </button>
          {install && <IntroInstall install={install} />}
        </div>
        <button type="button" class="link" onClick={control.later}>
          {t('intro.later')}
        </button>
      </div>
    </div>
  );
}
