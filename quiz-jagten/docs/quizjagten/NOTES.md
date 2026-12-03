# F0.1 – Kortlægning af Quizjagten

Kortlægningen er udført uden ændringer i appens kode. Planpakken var allerede pakket ud i `quiz-jagten/docs/quizjagten/`, som vist på skærmbilledet. Det er Quizjagtens appmappe under det samlede `quiz-platform`-repo; planens `docs/quizjagten/...`-stier skal derfor læses relativt til `quiz-jagten/`.

## Mappestruktur og indgangsfiler

- Repo-roden indeholder også GPS Jagten, dens `index.html`, `sw.js`, `board/` og Supabase-projekt. Quizjagten ligger som selvstændig statisk PWA i `quiz-jagten/`.
- `quiz-jagten/index.html` indlæser `config.js`, `app.js`, `style.css` og lokale skrifttyper. Der er ingen bundler eller `package.json`; appen er vanilla HTML/CSS/JS.
- `quiz-jagten/app.js` indeholder UI, spiltilstande, spørgsmålspulje, scoring, Supabase-klient og live-vært/-deltager-flow.
- `quiz-jagten/scoreboard.html` er canvas-scoreboardet, indlejret i appen via iframe. `board/scoreboard.html` i repo-roden tilhører den øvrige GPS Jagten-app.
- Spørgsmålene er lokale JSON-filer: `questions.json` og `questions.en.json`, begge med 1.702 poster. `config.js` indeholder klientkonfiguration; nøgleværdier er ikke kopieret ind i disse noter.
- Planens prototyper og data ligger under `quiz-jagten/docs/quizjagten/{reference,data}/`. CSV'en har 37 tidslinjekort, heraf 3 startkort; alle står som `draft`, og ingen har en `source_url` endnu.

## Spilformer og placering i koden

- Forside og routing: `home()` i `app.js`.
- Dagens quiz: `dagens()`, `dailyQuestions()`, `dagResultat()`.
- Træning: `traening()` og de fælles opsætnings-/spørgsmålsfunktioner.
- Survival: `survival()`.
- Spørg løs: `spoergSetup()` og `spoergPlay()`.
- Duel på én telefon: `duelSetup()`, `duelPlay()`.
- Udfordr en ven: `udfordrSetup()`, `playChallenge()`, `receiveChallenge()` og `compareView()`.
- Quizmaster: `quizmasterSetup()` og `quizmasterPlay()`.
- Live på storskærm: `liveHostSetup()` og `liveHost()`.
- Deltagerflow: `liveJoin()`, `scanLiveQr()` og `livePlayer()`.
- Spørgsmålsvalg, historik og sværhedsfordeling ligger samlet omkring `pick()`, `pickMixed()` og `pickSet()`.

## Supabase: tabeller, views, RPC, RLS og realtime

Quizjagtens aktuelle statistik-/fejlmeldings-setup står i `quiz-jagten/supabase.sql`:

- `public.question_stats` og `public.question_reports`, begge med RLS slået til og uden direkte klientadgang.
- RPC-funktionerne `public.log_answers(answers jsonb)` og `public.report_question(...)` er `security definer` og har begrænset inputvalidering.
- Viewet `public.question_quality` beregner svarprocenter og foreslået sværhedsgrad. README beskriver, hvordan ejer kan slå resultater og fejlmeldinger op.

Livequizzen bruger Supabase Realtime gennem `supabase-js` fra jsDelivr. Værten opretter en kanal `quiz-<4-tegns-kode>` og sender spiltilstand som broadcast. Deltagere sender svar; presence viser, hvem der er tilsluttet. Værten beregner point og holder spillere, svar og spiltilstand i hukommelsen. Der findes ikke en `rooms`- eller `room_players`-tabel for Quizjagten, ingen gemt versioneret room-state og ingen fuld snapshot-/sync-request-protokol. `hello` får værten til at sende den aktuelle offentlige tilstand, men værten kan ikke gendanne spillet efter genindlæsning.

Repoets `supabase/migrations/` indeholder migrations til GPS Jagten i schemaet `quiz` og peger på samme Supabase-projekt som Quizjagtens klientkonfiguration. Quizjagtens statistik bruger derimod `public`-schemaet. Ved nye Quizjagt-DB-ændringer skal migrationerne lægges i den eksisterende mappe og afgrænses til de relevante `public`-objekter. Der findes allerede to migrationsfiler med versionspræfikset `002`; brug en ny entydig, tidsstempelbaseret version til kommende ændringer, og følg planens additive/RLS-regler.

## Service worker og cache

`quiz-jagten/sw.js` registreres fra appens `init()`. Den aktuelle shell-cache hedder `quizjagten-shell-v27`; ved aktivering slettes ældre caches med præfikset `quizjagten-`. Navigation forsøger netværk først og falder tilbage til cache. Øvrige lokale assets bruger cache først. Spørgsmåls-JSON hentes netværk-først og gemmes efter et vellykket svar, med cache som offline-fallback. `questions.json` er i shell-listen; engelsk JSON caches, når den er hentet. Ved ændringer af cachede appfiler skal cacheversionen øges.

## Styles og komponenter

- Primære styles ligger i `quiz-jagten/style.css`; der findes ikke en separat tokens-fil.
- `:root` har allerede farvetokens, bl.a. `--nat`, `--tavle`, `--papir`, `--guld`, statusfarver, kanter og `--font`.
- Typografi er lokal: Inter til brødtekst og Syne til overskrifter (`fonts/fonts.css`).
- Genbrugelige klasser omfatter `.screen`, `.top`, `.btn`, `.mode`, `.tile`, `.qmeta`, `.board`, `.teams` samt live-/scoreboard-layouts.
- Der er responsive regler og fokusmarkeringer. `prefers-reduced-motion` slår CSS-overgange fra, men canvas-/JavaScript-animationer har ikke en samlet reduceret-bevægelse-indstilling endnu.

## Eksisterende tests

- `quiz-jagten/tools/check-project.mjs` validerer spørgsmål, oversættelser og syntaks i app/scoreboard.
- Playwright-multiklienttesten ligger isoleret i `quiz-jagten/tests/`; appens runtime har fortsat ingen `package.json`.
- `quiz-jagten/README.md` dokumenterer manuel lokal kørsel via en HTTP-server.

### Kør live-testen (F1.5)

1. Kontrollér, at `quiz-jagten/config.js` har Supabase Project URL og en publishable/anon public key, og at Realtime er aktiveret. Brug aldrig en service-role- eller secret key.
2. Fra `quiz-jagten/tests/` køres `npm ci`, derefter `npx playwright install chromium` én gang.
3. Kør `npx playwright test` fra samme mappe. Playwright starter selv HTTP-serveren på `127.0.0.1:8000`.
4. Testen opretter et midlertidigt rum med seks isolerede spillere, genindlæser en telefon og værten, spiller alle fem tilgængelige runder og sammenligner slutstillingen på vært og telefoner.

Svarstatistik-RPC'en afbrydes i testkonteksterne, så testbesvarelser ikke ændrer produktionsstatistikken. Selve live-kanalen bruger det konfigurerede Supabase-projekt; rum og deltagere ligger ikke i databasen.

### Supabase Realtime-kapacitet (F1.6)

Supabases officielle grænser tjekket 2026-11-28: Free-planen har 200 samtidige Realtime-forbindelser og 100 beskeder pr. sekund; Pro/Team har 500 forbindelser inkluderet og 500 beskeder pr. sekund. Pro uden spend cap kan have en højere, support-/projektkonfigureret grænse. Se [Realtime limits](https://supabase.com/docs/guides/realtime/limits) og [Realtime pricing](https://supabase.com/docs/guides/realtime/pricing). Grænserne gælder projektet, og det faktiske abonnement/forbrug skal kontrolleres i Supabase-dashboardet.

Quizjagtens loft på 50 spillere betyder højst 51 forbindelser for ét fuldt rum (vært + deltagere). På Free-planen er tre fulde rum teoretisk 153 forbindelser; det er ikke en driftsgaranti, fordi projektet deles med GPS Jagten og eventuelle andre klienter. Hold øje med projektets Realtime-forbrug, og sæt loftet ét sted i `app.js` (`MAX_LIVE_PLAYERS`).

## Afvigelser fra planen og tilpasninger

1. Planens mappestruktur er et forslag. Den nuværende app er en klassisk `app.js` uden ES-moduler. Moduler kan indføres gradvist uden et build-trin; undgå en stor omskrivning af alle spil på én gang.
2. Repoet indeholder både GPS Jagten og Quizjagten. Planens `docs/quizjagten/` ligger under Quizjagtens projektmappe, som skærmbilledet viser. Repoets fælles migrationsmappe og `board/` må ikke forveksles med Quizjagtens `supabase.sql` og `scoreboard.html`.
3. Planens varige rum, spilleridentiteter, reconnect og værtsgenoptagelse kræver ny, additiv database-/RPC-funktionalitet. Det findes ikke i den nuværende broadcast-/presence-løsning. Brug unikke migrationsversioner, RLS på nye tabeller og rollback-kommentarer; slet eller omdøb ikke eksisterende data.
4. De 37 tidslinjekort er kun udkast uden kilder. De skal gennemgås og have kildehenvisninger via editor-/reviewflow, før status ændres til live.
5. UI-tekster lokaliseres i dag primært gennem `UI_EN`-opslag i `app.js`, mens den nye plan kræver dansk UI. Nye flows bør tilføje komplette tekster for de understøttede sprog og undgå tekstnøgler, der fejler ved tegnsætning/æøå.
6. Den nuværende animationstilgængelighed dækker kun CSS-overgange. Nye storskærms-/scoreboard-effekter skal også kunne reduceres eller slås fra i JavaScript.
7. **F3.4-kvalitetskø:** Version 1 importerer CSV-eksporten fra `public.question_quality`; der er ingen direkte browseradgang til viewet og ingen databaseændringer. Viewet tæller fejlmeldinger samlet, så det kan ikke skelne åbne/lukkede rapporter. `question_stats` gemmer kun samlet antal svar og rigtige svar, ikke hvilken forkert svarmulighed der blev valgt. Køen viser derfor samlede fejlmeldinger og lav svarprocent, mens “gennemgået” huskes lokalt i editoren; distraktor-analyse kræver en fremtidig additiv statistikændring.

## Anbefalet rækkefølge

Følg planens faser, men begynd F1 med en konkret besked-/room-state-protokol og entydige migrationsversioner. Byg derefter editorens kildekrav og validering, før tidslinjekort publiceres. Genbrug eksisterende farvetokens, fonte, spilopsætning, QR-/rumflow og scoreboard, og port referenceprototypernes logik frem for demo-UI.

### User quiz moderation (F8.3)

When a quiz reaches three unique device reports, its status changes to hidden and public playback is disabled. Review the reports in the Supabase Table Editor (qj_custom_quiz_reports) and the corresponding quiz in qj_custom_quizzes; after review, set status to live to restore it or removed to keep it unavailable. Direct client table access remains disabled by RLS.

### T1 – anonym brugsstatistik

`qj_events` indeholder kun eventtype, spiltype, tidspunkt og en valideret liste af små, ikke-identificerende egenskaber. Tabellen har RLS uden policies og ingen direkte klientrettigheder. Klienten skriver via `qj_log_event`; `qj_get_event_summary` returnerer kun samlede tal for højst 90 dage. Rækker ældre end 180 dage fjernes ved nye indsendelser. `stats.html` viser aggregerede totaler. Ingen navne, svar, cookies eller spiller-/session-id’er sendes. Supabase kan stadig behandle almindelige forbindelsesmetadata ved API-kald; privatlivsteksten skal oplyse om telemetrien.

### T2 – fejllogning

`qj_client_errors` accepterer kun fejl via `qj_log_error`; direkte tabeladgang er lukket med RLS. Klienten fjerner query/hash fra URL’er, redigerer e-mails, JWT-/hex-tokenværdier og token-lignende parametre fra fejltekst/stack, forkorter browserdata til navn + hovedversion og logger højst 20 unikke fejl pr. fanebladssession. Serveren begrænser længder og URL-felter og rydder rækker ældre end 30 dage ved nye indsendelser. Slå logningen fra med `LOG_CLIENT_ERRORS: false`. Smokehændelsen er slettet efter testen. Supabase kan behandle forbindelsesmetadata; nævn også fejltelemetri i privatlivsteksten.

### T3 – lokal persondata og privatlivstekst

Spillernavne i `navn`, `spoerg-sidst`, `duel-sidst` og `qm-hold` gemmes som tidsstemplede poster; ældre format slettes ved opstart. `qj-player-<kode>` indeholder navn, rumkode og spiller-id og får samme 12-timers udløb. Værtsresume (`qj-host-*`) havde allerede `savedAt` og 12 timers udløb. Udløbne poster ryddes ved appstart og hvert minut, mens appen er åben. Ingen spillerkonti eller tredjeparters annonce-/trackingpixels er indført. Footeren oplyser, at Supabase bruges til aggregeret statistik og tekniske fejl; Supabases forbindelsesmetadata skal stadig fremgå af privatlivsinformationen.

### T4 – offline

Service workeren cachelagrer app-skallen og `questions.json` ved første onlinebesøg; øvrige sprog-/spørgsmålsfiler caches efter første hentning. `tests/offline.spec.js` loader appen online, venter på aktiv service worker, slår netværket fra og bekræfter, at både Dagens quiz og Træning åbner et spørgsmål. Der vises nu “Ny version – genindlæs” (engelsk ved engelsk UI), når en nyere service worker overtager. Testen simulerer offline i Chromium; kontrollér også gerne flytilstand på en fysisk telefon efter første onlinebesøg.

### T5 – Lighthouse og PWA-kontrol

Målt 2026-11-29 med Lighthouse 13.6.0, desktop preset: den publicerede forside fik tilgængelighed 100/100. Scoreboard fik først 94 på den publicerede side på grund af `landmark-one-main`; efter `<main>`-landmark fik den lokale version 100. Den endelige udgivelses live-scoreboard blev ikke målt igen med Lighthouse. Lighthouse fjernede PWA-kategorien i v12; den kan derfor ikke længere have en PWA-score. Se [Lighthouse v12-fjernelsen af PWA-kategorien](https://github.com/GoogleChrome/lighthouse/issues/15535) og [Chromes PWA/installability-vejledning](https://developer.chrome.com/docs/lighthouse/pwa/installable-manifest). PWA-delen kontrolleres separat: manifest med `start_url`, `standalone` og 192×192/512×512 PNG-ikoner, service worker samt bestået `tests/offline.spec.js`.

### T6 – versionering

Foderen viser `v0.9.0` fra `config.js`; klientfejlloggen bruger samme værdi. Service-worker-shellen er v66. Ved næste udgivelse skal `APP_VERSION`, changelog og shell-cache opdateres sammen.

### F5.4 – spilleaftenplanlægger

Værten kan slå planen til i opsætningen af et live-rum, vælge 20/45/90 minutter og vælge Quiz og/eller Tidslinjen (Tidslinjen kan kun vælges, når kortene er klar). Tiden starter, når værten starter første spil. Efter afslutning af hvert spil foreslås næste spil i den valgte blanding, og spillerne bliver i rummet. Planen ligger i værtens eksisterende genoptagelsesdata; ved udløb kan aftenen afsluttes eller frivilligt fortsættes. Brugerquizker understøttes ikke af planen. F8.4 er lukket som bevidst beslutning om fortsat gratis drift, uden betalingsintegration.
### UI-review-02 audit (2026-12-02)

- The claim that U4/U5/U7 exist only in demos was incorrect: `tv.html` + `js/tv-display.js` already render the live Timeline TV question, reveal, lobby, and rules. The host controller in `app.js` remains simpler; `demo-mode.js` still duplicates layouts.
- Added `js/local-transport.js` for `?dev=1&transport=local` (or localhost) across host, player, and TV. It preserves the existing broadcast/presence message contract and requires no schema changes. The W0 `tools/e2e.mjs` runner is not implemented yet.
- Local transport now exchanges presence state through BroadcastChannel as well as local storage, so isolated Playwright contexts can represent separate devices without Supabase. The multi-round e2e test saves its screenshots under unique `tools/screens/out/e2e/run-*` folders.
- `tv.html` now dynamically loads Supabase and QR scripts only when needed. The live Supabase path is retained as a fallback; local TV tests no longer wait for unused CDN scripts.
- Fixed phone year formatting so year identifiers never get thousands separators. Timeline ranking now uses points and cumulative year error only; response speed no longer breaks ties.
- The new UI-REVIEW-02 and updated mockup are canonical under `docs/quizjagten/`. `SHORT_URL` remains unset because the short-domain repository is not configured in this checkout; current room links use the real app path.
