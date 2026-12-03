# Jagten · fælles forside og fælles spørgsmål (FORSIDE-01)

> **Til Codex:** Læs afsnit 1–4, før du skriver kode. Udfør én opgave ad gangen (J0, J1 …). Visuel reference: `docs/jagten/reference/forside-mockup.html`, forslag A. Skriv én linje i `docs/jagten/CHANGELOG.md` pr. opgave, og afslut med en manuel testvejledning.

| | |
|---|---|
| Repo | `quiz-platform` (GitHub Pages) |
| Mappe | `docs/jagten/` i repo-roden. Planen gælder både GPS Jagten (roden) og Quizjagten (`quiz-jagten/`). |
| Dato | 3. december 2026 |
| Quizjagtens egen plan | `quiz-jagten/docs/quizjagten/PLAN.md`. Dens regler gælder stadig for alt i `quiz-jagten/`. |

---

## 0. Kort fortalt

1. **Ny fælles forside** i `index.html` under navnet **Jagten**. Øverst står overskriften og en film på 30 sekunder, der viser begge spil. Koden står som et lille felt i menuen. Under filmen står Quizjagten og GPS Jagten side om side som to døre. Derunder kommer spørgsmålsbanken og "Hvad passer til jer?".
2. **GPS Jagtens nuværende forside** flyttes uændret til `gps.html`.
3. **Quizjagten bliver ved med at være sin egen app.** Den beholder adressen og kræver ingen login, og spillene viser intet om GPS.
4. **Én spørgsmålsbank.** GPS-editoren får knappen "Hent fra spørgsmålsbanken", som læser Quizjagtens JSON-filer. Første version kræver ingen ændringer i databasen.
5. **Gratis og uden salg.** Ingen priser og ingen "køb". Der står "Gratis" tydeligt.

---

## 1. Udgangspunkt (kortlagt 3. december 2026)

| | Quizjagten | GPS Jagten |
|---|---|---|
| Adresse | `/quiz-jagten/` (egen PWA og egen `sw.js`, `quizjagten-shell-v99`) | `/` (`index.html`), `/play/quiz.html?t=…`, `/board/scoreboard.html`, `/app/…` (rod-`sw.js`: `jagten-v6`, `manifest.json` med scope `./`) |
| Login | Intet | Kundelogin, gratis i opstarten (`bestil.html`) |
| Spørgsmål | `questions.json`: 1.702 spørgsmål (mc 1.289 · fri 296 · sandt_falsk 117 · niveau 1–4 · 9 kategorier), 818 KB. `questions.en.json`, `timeline.json` med 37 kort | Kunden skriver opgaverne selv i `quiz.activities` (`type` mc/tekst/tal/foto/info, `question`, `options`, `points`, `media_url`, `approval`, `sort`) og `quiz.answer_keys` (`correct`, `tolerance`) |
| Database | Supabase, schema `public`, præfiks `qj_` | Samme Supabase-projekt, schema `quiz` |
| Deltagelse | Rumkode med 4 tegn eller QR | Link eller QR med en lang token pr. hold. Der er ingen kode at skrive. |

**Spørgsmålenes felter:** `id` (fx `his-0001`), `type`, `kategori`, `niveau`, `spoergsmaal`, `korrekt`, `forkerte[]`, `forklaring`, `status`, valgfrit `kilde`.
**Tidslinjekort:** `id` (fx `tl-0001`), `event`, `year`, `month`, `day`, `difficulty`, `category`, `explanation`, `source_url`, `status`.
**Kilder:** 1.058 egne, 571 fra psch.dk (kreditering kræves) og 73 fra The Trivia API (CC BY-NC 4.0, kun ikke-kommercielt).

---

## 2. Principper

1. **Quizjagten forbliver sit eget sjove spil.** Den får intet login og ingen GPS-reklame i spillene. Den eneste nye forbindelse er et lille link i Quizjagtens footer (J8).
2. **Forsiden er et overblik og ikke en salgsside.** Første skærm viser filmen og begge døre, og koden fylder kun et felt i menuen. Der er ingen priser.
3. **Intet link må gå i stykker.** Disse adresser står på printede QR-koder, er delt eller er installeret som app, og de må ikke ændres: `/quiz-jagten/`, `/play/quiz.html?t=`, `/board/scoreboard.html`, `/app/*`, `bestil.html`, `hjaelp.html`, `tjekliste.html`, `privatliv.html`, `vilkaar.html`, `databehandleraftale.html`.
4. **Én kilde til spørgsmålene.** Quizjagtens JSON-filer er kilden. GPS læser dem og kopierer dem ikke til en ny fil.
5. **Små skridt.** Hver opgave kan udgives alene og laves om bagefter.
6. **Database:** kun additive migrationer i `supabase/migrations/` med tidsstempel-version, RLS, ingen `DROP` og ingen omdøbning. Vis SQL'en, før den køres.
7. **Service workers:** når en cachet fil ændres eller tilføjes, øg versionen (rod: `jagten-v6` → `v7`; Quizjagten efter PLAN.md).

---

## 3. Forsiden (forslag A · "To døre")

### 3.1 Opbygning fra toppen

1. **Menu:** logo "Jagten" · Quiz · GPS-løb · Begge dele · Hjælp. Til højre står "Har du en kode?", et kodefelt med fire tegn, "Deltag" og "Log ind".
2. **Hero, venstre:** etiketten "Gratis · Ingen app · 1.702 spørgsmål", overskriften "Quiz i stuen. / Jagt i byen." (58 px, anden linje i guld), teksten "Saml selskabet om en quiz på tv'et, eller send holdene rundt i byen med mobilen. Vælg det ene, det andet – eller begge dele.", knapperne "Start et spil" og "Byg et GPS-løb" og under dem linjen "Eller begge? Se hvordan I kombinerer dem ↓".
3. **Hero, højre: filmen.** 720 × 405 px, afrundede hjørner, en tynd statuslinje i guld nederst og et lille ikon for "uden lyd" øverst til højre (se J2).
4. **Overskrift over dørene:** "Vælg det ene, det andet – eller begge" ("eller begge" i guld) og "Brug dem hver for sig, eller kombinér dem til en hel dag."
5. **To døre side om side**, med samme højde og knapperne på linje i bunden. Et gult plus-mærke står mellem dørene og peger ned på kortet "Begge dele":
   - **Quizjagten** · "Inde · spil med det samme" · "Quiz på tv'et, hvor alle svarer på deres egen mobil. Eller spil alene og to sammen." Seks spilformer som klikbare rækker: Live-quiz, Tidslinjen (NY), Alene, To spillere, Lav din egen quiz, Læs op. Knapperne er "Start et spil" og "☀ Dagens quiz", med "Uden login" ude til højre.
   - **GPS Jagten** · "Ude · lav et løb" · "Sæt poster på kortet. Holdene går rundt med mobilen, og opgaven åbner, når de står ved posten." Seks funktioner (ikke klikbare): Poster med et klik, Live scoreboard, Foto-jagt, Spørgsmål fra banken (NY), Nødkode, Syv stilarter. Knapperne er "Byg et GPS-løb" og "Sådan virker det", med "Gratis login i opstarten" ude til højre.
6. **Begge dele** (`id="begge"`): etiketten "Begge dele", overskriften "Brug dem sammen." og teksten "Start med et GPS-løb i byen, og slut af med en quiz på tv'et – til firmadagen, jubilæet eller sommerfesten. Spørgsmålene kommer fra samme bank." Til højre et eksempel på en dag i tre trin: Eftermiddag · GPS-løb i byen → Bagefter · Vinderen afsløres → Aften · Quiz på tv'et. Under det står emnerne som chips og en kildelinje i småt. Linket "Sådan kombinerer I dem →".
7. **Hvad passer til jer?** Fire kort: Fest eller familieaften (Quizjagten) · Alene eller to (Quizjagten) · Forening, skole eller byvandring (GPS Jagten) · Firmadag eller jubilæum: "Begge dele: GPS-løb om eftermiddagen, quiz på tv'et om aftenen." (begge mærker). Kortene linker til den rigtige spilform.
8. **Footer:** fire kolonner (Jagten · Quizjagten · GPS Jagten · Om) og kildelinjen fra Quizjagten.

**Mobil (390 px):** menuen har en gul knap "Kode", der åbner et ark nedefra med de fire felter, "Deltag" og "Scan QR-kode". "Log ind" flyttes ind i menuen. Overskriften er 34 px på to linjer, og filmen står lige under den i fuld bredde. Overskriften "Vælg det ene, det andet – eller begge" står over dørene. Dørene står under hinanden med ordet "ELLER" imellem og "ELLER BEGGE" før kortet "Begge dele". Quizjagten-døren viser kun tre rækker (Live-quiz, Tidslinjen, Alene eller to).

### 3.2 Hvor knapperne fører hen

| Element | Mål |
|---|---|
| Kodefelt → Deltag (mobil: arket) | Quizjagtens deltag-adresse med koden (J0 finder parameteren; sandsynligvis `quiz-jagten/?kode=XXXX`) |
| Scan QR-kode | Quizjagtens QR-scanner, hvis den kan genbruges, ellers en adresse der åbner den (J0) |
| Live-quiz, Tidslinjen, Alene, To spillere, Lav din egen quiz, Læs op, Dagens quiz | Direkte ind i spilformen i Quizjagten. J0 laver tabellen over adresser. Findes der ingen direkte adresse, bruges `quiz-jagten/`. |
| Start et spil | `quiz-jagten/` |
| Byg et GPS-løb · Log ind | `app/login.html` (har allerede link til bestilling) |
| Filmen i toppen | `assets/jagten-forside.mp4` med en plakat (`assets/jagten-forside.jpg`). Filen lægges ind af Rasmus. |
| Sådan virker det (GPS-døren) | `gps.html#hvordan`. GPS-filmen (`assets/gps-jagten-demo.mp4`) kan stå dér. |
| GPS-løb (menu) · Om GPS-løb (footer) | `gps.html` |
| Begge dele (menu) · "Se hvordan I kombinerer dem ↓" | `#begge` på forsiden |
| Sådan kombinerer I dem → | `hjaelp.html#begge-dele`: et nyt kort afsnit i hjælpen (J2) med et eksempel på en dag og tips til at bruge de samme hold begge steder |
| Emne-chips i "Begge dele" | Quizjagtens træning med det emne (J0), ellers `quiz-jagten/` |

### 3.3 Udseende

- Samme stil som begge sider i dag: `--nat #0d0f14`, `--guld #e8c84a`, kort på `#161a22` og tekst i `#f0eeea`.
- **Syne** kun til logo og overskrifter fra 24 px. Alt andet og alle tal er **Inter** (tal med `tabular-nums`).
- Mærker: en blå prik står for Quizjagten og en grøn prik for GPS Jagten. Det er de eneste ekstra farver.
- Billederne på dørene tegnes med HTML/CSS/SVG som i mockup'en (tv med svarknapper, kort med rute). Der bruges ingen skærmbilleder.
- Skrifter fra repoets egen `fonts/` og ingen eksterne kald (som GPS-siden i dag).

### 3.4 Tallene må ikke blive forældede

Forsiden må ikke hente `questions.json`, fordi filen er 818 KB. Brug i stedet en lille fil med tal (J3).

---

## 4. Spørgsmål i GPS: sådan oversættes de

| Quizjagten | GPS-opgave | Felter |
|---|---|---|
| `mc` | `mc` | `options` = `korrekt` + 3 × `forkerte`, blandet · `answer_keys.correct` = `korrekt` |
| `sandt_falsk` | `mc` med to svar | `options` = `["Sandt", "Falsk"]` · `correct` = `korrekt`. Virker to svar ikke i editor eller spillerside, så finder J0 ud af det. |
| `fri` | `tekst` | `correct` = `[korrekt]` som liste, så et komma i svaret ikke deler det op. J0 tjekker, hvordan spillersiden sammenligner tekstsvar (store/små bogstaver, mellemrum). |
| tidslinjekort | `tal` | `question` = `"Gæt årstallet: " + event` · `correct` = `year` · `tolerance` = værdien fra modalen (standard 10) |
| `forklaring` / `explanation` | (J6) | Gemmes i `answer_keys`, ikke i `activities` (se J6) |
| `niveau` 1–4 | filter | Gemmes ikke |
| `kilde` | (J6) | Kreditering, se J6 og J7 |

`points` er værdien fra modalen (standard: editorens normale standard). `media_url` og `approval` er `null` eller standarden.

---

## 5. Opgaver

### J0 · Kortlægning (ingen kodeændringer)

Skriv `docs/jagten/NOTES.md` med:
- Quizjagtens adresser for hver spilform (parametrene `kode`, `rum`, `vaert`, `duel`, `mod`, `egen` og andre fra `app.js`), og hvordan "Har du en kode?" og "Scan QR-kode" virker i dag.
- Alle steder i rodens filer, der linker til `index.html` eller `./`, og hvad de mener: "GPS-forsiden" eller "forsiden".
- Rod-`sw.js` og `manifest.json`: filliste, cache-version, `start_url`.
- GPS-editoren: hvor opgaver gemmes (indsæt og opdater i `activities` og `answer_keys`), standardpoint, og om `mc` virker med 2 svarmuligheder.
- Spillersiden og svartjek: hvilken RPC eller funktion tjekker et svar, hvad den returnerer, og hvordan `tekst` og `tal` sammenlignes.
- Om en spiller kan læse `quiz.activities` før svaret (RLS). Det afgør, hvor forklaringen må ligge.

### J1 · Flyt GPS-forsiden til `gps.html`

- Kopiér `index.html` til `gps.html` uden ændringer i indholdet. Ret kun `canonical`, `og:url` og titlen, hvis de peger på roden.
- Tilføj afsnittet `#banken` på `gps.html`: "Brug færdige spørgsmål" med 3 linjer om spørgsmålsbanken og et billede af modalen (fra J5, eller et midlertidigt kort).
- Links i rodens sider, der betyder "GPS-forsiden" (logo på `bestil.html`, `hjaelp.html` og lignende) → `gps.html`. Links, der betyder "forsiden", bliver ved med at pege på `index.html`.
- `sw.js`: tilføj `gps.html`, og øg versionen til `jagten-v7`. `manifest.json`: navnet bliver "Jagten", og `start_url` beholdes.
- **Test:** alle links i rodens sider virker. `play/quiz.html?t=…` og `board/scoreboard.html` virker uændret.

### J2 · Den fælles forside `index.html`

- Byg forslag A efter afsnit 3 og mockup'en (desktop og mobil). Lav nye filer: `css/forside.css` og `js/forside.js`.
- Titel: "Jagten – quiz og GPS-løb på dansk". Meta description: "Gratis quiz til tv og mobil, og GPS-løb med poster i byen. Ingen app." Tilføj `og:`-felter.
- **Filmen i toppen:** `<video autoplay muted loop playsinline preload="metadata" poster="assets/jagten-forside.jpg">` med `assets/jagten-forside.mp4`. Med `prefers-reduced-motion` starter den ikke af sig selv: plakaten vises med en afspil-knap. Et klik på filmen pauser og starter den. Findes filen ikke, vises plakaten eller en tom ramme i samme størrelse, så layoutet ikke hopper. Filen bør være 720p og under 5 MB.
- Tilgængelighed: rigtige `<a>`/`<button>`, synligt fokus, `aria-label` på kodefelterne, kontrast mindst 4.5:1.
- **Test:** 1440, 1024, 768 og 390 px. Ingen vandret scroll. Lighthouse Accessibility ≥ 95.

### J3 · Tal til forsiden

- `quiz-jagten/tools/bank-stats.mjs` skriver `quiz-jagten/bank-stats.json`: `{ total, byCategory, byType, byLevel, timeline, updated }`. Kun spørgsmål med `status: "godkendt"` og kort med `status: "live"` tælles.
- Forsiden henter `quiz-jagten/bank-stats.json` og skriver tallene ind (formateret som `1.702`). Fejler hentningen, står de faste tal fra HTML'en.
- Tilføj kørsel af scriptet til Quizjagtens arbejdsgang for nye spørgsmål (README eller eksisterende tools).
- **Test:** ret et tal i en kopi af JSON'en lokalt, og se, at forsiden følger med.

### J4 · Koden i menuen

- **Computer:** ét felt med plads til fire tegn i menuen og knappen "Deltag". Bogstaver bliver automatisk store, og Enter er det samme som "Deltag".
- **Mobil:** knappen "Kode" i menuen åbner et ark nedefra med fire felter, "Deltag" og "Scan QR-kode". Indsat tekst fordeles på felterne, og Backspace går tilbage. Esc, et træk nedad eller et klik udenfor lukker arket.
- 4 tegn → Quizjagtens deltag-adresse fra J0. Andet antal tegn giver beskeden: "Koden har fire tegn. Til et GPS-løb scanner I QR-koden på holdkortet."
- "Scan QR-kode" bruger løsningen fra J0.
- **Senere (ikke nu):** korte GPS-holdkoder med 6 tegn, så kodeboksen også virker til GPS. Det kræver en additiv kolonne i `quiz.teams` og en RPC.

### J5 · "Hent fra spørgsmålsbanken" i GPS-editoren

- I trin 3, Opgaver: ny knap pr. post ved siden af "Tilføj opgave". Modal som i mockup'en, i editorens lyse stil (`--accent #6c63ff`).
- Første gang modalen åbnes, hentes `../quiz-jagten/questions.json` og `../quiz-jagten/timeline.json`. De gemmes i hukommelsen for resten af besøget.
- Filtre: søgefelt, emne (med antal), niveau 1–4 og type (Multiple choice, Sandt/falsk, Fri tekst, Årstal). Liste med afkrydsning. Spørgsmål, der allerede er brugt i løbet (samme tekst), er markeret "Brugt" og kan ikke vælges.
- I bunden: antal valgt, point pr. opgave, tolerance for årstal (vises kun, når der er valgt årstal), samt knapperne **"Tilføj X til Post N"** og **"Fyld alle poster tilfældigt"**. Den sidste lægger ét tilfældigt spørgsmål fra filtret på hver post uden opgaver, efter en bekræftelse: "Læg ét spørgsmål på 6 poster uden opgaver?"
- **Ingen ny gemmekode:** flyt den nuværende gemning til én funktion, fx `createActivity(stopId, activity, answerKey)`, som både den manuelle formular og banken bruger.
- Oversæt efter afsnit 4.
- **Test:** tilføj én af hver type, og spil dem på `play/quiz.html` med et testhold: rigtigt svar, forkert svar og årstal inden for og uden for tolerancen.

### J6 · Forklaring efter svaret

- Migration (additiv): `alter table quiz.answer_keys add column if not exists explanation text;` og `alter table quiz.activities add column if not exists source_ref text;` (fx `qj:his-0001`, `qj:tl-0001`).
- **Forklaringen ligger i `answer_keys`, ikke i `activities`,** fordi den ofte afslører svaret, og spillerne kan læse `activities` (J0 bekræfter det). Funktionen, der tjekker svaret (J0), returnerer også `explanation`, og spillersiden viser den i resultatboksen under "Korrekt!" eller "Forkert".
- J5 udfylder `explanation` fra `forklaring`/`explanation` og `source_ref` fra id'et.
- Editoren viser og redigerer forklaringen på alle opgaver, også dem man selv har skrevet.

### J7 · Kreditering og licens

- Bruger et løb spørgsmål fra psch.dk eller The Trivia API (ses på `source_ref` + bankens `kilde`), viser spillersidens hjælp/footer og resultatsiden den samme kildelinje som Quizjagten.
- Konstant i editorens konfiguration: `BANK_TILLAD_NC = true`. Sættes den til `false`, skjules spørgsmål med licensen CC BY-NC 4.0 i modalen. Det bruges, hvis GPS Jagten en dag bliver betalt. Vilkårene for psch.dk skal undersøges før enhver betalt brug.

### J8 · Et lille link fra Quizjagten

- Kun i Quizjagtens footer og menu, aldrig i et spil: "Jagten · også GPS-løb" → `../index.html`. Følg Quizjagtens PLAN.md (service worker-version osv.).

### Senere (idé, ikke nu)

**Quiz-finale:** når et GPS-løb er slut, kan scoreboardet starte en Quizjagten-runde på storskærmen med de samme hold. Det er "dagen i tre akter" fra tidligere.

---

## 6. Rækkefølge og første prompts

Rækkefølge: **J0 → J1 + J2 (samme udgivelse) → J3 → J4 → J5 → J6 → J7 → J8**.

Første prompt:

```
Læs docs/jagten/FORSIDE-01.md (afsnit 1–4) og udfør J0.
Skriv resultatet i docs/jagten/NOTES.md. Ændr ingen kode.
```

Næste prompt:

```
Udfør J1 og J2 fra docs/jagten/FORSIDE-01.md.
Brug docs/jagten/reference/forside-mockup.html (forslag A, desktop og mobil) som visuel reference og docs/jagten/NOTES.md for adresser.
Skriv en linje i docs/jagten/CHANGELOG.md, og beskriv, hvordan jeg tester det manuelt.
```

## 7. Status

- [x] J0 Kortlægning
- [x] J1 GPS-forsiden → gps.html
- [x] J2 Fælles forside
- [ ] J3 Tal til forsiden
- [ ] J4 Kodeboksen
- [ ] J5 Spørgsmålsbanken i GPS-editoren
- [ ] J6 Forklaring efter svaret
- [ ] J7 Kreditering og licens
- [ ] J8 Link fra Quizjagten
