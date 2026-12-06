import type { ComponentProps } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { useI18n } from '../i18nContext';
import type { ButtonEditor } from './ButtonEditor';

type Editor = typeof ButtonEditor;

let loading: Promise<Editor> | null = null;

/** Knappredigeraren ligger i en egen fil som hämtas första gången vyn öppnas (#146). */
const loadEditor = () => (loading ??= import('./ButtonEditor').then((m) => m.ButtonEditor));

export function LazyButtonEditor(props: ComponentProps<Editor>) {
  const { t } = useI18n();
  const [Loaded, setLoaded] = useState<Editor | null>(null);
  useEffect(() => {
    let live = true;
    void loadEditor().then((editor) => {
      if (live) setLoaded(() => editor);
    });
    return () => {
      live = false;
    };
  }, []);
  if (!Loaded) return <p class="hint">{t('app.loading')}</p>;
  return <Loaded {...props} />;
}
