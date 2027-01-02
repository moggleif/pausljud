# Bidra till Pausljud

**Svenska** · [English](#english)

Pausljud skrivs testdrivet och enligt clean code. Reglerna nedan gäller all kod, oavsett om den skrivs av en människa eller en AI-agent. Grindarna i CI kontrollerar det mesta automatiskt.

## Kom igång

```sh
npm ci
npm run dev        # utvecklingsserver på http://127.0.0.1:5173
npm run check      # alla snabba grindar, samma som CI utom röktest och mutationer
```

Röktestet behöver en Chromium från Playwright första gången:

```sh
npx playwright install chromium
npm run build && npm run smoke
```

## Arbetssätt

- **Tester först.** Ingen implementation påbörjas innan testerna för kravet finns. Varje kravissue har en testissue som blockerar den.
- **Röd, grön, refaktorera.** På samma gren committas först testerna (röda), sedan implementationen (gröna) och sist eventuell refaktorering. Historiken ska visa ordningen.
- **En PR per funktion** stänger både testissuen och kravissuen. `main` är alltid grön och publiceras vid varje sammanslagning.
- **Testnamn börjar med kravissuens nummer**, till exempel `#15 STOPP avbryter direkt i alla lägen`.
- **Testa beteende, inte implementation.** Testerna beskriver vad användaren och resten av koden kan lita på. Testnamn och testfall försvagas aldrig för att få grönt.
- **Ren logik utan beroenden.** Spotify, lagring, klocka, tangentbord, Wake Lock och nätverk nås via små gränssnitt som injiceras. I tester används förfalskningar (fakes) från `src/test/`, aldrig riktiga tjänster. Riktiga nätverksanrop är spärrade i testmiljön.
- **Ingen logik i komponenter.** UI-komponenter visar tillstånd och skickar vidare händelser. Logiken ligger i moduler som testas utan DOM.
- **Små funktioner med tydliga namn.** En funktion gör en sak. Kommentarer förklarar varför, inte vad.
- **Inga magiska värden.** Konstanter har namn.
- **Språk.** Kod och identifierare på engelska. Kommentarer, commitmeddelanden, PR:er och issues på svenska.
- **Texter.** Alla texter som syns i appen ligger i `src/i18n/sv.ts` och `src/i18n/en.ts`. En ny felkod läggs till i `ERROR_CODES` i `src/spotify/errors.ts` och får sin text under nyckeln `error.<kod>`. Saknas texten blir det byggfel.
- **Utanför uppdraget.** Hittar du något som inte ryms i issuen, skapa en ny issue i rätt milstolpe i stället för att utöka PR:en.

## Commits

| Sort                                     | Ämnesrad                                            | Hänvisning                                      |
| ---------------------------------------- | --------------------------------------------------- | ----------------------------------------------- |
| Tester                                   | `Tester: … (röda)`                                  | `Refs #<testissue>`                             |
| Testjustering som bara gäller testmiljön | `Tester: …`, i en egen commit före implementationen | `Refs #<issue>`                                 |
| Implementation                           | beskrivande ämnesrad                                | `Refs #<kravissue>` eller `Closes #<kravissue>` |
| Ren refaktorering                        | `Refaktorering: …`                                  | `Refs #<issue>`                                 |

- En `Tester:`-commit ändrar aldrig produktionskod.
- Ett motiverat undantag från ordningen skrivs som raden `TDD-undantag: <varför>` i commitmeddelandet.
- En tillfällig commit tas bort med `git revert`. Raden `This reverts commit <sha>.` ska stå kvar, så räknas varken commiten eller återställningen.
- Rena formateringscommits läggs i `.git-blame-ignore-revs`. Kör `git config blame.ignoreRevsFile .git-blame-ignore-revs` en gång.

## Grindar

Grindarna körs samtidigt i jobben **Kod och enhetstester**, **Bygge och röktest** och **Mutationstestning** i `.github/workflows/pages.yml`. Jobbet **Ren kod och tester** blir grönt bara om alla är gröna. Det måste heta exakt så, eftersom det är den obligatoriska kontrollen för `main`. En ny grind läggs som steg i ett av jobben, eller som ett nytt jobb i `needs` för **Ren kod och tester** som också kontrolleras där.

| Grind                    | Kommando                               | Vad den stoppar                                                                                                                                                                                                             |
| ------------------------ | -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sårbarheter              | `npm audit --audit-level=high`         | kända sårbarheter med hög eller kritisk allvarlighet                                                                                                                                                                        |
| TDD-ordning (bara PR:er) | `npm run tdd-order`                    | produktionskod utan tidigare `Tester:`-commit för samma issue. Kommenterar på PR:en                                                                                                                                         |
| Formatering              | `npm run format:check`                 | kod som inte är formaterad med Prettier                                                                                                                                                                                     |
| Lint                     | `npm run lint`                         | `strictTypeChecked`, complexity 8, max-depth 3, max-params 3, max-lines-per-function 50 (utom tester), `innerHTML` och omotiverade `eslint-disable`                                                                         |
| Arkitektur               | `npm run arch`                         | cirkulära beroenden, logik som importerar från `ui/`, konkreta implementationer utanför `main.tsx` och `spotifyParts.ts`, testkod i produktion. `ui/` får inte använda `fetch`, `localStorage` eller `window` direkt (lint) |
| Död kod                  | `npm run knip`                         | oanvända filer, exporter och beroenden                                                                                                                                                                                      |
| Tester och täckning      | `npm test`                             | fallerande tester och täckning under golvet i `vite.config.ts`                                                                                                                                                              |
| Tillgänglighet           | ingår i `npm test` och `npm run smoke` | axe-fel i komponenterna och WCAG AA, även kontrast, på den byggda sidan                                                                                                                                                     |
| Mutationstestning        | `npm run mutation`                     | svaga tester i `src/spotify`, `src/audio` och `src/model`. Körs när PR:en ändrar dem och varje vecka på `main`                                                                                                              |
| Bygge                    | `npm run build`                        | typfel och byggfel                                                                                                                                                                                                          |
| Storlek                  | `npm run size`                         | JavaScript eller CSS över budgeten i `.size-limit.json` (gzip)                                                                                                                                                              |
| Röktest                  | `npm run smoke`                        | den byggda sidan startar inte, konsolfel, språkbyte eller STOPP fungerar inte, oväntade nätverksanrop                                                                                                                       |

Golven för täckning och mutationspoäng höjs när testerna blir bättre och sänks aldrig.

Mutationstestningen kör bara testerna i `src/spotify`, `src/audio` och `src/model` (`vitest.mutation.config.ts`), så kärnlogiken behöver egna tester och kan inte luta sig mot gränssnittstesterna. I en PR körs varje mapp i ett eget jobb och ska klara golvet för sig. Kör en mapp lokalt med `MUTATION_PART=model npm run mutation`.

En ny grind ska visa att den stoppar ett fel: lägg in en tillfällig överträdelse som får CI att fallera, länka den röda körningen i PR-beskrivningen och ta bort överträdelsen med `git revert`.

### Obligatoriska kontroller för `main`

Regeln för `main` kräver de här kontrollerna innan sammanslagning:

- **Ren kod och tester**, som väger ihop alla grindar ovan utom den veckovisa mutationstestningen
- **Analyze (javascript-typescript)** och **Analyze (actions)** från CodeQL

### CI

- Repot använder SHA-256 som hashformat. `actions/checkout` måste vara v6 eller senare.
- Publiceringen till GitHub Pages väntar på **Ren kod och tester**, alltså även röktestet.
- Dependabot föreslår uppdateringar av npm-paket och GitHub Actions varje vecka.

## Versioner och releaser

Samma modell som Libell (#226). Filen `VERSION` innehåller major.minor, eller major.minor.patch för en patch. Den första publiceringen av en version är releasen `X.Y.0`. Den taggas `vX.Y.0` och blir en GitHub Release, med text från `docs/releases/vX.Y.0.md` om filen finns. Varje senare sammanslagning är en kandidat, som visas som `X.Y.0 – CR<PR>` och taggas `vX.Y.0-CR<PR>`. Ett lokalt bygge visar `X.Y.Z – local <tid>`. Versionen står under namnet uppe till vänster. Reglerna finns i `scripts/version/version.ts`. För en ny version: ändra `VERSION` och skriv gärna `docs/releases/vX.Y.0.md` i samma PR.

## Pull requests

PR-mallen frågar efter testissue, kravissue och om testerna skrevs först. Slå bara ihop med grön CI och med merge commit, inte squash, så att testordningen syns i historiken.

## AI-agenter

`CLAUDE.md` sammanfattar reglerna för agenter. Under `.claude/agents/` finns tre agenter som delar upp arbetet så att ordningen hålls: en som skriver testerna, en som implementerar utan att ändra testerna och en koordinator som granskar ordningen och grindarna.

---

## English

Pausljud is written test-first and following clean code principles. The rules apply to all code, whether written by a person or an AI agent. The gates in CI check most of them automatically.

### Getting started

```sh
npm ci
npm run dev        # dev server at http://127.0.0.1:5173
npm run check      # all fast gates, as in CI except the smoke test and mutations
```

The smoke test needs Playwright's Chromium the first time: `npx playwright install chromium`, then `npm run build && npm run smoke`.

### Way of working

- **Tests first.** No implementation starts before the tests for the requirement exist. Each requirement issue has a test issue that blocks it.
- **Red, green, refactor.** On the same branch, commit the tests first (red), then the implementation (green), and last any refactoring. The history shows the order.
- **One PR per feature** closes both the test issue and the requirement issue. `main` is always green and is deployed on every merge.
- **Test names start with the requirement issue number**, for example `#15 STOPP avbryter direkt i alla lägen`.
- **Test behaviour, not implementation.** Test names and test cases are never weakened to get green.
- **Pure logic without dependencies.** Spotify, storage, clock, keyboard, Wake Lock and network are reached through small injected interfaces. Tests use fakes from `src/test/`, never real services. Real network calls are blocked in the test environment.
- **No logic in components.** UI components show state and pass on events.
- **Small functions with clear names. No magic values.** Comments explain why, not what.
- **Language.** Code and identifiers in English. Comments, commit messages, PRs and issues in Swedish.
- **Texts.** Every visible text lives in `src/i18n/sv.ts` and `src/i18n/en.ts`. A new error code goes into `ERROR_CODES` in `src/spotify/errors.ts` and gets its text under the key `error.<code>`; a missing text is a build error.
- **Out of scope.** If you find something that does not fit the issue, open a new issue in the right milestone instead of growing the PR.

### Commits

- Tests: `Tester: … (röda)` with `Refs #<test issue>`. A `Tester:` commit never changes production code.
- Test-environment-only adjustments: their own `Tester:` commit before the implementation.
- Implementation: a descriptive subject with `Refs #<requirement issue>` or `Closes #<requirement issue>`.
- Pure refactoring: `Refaktorering: …`.
- A justified exception to the order: the line `TDD-undantag: <why>`.
- A temporary commit is removed with `git revert`, keeping the line `This reverts commit <sha>.`.

### Gates

The gates run in parallel jobs in `.github/workflows/pages.yml`, and the job **Ren kod och tester** is green only when all of them are. It must keep exactly that name, since it is the required check for `main`. Mutation testing only runs the tests in `src/spotify`, `src/audio` and `src/model`; in a PR each folder is its own job and must reach the floor on its own. See the Swedish table above for the full list: audit, TDD order (PRs only), formatting, lint, architecture, dead code, tests with coverage, accessibility, mutation testing (when core logic changes, and weekly on `main`), build, size budget and the smoke test. Coverage and mutation floors are raised as tests improve and never lowered.

A new gate must show that it stops an error: add a temporary violation that makes CI fail, link the red run in the PR description, and remove it with `git revert`.

**Required checks for `main`:** **Ren kod och tester**, plus CodeQL's **Analyze (javascript-typescript)** and **Analyze (actions)**.

**CI notes:** the repository uses SHA-256 object format, so `actions/checkout` must be v6 or later. Deployment to GitHub Pages waits for **Ren kod och tester**, including the smoke test.

### Versions and releases

Same model as Libell (#226). `VERSION` holds major.minor, or major.minor.patch for a patch. The first deploy of a version is the release `X.Y.0`, tagged `vX.Y.0` and published as a GitHub Release (notes from `docs/releases/vX.Y.0.md` when present). Every later merge is a candidate shown as `X.Y.0 – CR<PR>` and tagged `vX.Y.0-CR<PR>`. A local build shows `X.Y.Z – local <time>`. The version is shown under the name, top left. The rules live in `scripts/version/version.ts`.

### Pull requests

The PR template asks for the test issue, the requirement issue and whether the tests came first. Merge only with green CI and with a merge commit, not squash, so the test order stays visible in the history.

### AI agents

`CLAUDE.md` summarises the rules for agents. `.claude/agents/` holds three agents that split the work to keep the order: a test writer, an implementer that may not change tests, and a coordinator that reviews the order and the gates.
