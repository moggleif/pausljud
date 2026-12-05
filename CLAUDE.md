# CLAUDE.md – Pausljud

Pausljud är en klientbaserad webbapp i TypeScript, Vite och Preact som styr Spotify från sekretariatet på barnmatcher. All data stannar i webbläsaren. Appen finns på svenska (standard) och engelska.

Reglerna står i [CONTRIBUTING.md](CONTRIBUTING.md). Den här filen pekar ut det viktigaste för en agent och upprepar inte resten.

## Innan du skriver kod

- Läs issuen och dess testissue. Gör bara det som issuen beskriver. Hittar du mer, skapa en ny issue i rätt milstolpe.
- Arbeta på en egen gren, aldrig direkt på `main`. Varje sammanslagning till `main` publiceras.

## Ordningen (kontrolleras av `npm run tdd-order` i CI)

1. `Tester: … (röda)` med `Refs #<testissue>`. Bara testfiler och `src/test/`.
2. Implementationen med `Refs #<kravissue>` eller `Closes #<kravissue>`. Ändra inte testerna här.
3. Eventuell refaktorering, märkt `Refaktorering: …`, utan ändrat beteende.

Testnamn börjar med kravissuens nummer. Testnamn och testfall försvagas aldrig.

## Innan du committar

```sh
npm run check
```

Kör också `npm run build && npm run smoke` när gränssnittet ändras, och `npm run mutation` när `src/spotify`, `src/audio` eller `src/model` ändras.

## Fasta regler

- Kod och identifierare på engelska. Kommentarer, commits, PR:er och issues på svenska.
- Alla synliga texter i `src/i18n/sv.ts` och `src/i18n/en.ts`.
- `ui/` visar tillstånd och skickar händelser. Logik ligger utanför `ui/` och får sina beroenden injicerade. Bara `src/main.tsx` kopplar ihop konkreta implementationer, och `src/spotifyParts.ts` för Spotify-delen som laddas när den behövs.
- Inga `innerHTML` eller `dangerouslySetInnerHTML`. Varje `eslint-disable` har en motivering efter `--`.
- CI-jobbet heter exakt **Ren kod och tester**. `actions/checkout` måste vara v6 eller senare, eftersom repot använder SHA-256.
- GitHub GraphQL är inte tillgängligt här. Använd REST, till exempel `gh api`.
- Inga referenser till andra projekt i repot.

## Agenter

Under `.claude/agents/` finns `test-writer`, `implementer` och `coordinator`. Koordinatorn delar upp arbetet: först skriver test-writer testerna, sedan implementerar implementer utan att ändra dem, och sist granskar koordinatorn ordningen och grindarna.
