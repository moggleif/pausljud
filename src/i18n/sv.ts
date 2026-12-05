/** Svenska texter. Svenska är standardspråk, och nycklarna här styr vilka som måste finnas på engelska. */
export const sv = {
  'app.title': 'Pausljud',
  'app.tagline': 'Musik från sekretariatet, med ett knapptryck.',
  'app.testNotice': 'Det här är en testversion för att prova Spotify-kopplingen.',
  'lang.switchTo': 'English',
  'spotify.loggedInAs': 'Ansluten som {name}',
  'browser.advice.firefox':
    'Firefox: öppna Inställningar, sök på "DRM" och kryssa i "Spela DRM-kontrollerat innehåll". Ladda sedan om sidan.',
  'browser.advice.chrome':
    'Webbläsaren ska ha DRM-stöd inbyggt. Uppdatera den, starta om den och ladda om sidan.',
  'browser.advice.vivaldi':
    'Vivaldi hämtar DRM-stödet automatiskt, men behöver ibland startas om först. Starta om Vivaldi och ladda om sidan.',
  'browser.advice.chromium':
    'Chromium från Linuxdistributionens paket, särskilt snap, saknar ofta DRM-stöd. Använder du Vivaldi: starta om webbläsaren, så hämtas stödet automatiskt. Annars fungerar Google Chrome eller Firefox.',
  'browser.advice.other': 'Använd Google Chrome, Firefox eller Vivaldi på en dator.',
  'browser.advice.useConnect':
    'Du kan också spela via Spotify-appen på datorn eller telefonen (Spotify Connect) i stället för i webbläsaren.',
  'browser.advice.unknown':
    'Webbläsaren svarade inte på om DRM finns. Prova att spela, och använd Spotify Connect om det inte fungerar.',
  'browser.advice.insecure':
    'Sidan måste öppnas via https:// eller http://127.0.0.1 för att Spotify ska fungera.',
  'browser.advice.mobile':
    'På mobilen spelar Spotify inte i webbläsaren. Välj en Spotify-enhet i stället, till exempel Spotify-appen på telefonen eller en dator (Spotify Connect).',
  'spotify.title': 'Koppla Spotify',
  'spotify.intro':
    'Pausljud styr Spotify med ditt eget konto. Du behöver Spotify Premium och ett eget Client ID från Spotify for Developers. Det tar ungefär fem minuter och görs bara en gång.',
  'spotify.guide.step1': 'Logga in med ditt Spotify-konto hos Spotify for Developers.',
  'spotify.guide.openDashboard': 'Öppna Spotify for Developers',
  'spotify.guide.step2': 'Välj "Create app" och fyll i formuläret med förslagen här:',
  'spotify.guide.appName': 'Pausljud',
  'spotify.guide.appDescription': 'Privat musik från sekretariatet med Pausljud',
  'spotify.guide.websiteLabel': 'Website (valfritt)',
  'spotify.guide.copyName': 'Kopiera namnet',
  'spotify.guide.copyDescription': 'Kopiera beskrivningen',
  'spotify.guide.copyWebsite': 'Kopiera webbadressen',
  'spotify.guide.step3': 'Klistra in den här adressen under "Redirect URIs" och tryck "Add":',
  'spotify.guide.copy': 'Kopiera adressen',
  'spotify.guide.copied': 'Kopierat.',
  'spotify.guide.copyFailed': 'Kunde inte kopiera. Markera texten och kopiera den själv.',
  'spotify.guide.addBeforeSave':
    'Tryck "Add" innan du trycker "Save", annars sparas inte adressen.',
  'spotify.guide.otherAddresses':
    'Använder du Pausljud från flera adresser, till exempel både här och på din egen dator, lägger du till varje adress som en egen Redirect URI i samma Spotify-app.',
  'spotify.guide.apis':
    'Kryssa bara i "Web API" och "Web Playback SDK". Lämna "Ads API", "iOS" och "Android" tomma.',
  'spotify.guide.terms': 'Kryssa i att du godkänner villkoren och tryck "Save".',
  'spotify.guide.step5':
    'Öppna appens inställningar ("Settings"), kopiera "Client ID" och klistra in det här nedanför.',
  'spotify.clientId.label': 'Client ID',
  'spotify.clientId.invalid':
    'Ett Client ID är 32 tecken långt och består bara av siffror och bokstäverna a–f.',
  'spotify.clientId.localOnly':
    'Ditt Client ID och din inloggning sparas bara i den här webbläsaren. Inget skickas någon annanstans än direkt till Spotify.',
  'spotify.connect': 'Anslut till Spotify',
  'spotify.disconnect': 'Koppla från Spotify',
  'spotify.showGuide': 'Visa instruktionerna igen',
  'error.noClientId': 'Fyll i ditt Client ID först.',
  'error.invalidClientId':
    'Ett Client ID är 32 tecken långt och består bara av siffror och bokstäverna a–f.',
  'error.denied': 'Inloggningen avbröts.',
  'error.authFailed':
    'Inloggningen misslyckades. Kontrollera att redirect-adressen i Spotify-appen är exakt densamma som här och försök igen.',
  'error.stateMismatch': 'Inloggningen kunde inte verifieras. Försök igen.',
  'error.invalidClient':
    'Spotify godtar inte ditt Client ID. Kontrollera Client ID och att redirect-adressen i Spotify-appen är exakt densamma som här.',
  'error.expired': 'Inloggningen har gått ut. Anslut till Spotify igen.',
  'error.notLoggedIn': 'Du är inte ansluten till Spotify.',
  'error.network': 'Ingen kontakt med Spotify. Kontrollera internetanslutningen.',
  'error.premium': 'Spotify Premium krävs för att spela.',
  'error.forbidden':
    'Spotify nekade åtgärden. Kontrollera att ditt konto finns med under "User Management" i Spotify-appen.',
  'error.noDevice': 'Spotify-enheten hittades inte. Öppna Spotify på enheten och uppdatera listan.',
  'error.rateLimited': 'Spotify begränsar anropen just nu. Vänta en stund och försök igen.',
  'error.http': 'Spotify svarade med ett fel. Försök igen.',
  'error.sdkLoad': 'Spotifys webbspelare kunde inte laddas. Kontrollera internetanslutningen.',
  'error.drm': 'Webbläsaren kan inte spela Spotify (DRM saknas). Se webbläsarkontrollen ovan.',
  'error.sdkAuth': 'Spotifys webbspelare godtog inte inloggningen. Koppla från och anslut igen.',
  'error.playback': 'Uppspelningen misslyckades. Försök igen.',
  'error.unknown': 'Något gick fel. Försök igen.',
  'error.notReady':
    'Webbläsarspelaren är inte redo än. Vänta några sekunder, eller välj en annan Spotify-enhet.',
  'track.fromSpotify': 'Från Spotify',
  'track.openInSpotify': 'Öppna i Spotify',
  'nav.label': 'Vyer',
  'nav.match': 'Match',
  'nav.settings': 'Inställningar',
  'settings.match': 'Matchen',
  'settings.homeTeam': 'Hemmalag',
  'settings.awayTeam': 'Bortalag',
  'settings.language': 'Språk',
  'settings.sound': 'Ljud',
  'settings.volume': 'Volym',
  'settings.fade': 'Uttoning i sekunder',
  'settings.fade.hint': 'Från 0 till 10 sekunder. Klipp tonas ut så här länge i slutet.',
  'settings.fade.invalid': 'Skriv ett antal sekunder från 0 till 10, till exempel 2 eller 1,5.',
  'settings.decimal': ',',
  'match.group.home': 'Hemma',
  'match.group.general': 'Allmänt',
  'match.group.away': 'Borta',
  'match.nowPlaying': '{track} · {remaining} kvar',
  'match.nothingPlaying': 'Inget spelas',
  'button.builtIn.goal': 'Mål',
  'button.builtIn.corner': 'Hörna',
  'button.builtIn.penalty': 'Utvisning',
  'button.builtIn.timeout': 'Timeout',
  'button.builtIn.break': 'Paus',
  'button.builtIn.win': 'Seger',
  'button.builtIn.opponentGoal': 'Motståndarmål',
  'storage.unavailable':
    'Webbläsaren tillåter inte att Pausljud sparar något. Det du ändrar finns kvar tills sidan stängs. Prova utan privat läge.',
  'storage.persisted': 'Webbläsaren behåller dina knappar och låtar.',
  'storage.notPersisted':
    'Webbläsaren kan rensa dina knappar och låtar om utrymmet tar slut. Gör gärna en säkerhetskopia.',
  'app.github': 'Källkod på GitHub',
  'app.license': 'Fri programvara (MIT). Allt sparas bara i din webbläsare.',
  'browser.title': 'Webbläsarkontroll',
  'browser.checking': 'Kontrollerar webbläsaren …',
  'browser.drm.supported': 'Webbläsaren kan spela Spotify (DRM finns).',
  'browser.drm.missing': 'Webbläsaren saknar DRM-stöd och kan inte spela Spotify själv.',
  'browser.drm.unknown': 'Det gick inte att avgöra om webbläsaren kan spela Spotify.',
  'stop.label': 'STOPP',
  'stop.keys': 'Mellanslag / Esc',
  'panel.title': 'Testa uppspelning',
  'panel.intro':
    'Klistra in en låtlänk från Spotify, välj var låten ska börja och hur länge den ska spela.',
  'panel.device': 'Spela på',
  'panel.device.web': 'Den här webbläsaren',
  'panel.device.webStarting': 'startar …',
  'panel.device.webUnavailable': 'fungerar inte',
  'panel.device.restricted': 'kan inte styras',
  'panel.device.missing': 'syns inte just nu',
  'panel.device.refresh': 'Uppdatera listan',
  'panel.device.hint':
    'Syns inte din enhet? Öppna Spotify på den, spela något kort och tryck på Uppdatera listan.',
  'panel.link': 'Låtlänk från Spotify',
  'panel.start': 'Start (m:ss)',
  'panel.length': 'Längd i sekunder (0 = tills STOPP)',
  'panel.play': '▶ Spela',
  'panel.status.idle': 'Inget spelar.',
  'panel.status.starting': 'Startar …',
  'panel.status.playing': 'Spelar. {left} s kvar.',
  'panel.status.playingOpen': 'Spelar tills du trycker STOPP.',
  'panel.latency': 'Tid från tryck till start: {ms} ms',
  'panel.error.link':
    'Klistra in en länk till en låt, till exempel https://open.spotify.com/track/…',
  'panel.error.start': 'Skriv starttiden som m:ss eller sekunder, till exempel 1:05 eller 65.',
  'panel.error.length': 'Längden ska vara mellan 0 och 600 sekunder.',
  'panel.webNotUsable':
    'Webbläsaren kan inte spela Spotify här. Välj en annan Spotify-enhet i listan.',
};

export type MessageKey = keyof typeof sv;
