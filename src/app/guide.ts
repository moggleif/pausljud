import { computed, signal } from '@preact/signals';
import type { KeyValueStore } from '../platform/store';

const STEP_KEY = 'pausljud.guide.step';
const SOURCE_KEY = 'pausljud.guide.source';
const DONE_KEY = 'pausljud.guide.done';

/** Var musiken ska spela. */
export type GuideSource = 'spotify' | 'local';

/** Guidens steg i ordning, med Spotify eller egna ljudfiler som tredje (#241). */
export function guideSteps(source: GuideSource) {
  return ['language', 'source', source, 'sport', 'teams', 'sound', 'reading', 'start'] as const;
}

export type GuideStep = ReturnType<typeof guideSteps>[number];

const isSource = (value: string | null): value is GuideSource =>
  value === 'spotify' || value === 'local';

/**
 * Guiden steg för steg, som i Libell (#241). Steget sparas medan guiden är öppen, så att den
 * fortsätter där den var efter Spotify-inloggningen. ✕ stänger, och sista steget sparar att
 * guiden gåtts igenom till slut.
 */
export function createGuide(store: KeyValueStore) {
  const savedSource = store.get(SOURCE_KEY);
  const source = signal<GuideSource>(isSource(savedSource) ? savedSource : 'spotify');
  const steps = computed(() => guideSteps(source.value));
  const saved = store.get(STEP_KEY);
  const start = steps.value.findIndex((s) => s === saved);
  const isOpen = signal(start >= 0);
  const index = signal(Math.max(start, 0));
  const done = signal(store.get(DONE_KEY) === '1');

  const save = () => {
    store.set(STEP_KEY, steps.value[index.value] ?? '');
    store.set(SOURCE_KEY, source.value);
  };
  const go = (to: number) => {
    index.value = Math.min(Math.max(to, 0), steps.value.length - 1);
    save();
  };
  const close = () => {
    isOpen.value = false;
    store.remove(STEP_KEY);
    store.remove(SOURCE_KEY);
  };

  return {
    isOpen,
    done,
    source,
    index,
    step: computed<GuideStep>(() => steps.value[index.value] ?? 'language'),
    total: computed(() => steps.value.length),
    open: () => {
      isOpen.value = true;
      go(0);
    },
    setSource(next: GuideSource) {
      source.value = next;
      save();
    },
    next: () => go(index.value + 1),
    back: () => go(index.value - 1),
    close,
    finish() {
      close();
      store.set(DONE_KEY, '1');
      done.value = true;
    },
  };
}

export type GuideControl = ReturnType<typeof createGuide>;
