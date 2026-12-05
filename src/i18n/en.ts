import type { MessageKey } from './sv';

/** Engelska texter. Typen gör att en saknad nyckel ger byggfel. */
export const en: Record<MessageKey, string> = {
  'app.title': 'Pausljud',
  'app.tagline': 'Music from the scorer’s table, at the press of a button.',
  'app.testNotice': 'This is a test version for trying out the Spotify connection.',
  'lang.switchTo': 'Svenska',
  'spotify.loggedInAs': 'Connected as {name}',
  'browser.advice.firefox':
    'Firefox: open Settings, search for "DRM" and tick "Play DRM-controlled content". Then reload the page.',
  'browser.advice.chrome':
    'This browser should have DRM support built in. Update it, restart it and reload the page.',
  'browser.advice.vivaldi':
    'Vivaldi downloads DRM support automatically, but sometimes needs a restart first. Restart Vivaldi and reload the page.',
  'browser.advice.chromium':
    'Chromium from Linux distribution packages, especially snap, often lacks DRM support. If you use Vivaldi: restart it and support is downloaded automatically. Otherwise, Google Chrome or Firefox will work.',
  'browser.advice.other': 'Use Google Chrome, Firefox or Vivaldi on a computer.',
  'browser.advice.useConnect':
    'You can also play through the Spotify app on your computer or phone (Spotify Connect) instead of in the browser.',
  'browser.advice.unknown':
    'The browser did not say whether DRM is available. Try playing, and use Spotify Connect if it does not work.',
  'browser.advice.insecure':
    'The page must be opened via https:// or http://127.0.0.1 for Spotify to work.',
  'browser.advice.mobile':
    'On a phone, Spotify does not play in the browser. Pick a Spotify device instead, such as the Spotify app on your phone or a computer (Spotify Connect).',
  'spotify.title': 'Connect Spotify',
  'spotify.intro':
    'Pausljud controls Spotify with your own account. You need Spotify Premium and your own Client ID from Spotify for Developers. It takes about five minutes and you only do it once.',
  'spotify.guide.step1': 'Log in to Spotify for Developers with your Spotify account.',
  'spotify.guide.openDashboard': 'Open Spotify for Developers',
  'spotify.guide.step2': 'Choose "Create app" and fill in the form with these suggestions:',
  'spotify.guide.appName': 'Pausljud',
  'spotify.guide.appDescription': 'Private music from the scorer’s table with Pausljud',
  'spotify.guide.websiteLabel': 'Website (optional)',
  'spotify.guide.copyName': 'Copy the name',
  'spotify.guide.copyDescription': 'Copy the description',
  'spotify.guide.copyWebsite': 'Copy the website',
  'spotify.guide.step3': 'Paste this address under "Redirect URIs" and press "Add":',
  'spotify.guide.copy': 'Copy the address',
  'spotify.guide.copied': 'Copied.',
  'spotify.guide.copyFailed': 'Could not copy. Select the text and copy it yourself.',
  'spotify.guide.addBeforeSave':
    'Press "Add" before you press "Save", or the address will not be saved.',
  'spotify.guide.otherAddresses':
    'If you use Pausljud from several addresses, for example both here and on your own computer, add each address as a separate Redirect URI in the same Spotify app.',
  'spotify.guide.apis':
    'Tick only "Web API" and "Web Playback SDK". Leave "Ads API", "iOS" and "Android" empty.',
  'spotify.guide.terms': 'Tick that you accept the terms and press "Save".',
  'spotify.guide.step5': 'Open the app’s "Settings", copy the "Client ID" and paste it below.',
  'spotify.clientId.label': 'Client ID',
  'spotify.clientId.invalid':
    'A Client ID is 32 characters long and contains only digits and the letters a–f.',
  'spotify.clientId.localOnly':
    'Your Client ID and login are stored only in this browser. Nothing is sent anywhere except directly to Spotify.',
  'spotify.connect': 'Connect to Spotify',
  'spotify.disconnect': 'Disconnect Spotify',
  'spotify.showGuide': 'Show the instructions again',
  'error.noClientId': 'Enter your Client ID first.',
  'error.invalidClientId':
    'A Client ID is 32 characters long and contains only digits and the letters a–f.',
  'error.denied': 'The login was cancelled.',
  'error.authFailed':
    'The login failed. Check that the redirect address in your Spotify app is exactly the same as here and try again.',
  'error.stateMismatch': 'The login could not be verified. Try again.',
  'error.invalidClient':
    'Spotify does not accept your Client ID. Check the Client ID and that the redirect address in your Spotify app is exactly the same as here.',
  'error.expired': 'Your login has expired. Connect to Spotify again.',
  'error.notLoggedIn': 'You are not connected to Spotify.',
  'error.network': 'No contact with Spotify. Check your internet connection.',
  'error.premium': 'Spotify Premium is required to play.',
  'error.forbidden':
    'Spotify refused the action. Check that your account is listed under "User Management" in your Spotify app.',
  'error.noDevice':
    'The Spotify device was not found. Open Spotify on the device and refresh the list.',
  'error.rateLimited': 'Spotify is limiting requests right now. Wait a moment and try again.',
  'error.http': 'Spotify responded with an error. Try again.',
  'error.sdkLoad': 'Spotify’s web player could not be loaded. Check your internet connection.',
  'error.drm': 'This browser cannot play Spotify (DRM is missing). See the browser check above.',
  'error.sdkAuth': 'Spotify’s web player did not accept the login. Disconnect and connect again.',
  'error.playback': 'Playback failed. Try again.',
  'error.unknown': 'Something went wrong. Try again.',
  'error.notReady':
    'The browser player is not ready yet. Wait a few seconds, or pick another Spotify device.',
  'track.fromSpotify': 'From Spotify',
  'track.openInSpotify': 'Open in Spotify',
  'nav.label': 'Views',
  'nav.match': 'Match',
  'nav.settings': 'Settings',
  'settings.match': 'The match',
  'settings.homeTeam': 'Home team',
  'settings.awayTeam': 'Away team',
  'settings.language': 'Language',
  'settings.sound': 'Sound',
  'settings.volume': 'Volume',
  'settings.fade': 'Fade-out in seconds',
  'settings.fade.hint': 'From 0 to 10 seconds. Clips fade out for this long at the end.',
  'settings.fade.invalid': 'Enter a number of seconds from 0 to 10, for example 2 or 1.5.',
  'settings.decimal': '.',
  'match.group.home': 'Home',
  'match.group.general': 'General',
  'match.group.away': 'Away',
  'match.nowPlaying': '{track} · {remaining} left',
  'match.nothingPlaying': 'Nothing playing',
  'button.builtIn.goal': 'Goal',
  'button.builtIn.corner': 'Corner',
  'button.builtIn.penalty': 'Penalty',
  'button.builtIn.timeout': 'Timeout',
  'button.builtIn.break': 'Break',
  'button.builtIn.win': 'Victory',
  'button.builtIn.opponentGoal': 'Opponent goal',
  'storage.unavailable':
    'The browser does not let Pausljud save anything. Your changes last until the page is closed. Try without private mode.',
  'storage.persisted': 'The browser keeps your buttons and songs.',
  'storage.notPersisted':
    'The browser may clear your buttons and songs if it runs out of space. Consider making a backup.',
  'app.github': 'Source code on GitHub',
  'app.license': 'Free software (MIT). Everything is stored only in your browser.',
  'browser.title': 'Browser check',
  'browser.checking': 'Checking the browser …',
  'browser.drm.supported': 'This browser can play Spotify (DRM is available).',
  'browser.drm.missing': 'This browser lacks DRM support and cannot play Spotify itself.',
  'browser.drm.unknown': 'Could not tell whether this browser can play Spotify.',
  'stop.label': 'STOP',
  'stop.keys': 'Space / Esc',
  'panel.title': 'Test playback',
  'panel.intro':
    'Paste a track link from Spotify, choose where the track should start and how long it should play.',
  'panel.device': 'Play on',
  'panel.device.web': 'This browser',
  'panel.device.webStarting': 'starting …',
  'panel.device.webUnavailable': 'not working',
  'panel.device.restricted': 'cannot be controlled',
  'panel.device.missing': 'not visible right now',
  'panel.device.refresh': 'Refresh the list',
  'panel.device.hint':
    'Is your device missing? Open Spotify on it, play something briefly and press Refresh the list.',
  'panel.link': 'Track link from Spotify',
  'panel.start': 'Start (m:ss)',
  'panel.length': 'Length in seconds (0 = until STOP)',
  'panel.play': '▶ Play',
  'panel.status.idle': 'Nothing is playing.',
  'panel.status.starting': 'Starting …',
  'panel.status.playing': 'Playing. {left} s left.',
  'panel.status.playingOpen': 'Playing until you press STOP.',
  'panel.latency': 'Time from press to start: {ms} ms',
  'panel.error.link': 'Paste a link to a track, for example https://open.spotify.com/track/…',
  'panel.error.start': 'Write the start time as m:ss or seconds, for example 1:05 or 65.',
  'panel.error.length': 'The length must be between 0 and 600 seconds.',
  'panel.webNotUsable':
    'This browser cannot play Spotify here. Pick another Spotify device in the list.',
};
