import { lazyComponent } from './lazy';

/** Introt ligger i en egen fil som bara hämtas vid första besöket (#239). */
export const LazyIntro = lazyComponent(() => import('./Intro').then((m) => m.Intro));
