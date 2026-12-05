/** Svenska texter. Svenska är standardspråk, och nycklarna här styr vilka som måste finnas på engelska. */
export const sv = {
  'app.title': 'Pausljud',
  'app.tagline': 'Musik från sekretariatet, med ett knapptryck.',
  'app.testNotice': 'Det här är en testversion för att prova Spotify-kopplingen.',
  'lang.switchTo': 'English',
  'spotify.loggedInAs': 'Ansluten som {name}',
  'browser.advice.firefox': 'Firefox: öppna Inställningar, sök på "DRM" och kryssa i "Spela DRM-kontrollerat innehåll". Ladda sedan om sidan.',
  'browser.advice.chrome': 'Webbläsaren ska ha DRM-stöd inbyggt. Uppdatera den, starta om den och ladda om sidan.',
  'browser.advice.vivaldi': 'Vivaldi hämtar DRM-stödet automatiskt, men behöver ibland startas om först. Starta om Vivaldi och ladda om sidan.',
  'browser.advice.chromium': 'Chromium från Linuxdistributionens paket, särskilt snap, saknar ofta DRM-stöd. Använder du Vivaldi: starta om webbläsaren, så hämtas stödet automatiskt. Annars fungerar Google Chrome eller Firefox.',
  'browser.advice.other': 'Använd Google Chrome, Firefox eller Vivaldi på en dator.',
  'browser.advice.useConnect': 'Du kan också spela via Spotify-appen på datorn eller telefonen (Spotify Connect) i stället för i webbläsaren.',
  'browser.advice.unknown': 'Webbläsaren svarade inte på om DRM finns. Prova att spela, och använd Spotify Connect om det inte fungerar.',
  'browser.advice.insecure': 'Sidan måste öppnas via https:// eller http://127.0.0.1 för att Spotify ska fungera.',
  'browser.advice.mobile': 'På mobilen spelar Spotify inte i webbläsaren. Välj en Spotify-enhet i stället, till exempel Spotify-appen på telefonen eller en dator (Spotify Connect).',
};

export type MessageKey = keyof typeof sv;
