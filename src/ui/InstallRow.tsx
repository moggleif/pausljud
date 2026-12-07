import { useState } from 'preact/hooks';
import type { InstallControl } from '../app/install';
import { useI18n } from './i18nContext';

/** Raden under rubriken som erbjuder att installera Pausljud som app (#224), utan ✕ (#284). */
export function InstallRow({ control }: { control: InstallControl }) {
  const { t } = useI18n();
  const [hint, setHint] = useState(false);
  if (!control.visible.value) return null;
  return (
    <div class="install-row">
      <p class="install-text">{t('install.text')}</p>
      <button
        type="button"
        class="primary"
        onClick={() => {
          if (control.install() === 'hint') setHint(!hint);
        }}
      >
        {t('install.button')}
      </button>
      {hint && <p class="hint install-hint">{t('install.hint')}</p>}
    </div>
  );
}
