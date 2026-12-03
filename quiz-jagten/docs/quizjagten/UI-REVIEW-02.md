# Quizjagten · UI-review 02

**Dato:** 2. december 2026
**Hvad er testet:** live-siden (v0.11.0 efter U0–U8) i den indbyggede browser:
- forsiden i 1440 og 390 px
- alle demoer i 1920×1080 og 390×844
- **to rigtige testspil** (Tidslinjen og quiz) med vært på storskærm og én spiller på telefon

**Mockup:** `reference/ui-v2-mockup.html`. Afsnit A–F er som før. Afsnit **G (quiz på storskærm)** er nyt.
**Hører til:** `UI-REVIEW-01.md`. Fællesreglerne i afsnit 2 og arbejdsgangen i afsnit 0 gælder stadig.

---

## 0. Det vigtigste: demo og rigtigt spil skal bruge samme visning

**Rettelse efter kontrol af repoet:** Påstanden om at U4–U7 kun findes i demoen var forkert. `tv.html` og `js/tv-display.js` viser allerede den nye rigtige TV-lobby, Tidslinje-regelside, spørgsmål og afsløring. Det gælder TV-skærmen, ikke værtsvisningen på telefonen/computeren: `app.js` bruger stadig en enklere separat værtsvisning til Tidslinjen. Quiz på TV går gennem scoreboard-iframe.

Demoerne har fortsat deres egen HTML i `demo-mode.js` med `dm-*`-klasser. Det betyder, at demoernes skærmbilleder ikke i sig selv beviser, at TV- eller værtskoden virker:

- **Værtsvisningen:** stadig en enklere punktliste, kompakt tidslinje og afsløring med pointtavle.
- **Demoerne:** separate kopier af lobby, regler, spørgsmål og afsløring; de kan glide væk fra den faktiske TV-visning.

Telefonskærmene (U2, U3) og forsiden (U8) er ægte og virker i rigtige spil.

**Årsag:** U0 byggede demoerne som separate preview-komponenter. W1 skal derfor koble fixture-data til de eksisterende rigtige renderfunktioner og gøre forskellen mellem TV, vært og telefon tydelig. W0 skal etablere en lokal transport og ende-til-ende-test uden Supabase.

**Status efter seneste gennemgang (3. december 2026):** `tools/e2e.mjs` kører nu den lokale Playwright-test med vært, TV og to telefoner. TV-fixtures bruger den rigtige `tv-display.js`-renderer, og quiz-fixtures bruger scoreboard-iframe-rendereren. Den gamle duplikerede TV-markup og forsidefixture er fjernet fra `demo-mode.js`; forsidebilleder tages nu af den rigtige app. Telefonens lobby viser spillerfigur, spilnavn, runder og deltagerantal på begge sprog, og e2e kontrollerer én og to spillere. Lobbyadressen kan brydes ved skråstreger, og tilmeldingssidens overskrift virker på begge sprog. Telefon-fixtures og værtens Tidslinje-visning bruger fortsat særskilt markup; derfor er W1 stadig åben. Quiz-TV-afsløringen viser nu svarfordeling, bjælker og forklaring uden banner-overlap. TV-introens nedtælling er nu stor og centreret med demo- og skærmbilledkontrol. W4 er fortsat åben for spørgsmål-/svartypografi, pointvisning og kontrolbjælke. De øvrige W2- og W3-punkter er ikke færdige.

---

## 1. Status pr. opgave fra review 01

| Opgave | Rigtigt spil | Bemærkning |
|---|---|---|
| U0 demo og skærmbilleder | ✓ | Demoerne er dog en kopi og ikke appen. Se W1. |
| U1 variation | ✓ | Startkortene varierer (testet: 1849, 1915, 2000). 36 kort klar. |
| U2 placér og gæt | ✓ | Årstal bruger `formatYear`; telefonskærmens spilbjælke er sticky med dækkende baggrund. |
| U3 resultat på telefon | ✓ | Resultattopbjælken er sticky og læsbar ved scroll. |
| U4 tv-spørgsmål | ✓ TV | Livevisning og TV-demo bruger `tv-display.js`; værtens Timeline-visning er fortsat enklere. |
| U5 tv-afsløring | ✓ TV | Livevisning og TV-demo bruger `tv-display.js`; værtens Timeline-visning er fortsat enklere. |
| U6 lobby | delvis | Live-TV-lobbyen findes. `SHORT_URL` er tom, og vært/TV renderer ikke samme markup. |
| U7 regler | ✓ TV | Livevisning og TV-demo bruger `tv-display.js`; værten har stadig en anden variant. |
| U8 forside | ✓ | Med rester. Se W3. |
| U9 opsætning | ✗ | Ikke lavet. |
| U10 typografi | delvis | Numeriske overskrifter tvinges nu til Inter i app og demoer; resten af W4's point- og kontroltypografi afventer. |
| U11, U12, U13, U14 | ✗ | Ikke lavet. "Tidslinjen på én telefon" vises deaktiveret. |

---

## 2. Rækkefølge

**W0 → W1 → W2 → W4 → W3**

Derefter fortsætter rækkefølgen fra review 01: U9 → U11 → U13 → U14 → U12.

**Ny regel før push:** Kør `tools/e2e.mjs` (W0), og kig på tre billeder fra det **rigtige** spil, ikke fra demoen.

---

## 3. Opgaver

### W0 · Lokal transport og ende-til-ende-test

**Formål:** Codex skal kunne spille et rigtigt spil lokalt med flere "telefoner" uden Supabase.

**Lokal transport**
- `?dev=1&transport=local` sender realtime-beskederne via `BroadcastChannel` i stedet for Supabase.
- Beskedformatet (`hello`, `snapshot` osv.) er det samme.
- Det virker kun på `localhost` eller med `?dev=1`.

**Ende-til-ende-test**
- Lav `tools/e2e.mjs` med Playwright. Én browser-context med:
  - vært i 1920×1080
  - to spillere i 390×844
- Testen spiller 2 runder quiz og 2 runder Tidslinjen.
- Der tages et skærmbillede af hver tilstand: lobby, regler, spørgsmål, svar, afsløring og stilling, både på vært og på spiller.
- Billederne gemmes i `tools/screens/out/e2e/`.

**Accept**
- Testen kører på under 90 s og laver ingen netværkskald til Supabase.
- Den fejler, hvis en skærm har konsolfejl.

---

### W1 · Demo = rigtigt spil (vigtigst)

- Behold `tv-display.js` som den autoritative TV-renderer; den nye TV-lobby, Tidslinje-regler, spørgsmål og afsløring findes allerede dér.
- Gør renderfunktionerne tilgængelige for fixture-visning, så demo-fixtures kan kalde samme funktioner som live-tilstanden.
- Opdatér værtsvisningen særskilt, hvor den stadig viser en kompakt tidslinje eller forældede regler.
- Fjern tilsvarende duplikeret `dm-*`-markup, når fixture-billedet er genereret af den rigtige renderer.
- Gør quiz-TV-demoerne til test af scoreboard-iframe-rendereren i stedet for en uafhængig quizkopi.
- Gør fixtures realistiske. En spiller med forkert hul kan ikke have gættet tæt på det rigtige år.

**Accept**
- `demo-mode.js` indeholder ingen duplikeret layout-HTML for visninger, der bruger den rigtige TV-/telefonrenderer.
- W0-skærmbilleder fra rigtige spil bruger samme renderfunktioner som deres fixture-forhåndsvisning.
- Den rigtige lobby og regelside passer i 1920×1080 uden overlap og uden scroll.

---

### W2 · Fejl fundet i testen

1. **Årstal med tusindtalspunktum.** Årstalsvælgeren viser "1.882".
   - Årstal må aldrig formateres som tal. Lav en hjælper `formatYear(y)`.
   - Point formateres altid ens med `formatPoints()`: "1.000" og "+1.000". I dag står der både "1.000" og "1000".
2. **Telefonens topbjælke står midt på skærmen** på resultatskærmene ("Rigtigt +739" og "Tæt på!"). Den skal ligge fast øverst.
3. **Telefonens topbjælke under placering er gennemsigtig**, så listen skinner igennem.
   - Giv den baggrunden `--nat` med `backdrop-filter: blur(8px)`.
   - Flyt timeren og rundebjælken ind i den, så de ikke ruller væk.
4. **Forsidens Tidslinjen-illustration** (1849 → 1945 → 1989) flyder ud af sin boks og ind over teksten, både på desktop og mobil.
5. **"Tidslinjen på én telefon"** er grå og kan ikke vælges, men der står ingen forklaring. Skjul kortet, til U14 er lavet.
6. **Installationsdialogen "Hent Quizjagten"** åbner af sig selv ved første besøg, og den er blå, hvilket er uden for paletten.
   - Den må aldrig vises ved `?rum=` eller `?vaert=`, så gæster, der scanner QR-koden, aldrig ser den.
   - Den må først vises efter et afsluttet spil.
   - Brug `--tavle` og guld.
7. **Opsætning af Tidslinjen:** Emner og Sværhedsgrad vises, selvom de ikke bruges. Runder og tid mangler, så spillet kører "uden tidsgrænse".
   - [x] Skjul quiz-indstillingerne.
   - [x] Tilføj **Runder** (5/10/15). Spillet har ingen svartid efter brugerens ønske; det fortsætter, når alle har svaret, eller værten afslører.
   - [x] Vis det valgte antal runder i lobbyen.
8. **Lobby:**
   - Adressen brydes midt i et ord ("…/qui" "z-platform…"). Indsæt `<wbr>` efter hver "/", eller vis den korte adresse, når `SHORT_URL` er sat.
   - "Venter på deltagere" står to gange.
   - "1 tilsluttet · 1 deltager" skal være "1 spiller".
   - Spillerkortet er for lille til tv. Følg B1.
9. **Spillerens venteskærm** siger "Venter på at værten starter quizzen", også i Tidslinjen.
   - Brug spillets navn.
   - Vis spillerens dyr og farve stort, spillet ("Tidslinjen · 10 runder") og antal spillere i rummet.
10. **Deltag-skærmen:**
    - Den udfylder ikke det gemte navn, selvom footeren siger, at navnet gemmes i 12 timer.
    - Overskriften "Deltag i live-spil" knækker ved bindestregen. Brug "Deltag i spillet".
11. **Tidslinjekort:** Teksterne er ikke opdateret fra `tidslinje-kort-kilder.csv`. For eksempel står der "Olsen Brothers vinder Eurovision" i stedet for "Brødrene Olsen vinder Eurovision". Kør importen (prompten fra 29/11). Afsløringen skal vise "Kilde: <domæne>".
12. **Svar med lille begyndelsesbogstav** ("ørn").
    - Ret dataene.
    - Lad `check-project` advare om svar, der starter med lille bogstav. Undtag svar, der starter med et tal eller et anførselstegn.
13. **Version:** Der står stadig v0.11.0. Bump til v0.12.0, og hold versionen ét sted.
14. **Syne-tal:** "01/02/03" på forsiden og "Op til 1.000 point" i reglerne. Følg reglen i review 01, afsnit 2.1.
15. **Afsløringen** (tjek efter W1):
    - Avatargruppen vises to gange, både under hul 4 og under kortet.
    - Skriv "0", ikke "+0".
    - Tekst på 12–19 px skal op på mindst 22 px.
16. **Quiz på tv:**
    - Værtsbjælken (Visning, Grafiktype, Pause, Fuld skærm, Lyd og tastaturhjælp) står fremme hele tiden med lille, svag tekst. Skjul den efter 3 s uden mus eller tastetryk.
   - [x] Nedtællingen "Gør jer klar" er stor og centreret (`quiz-tv-intro` demo og skærmbilledkontrol).

**Accept**
- Hvert punkt er rettet i det rigtige spil og ses på et e2e-skærmbillede.
- Punkt 1 og 12 er dækket af checks i `check-project`.

---

### W3 · Forside – finpudsning (mockup A1/A2)

1. **"Dagens quiz" står tre gange:** som knap i hero, som bjælke og som kort under Alene.
   - Behold bjælken.
   - Hero-knappen bliver til "Sådan spiller du" (kantknap).
   - Kortet under Alene fjernes.
2. **For meget guld.** Der er fem guld-elementer over folden: DA, Hent app, Start, Deltag og Spil.
   - Reglen er én primær knap pr. område.
   - Det aktive sprog vises med `--tavle2` og hvid tekst.
   - "Hent app" bliver en kantknap. På mobil er den kun et ikon.
   - "Spil →" i bjælken bliver en kantknap.
3. **Eyebrow:** "SPIL SAMMEN" står to gange. Hero-eyebrowen bliver "Gratis · uden login · 1.702 spørgsmål".
4. **Hero:** "På tv eller telefon." er lille grå tekst under en kæmpe overskrift.
   - Gør den guld i Syne i ca. 45 % af H1-størrelsen (A1).
   - Forkort eller fjern den ekstra sætning.
5. **Deltag-boksen:**
   - Fjern eyebrowen "DELTAG I ET SPIL".
   - "Har du en kode?" sættes i Inter 800, 26–28 px, så den står på én linje.
6. **Feature-kortene:**
   - Store illustrationer øverst, knap og chips som i A1. I dag er der et lille ikon og meget tom plads.
   - Live-quiz får teksten "På storskærm eller kun telefoner", når U13 er lavet.
7. **Sektionsoverskrift:** "Selskabsspil med plads til alle" er tungere end hero. Gå ned til 36–40 px.
8. **Grupperne:** Fjern kort-i-kort. Brug flade rækker med skillelinjer (A1).
9. **"Sådan spiller du":** Brug tal i Inter i guld cirkler, eller flyt sektionen væk fra forsiden.
10. **Header:** Logo og indhold flugter ikke (cirka 12 px forskel). Brug samme container.

**Accept**
- Højst én guld knap pr. område.
- Ingen gentagne elementer.
- Ingen overlap ved 390, 768, 1440 og 1920.

---

### W4 · Tv-typografi og quiz på storskærm (mockup G)

1. **Tv-skala:** Alle storskærmsvisninger følger review 01, afsnit 2.3, med brødtekst på mindst 26 px. I den rigtige quiz er spørgsmålet i dag cirka 32 px og svarene cirka 24 px.
2. **Spørgsmål og begivenheder** sættes i **Inter 800** (72–104 px) på tv og i 22–26 px på telefon. Syne bruges kun til overskrifter med få ord. Det gælder også Tidslinjen, hvor begivenheden i dag står i Syne.
3. **Svarfelter** får fuld farve og figur som på telefonen (G1), og ikke mørke felter med en tynd kant.
4. **Afsløring (G2):**
   - Svarfordelingen vises automatisk i felterne med antal og bjælke.
   - Forklaringen er synlig.
   - Grafikbåndet bliver til stillingen med rundepoint.
   - "Vis svarfordeling og forklaring" (details) fjernes fra tv'et.
5. **Visningerne** Delt / Kun grafik / Kun spørgsmål (G-tasten) beholdes uændret.

**Accept**
- e2e-billederne af quizzen ligner G1 og G2.
- Ingen tekst på tv er under 22 px.

---

## 4. Prompt til første session

```text
Læs quiz-jagten/docs/quizjagten/UI-REVIEW-02.md (afsnit 0–2) og opgaverne W0 og W1.
Følg fællesreglerne i UI-REVIEW-01.md afsnit 2 og arbejdsreglerne i PLAN.md afsnit 1.
Lav W0 først, derefter W1. Én commit pr. opgave.
Kør node tools/e2e.mjs, node tools/screens.mjs all og node tools/check-project.mjs efter hver opgave.
Tilføj linjer i CHANGELOG.md. Commit, men push ikke.
Skriv til sidst: hvad er lavet, og 3 skærmbilleder fra det RIGTIGE spil (e2e), jeg bør kigge på.
```
