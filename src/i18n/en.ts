import type { MessageKey } from './sv';

/** Engelska texter. Typen gör att en saknad nyckel ger byggfel. */
export const en: Record<MessageKey, string> = {
  'app.title': 'Pausljud',
  'app.tagline': 'Music from the scorer’s table, at the press of a button.',
  'app.testNotice': 'This is a test version for trying out the Spotify connection.',
  'lang.switchTo': 'Svenska',
  'spotify.loggedInAs': 'Connected as {name}',
  'browser.advice.firefox': 'Firefox: open Settings, search for "DRM" and tick "Play DRM-controlled content". Then reload the page.',
  'browser.advice.chrome': 'This browser should have DRM support built in. Update it, restart it and reload the page.',
  'browser.advice.vivaldi': 'Vivaldi downloads DRM support automatically, but sometimes needs a restart first. Restart Vivaldi and reload the page.',
  'browser.advice.chromium': 'Chromium from Linux distribution packages, especially snap, often lacks DRM support. If you use Vivaldi: restart it and support is downloaded automatically. Otherwise, Google Chrome or Firefox will work.',
  'browser.advice.other': 'Use Google Chrome, Firefox or Vivaldi on a computer.',
  'browser.advice.useConnect': 'You can also play through the Spotify app on your computer or phone (Spotify Connect) instead of in the browser.',
  'browser.advice.unknown': 'The browser did not say whether DRM is available. Try playing, and use Spotify Connect if it does not work.',
  'browser.advice.insecure': 'The page must be opened via https:// or http://127.0.0.1 for Spotify to work.',
  'browser.advice.mobile': 'On a phone, Spotify does not play in the browser. Pick a Spotify device instead, such as the Spotify app on your phone or a computer (Spotify Connect).',
};
