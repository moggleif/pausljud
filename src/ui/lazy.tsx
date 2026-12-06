import type { ComponentType } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { useI18n } from './i18nContext';

/**
 * En komponent som ligger i en egen fil och hämtas första gången den visas (#146, #171).
 * Filen hämtas en gång, även om komponenten visas flera gånger.
 */
export function lazyComponent<P extends object>(load: () => Promise<ComponentType<P>>) {
  let loading: Promise<ComponentType<P>> | null = null;
  return function Lazy(props: P) {
    const { t } = useI18n();
    const [Loaded, setLoaded] = useState<ComponentType<P> | null>(null);
    useEffect(() => {
      let live = true;
      void (loading ??= load()).then((component) => {
        if (live) setLoaded(() => component);
      });
      return () => {
        live = false;
      };
    }, []);
    if (!Loaded) return <p class="hint">{t('app.loading')}</p>;
    return <Loaded {...props} />;
  };
}
