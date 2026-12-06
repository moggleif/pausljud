# Pausljud

**Svenska** · [English](#english)

Pausljud är en enkel webbapp för den som sköter ljudet vid sekretariatsbordet på barnmatcher i innebandy, bandy, basket och andra sporter. Tryck på en stor knapp vid mål, hörna eller paus, så spelas rätt musiksnutt från rätt sekund. En stor röd STOPP-knapp tystar allt direkt.

> Under utveckling. Se [issues](https://github.com/moggleif/pausljud/issues) och milstolparna för vad som är på gång.

## Principer

- **Privat verktyg.** Var och en kör appen själv och använder sitt eget Spotify-konto och sitt eget Spotify Client ID.
- **All data stannar hos dig.** Inställningar, knappar och låtar sparas bara i din webbläsare. Ingen server, inga konton, ingen statistik, ingen spårning.
- **Export och import.** Gör en full säkerhetskopia till dig själv, eller dela knappar och låtar utan dina Spotify-uppgifter.
- **Ett ljud i taget.** Ljud överlappar aldrig. En knapp kan spela en sekvens, till exempel en tuta och sedan en låt direkt efter.
- **Stort och tydligt under matchen.** Inställningarna kan vara detaljerade, men matchvyn är byggd för stress: stora knappar, snabbtangenter och STOPP alltid synlig.
- **Svenska och engelska.** Svenska är standard.

## Kom igång

### 1. Öppna appen

- **Enklast:** öppna [moggleif.github.io/pausljud](https://moggleif.github.io/pausljud/). Adressen pausljud.se kommer att leda hit.
- **Din egen kopia på GitHub Pages:** forka repot, slå på GitHub Pages med källan "GitHub Actions" under Settings → Pages, och kör arbetsflödet. Appen hamnar på `https://<ditt-namn>.github.io/pausljud/`.
- **På din egen dator:** installera Node.js 22 eller senare och kör `npm ci` och `npm run dev`. Öppna sedan `http://127.0.0.1:5173`. Spotify kräver att adressen är `https://` eller `127.0.0.1`.

### 2. Skapa ditt eget Spotify Client ID

Du behöver Spotify Premium. Det tar ungefär fem minuter och görs en gång. Appen visar samma steg under Inställningar, med knappar som kopierar rätt texter.

1. Logga in på [developer.spotify.com/dashboard](https://developer.spotify.com/dashboard) med ditt Spotify-konto.
2. Välj **Create app**. Fyll i ett namn och en beskrivning, till exempel "Pausljud".
3. Under **Redirect URIs**: klistra in adressen som appen visar (till exempel `https://moggleif.github.io/pausljud/`) och tryck **Add**. Kör du appen på flera adresser lägger du till var och en.
4. Kryssa i **Web API** och **Web Playback SDK**. Lämna resten tomt.
5. Godkänn villkoren och tryck **Save**.
6. Öppna appens **Settings**, kopiera **Client ID** och klistra in det i Pausljud under Inställningar. Tryck **Anslut till Spotify**.

### 3. Lägg till knappar och låtar

Under **Knappar** finns en standarduppsättning. Sök efter en låt eller klistra in en Spotify-länk, välj start och slut, och provlyssna. Under **Match** trycker du på knapparna. STOPP, mellanslag och Esc tystar allt.

### Webbläsare

| Webbläsare                               | Spelar i webbläsaren | Kommentar                                                           |
| ---------------------------------------- | -------------------- | ------------------------------------------------------------------- |
| Google Chrome, Microsoft Edge (dator)    | Ja                   |                                                                     |
| Firefox (dator)                          | Ja                   | Slå på "Spela DRM-kontrollerat innehåll" i inställningarna.         |
| Vivaldi                                  | Ja                   | Starta om webbläsaren om DRM-stödet saknas.                         |
| Chromium från Linuxpaket (särskilt snap) | Ofta nej             | Använd Spotify Connect eller en annan webbläsare.                   |
| Mobil och surfplatta                     | Nej                  | Styr Spotify-appen på telefonen eller en dator via Spotify Connect. |

Spotify Connect fungerar i alla webbläsare: Pausljud styr då Spotify-appen på en dator, telefon eller högtalare. Appen kontrollerar webbläsaren under Inställningar och ger råd.

### Nätverksanrop

Pausljud har ingen egen server. Sidans egna filer hämtas från adressen du öppnar, och därefter pratar appen bara med Spotify:

| Adress                 | Varför                                                                                 |
| ---------------------- | -------------------------------------------------------------------------------------- |
| `accounts.spotify.com` | Inloggning och förnyad inloggning (PKCE, utan lösenord i appen).                       |
| `api.spotify.com`      | Sök låtar, hämta låtinformation, lista enheter, spela, pausa, spola och ändra volym.   |
| `sdk.scdn.co`          | Spotifys Web Playback SDK, som låter webbläsaren spela. Hämtas först när du loggat in. |
| `i.scdn.co`            | Skivomslag till låtarna.                                                               |

Länkar till `open.spotify.com` och `developer.spotify.com` öppnas bara när du klickar på dem. Sidans säkerhetspolicy (Content-Security-Policy) stoppar alla andra anrop.

## Ljudkällor

1. Spotify (kräver Premium och ett eget Client ID från Spotify for Developers)
2. Lokala ljudfiler som mp3, ogg och wav (planerat)

Du ansvarar själv för att din användning följer villkoren för de tjänster och den musik du använder.

## Bidra

Se [CONTRIBUTING.md](CONTRIBUTING.md) för arbetssättet och grindarna.

## Licens

[MIT](LICENSE)

---

## English

Pausljud ("break sounds") is a simple web app for whoever runs the sound at the scorer's table during youth games in floorball, bandy, basketball and other sports. Tap a big button for a goal, a corner or a break, and the right music clip plays from the right second. A big red STOP button silences everything at once.

> Work in progress. See the [issues](https://github.com/moggleif/pausljud/issues) and milestones.

### Principles

- **A private tool.** Everyone runs it on their own, with their own Spotify account and their own Spotify Client ID.
- **Your data stays with you.** Settings, buttons and tracks are stored only in your browser. No server, no accounts, no analytics, no tracking.
- **Export and import.** Make a full backup for yourself, or share buttons and tracks without your Spotify credentials.
- **One sound at a time.** Sounds never overlap. A button can play a sequence, for example a horn followed directly by a song.
- **Big and clear during the game.** Settings can be detailed, but the game view is built for stress: big buttons, keyboard shortcuts and STOP always visible.
- **Swedish and English.** Swedish is the default.

### Getting started

#### 1. Open the app

- **Easiest:** open [moggleif.github.io/pausljud](https://moggleif.github.io/pausljud/). The address pausljud.se will lead there.
- **Your own copy on GitHub Pages:** fork the repository, turn on GitHub Pages with the source "GitHub Actions" under Settings → Pages, and run the workflow. The app ends up at `https://<your-name>.github.io/pausljud/`.
- **On your own computer:** install Node.js 22 or later and run `npm ci` and `npm run dev`. Then open `http://127.0.0.1:5173`. Spotify needs the address to be `https://` or `127.0.0.1`.

#### 2. Create your own Spotify Client ID

You need Spotify Premium. It takes about five minutes and is done once. The app shows the same steps under Settings, with buttons that copy the right texts.

1. Log in at [developer.spotify.com/dashboard](https://developer.spotify.com/dashboard) with your Spotify account.
2. Choose **Create app**. Enter a name and a description, for example "Pausljud".
3. Under **Redirect URIs**: paste the address the app shows (for example `https://moggleif.github.io/pausljud/`) and press **Add**. If you run the app on several addresses, add each one.
4. Tick **Web API** and **Web Playback SDK**. Leave the rest empty.
5. Accept the terms and press **Save**.
6. Open the app's **Settings**, copy the **Client ID** and paste it into Pausljud under Settings. Press **Connect to Spotify**.

#### 3. Add buttons and songs

**Buttons** has a default set. Search for a song or paste a Spotify link, choose the start and end, and preview it. In **Match** you press the buttons. STOP, space and Esc silence everything.

#### Browsers

| Browser                                        | Plays in the browser | Note                                                                        |
| ---------------------------------------------- | -------------------- | --------------------------------------------------------------------------- |
| Google Chrome, Microsoft Edge (desktop)        | Yes                  |                                                                             |
| Firefox (desktop)                              | Yes                  | Turn on "Play DRM-controlled content" in the settings.                      |
| Vivaldi                                        | Yes                  | Restart the browser if DRM support is missing.                              |
| Chromium from Linux packages (especially snap) | Often not            | Use Spotify Connect or another browser.                                     |
| Phones and tablets                             | No                   | Control the Spotify app on the phone or a computer through Spotify Connect. |

Spotify Connect works in every browser: Pausljud then controls the Spotify app on a computer, phone or speaker. The app checks the browser under Settings and gives advice.

#### Network requests

Pausljud has no server of its own. The page's own files come from the address you open, and after that the app talks only to Spotify:

| Address                | Why                                                                                           |
| ---------------------- | --------------------------------------------------------------------------------------------- |
| `accounts.spotify.com` | Login and renewed login (PKCE, no password in the app).                                       |
| `api.spotify.com`      | Search songs, fetch song details, list devices, play, pause, seek and change volume.          |
| `sdk.scdn.co`          | Spotify's Web Playback SDK, which lets the browser play. Loaded only once you have logged in. |
| `i.scdn.co`            | Album covers for the songs.                                                                   |

Links to `open.spotify.com` and `developer.spotify.com` open only when you click them. The page's Content-Security-Policy blocks every other request.

### Audio sources

1. Spotify (requires Premium and your own Client ID from Spotify for Developers)
2. Local audio files such as mp3, ogg and wav (planned)

You are responsible for making sure your use follows the terms of the services and music you use.

### Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md#english) for the way of working and the gates.

### License

[MIT](LICENSE)
