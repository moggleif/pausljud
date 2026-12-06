import { useState } from 'preact/hooks';
import type { MessageKey } from '../i18n';
import { parseClipForm } from './clipForm';
import type { PanelClip, PanelSession, PanelWeb } from './panelTypes';

interface Deps {
  session: PanelSession;
  web: PanelWeb;
  clip: PanelClip;
}

/** Fälten i klippformuläret och vad som händer när man trycker Spela. */
export function useClipForm({ session, web, clip }: Deps) {
  const [link, setLink] = useState('');
  const [start, setStart] = useState('0:00');
  const [length, setLength] = useState('15');
  const [error, setError] = useState<MessageKey | null>(null);

  const play = (event: Event) => {
    event.preventDefault();
    const parsed = parseClipForm({ link, start, length });
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    setError(null);
    // Måste anropas direkt i klicket: webbläsare kräver ett klick innan ljud får spelas.
    void web.activate();
    void clip.run({
      uri: `spotify:track:${parsed.trackId}`,
      startMs: parsed.startMs,
      lengthMs: parsed.lengthMs,
      target: session.target.value,
    });
  };

  return { link, start, length, setLink, setStart, setLength, error, play };
}

export type ClipFormState = ReturnType<typeof useClipForm>;
