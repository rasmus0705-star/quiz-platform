# Quizjagten · UI-review 01

**Dato:** 1. december 2026
**Grundlag:** skærmbilleder af v0.11.0. De viser forsiden, opsætningen af live på storskærm, lobbyen, regelskærmen og Tidslinjen på tv og telefon.
**Mockup:** `reference/ui-v2-mockup.html`, afsnit A–F. Åbn den i en browser, før du starter på en opgave.
**Hører til:** `PLAN.md` v1.1. Designsystemet står i afsnit 3. Tidslinjen er beskrevet i afsnit 6, F4–F5, og i `reference/tidslinjen-prototype.html`.

---

## 0. Sådan bruges filen

- Lav én opgave pr. Codex-session, i den rækkefølge der står i afsnit 3.
- Hver UI-opgave slutter med **visuel accept**:
  1. Kør `node tools/screens.mjs <opgave-id>` (se U0).
  2. Gem skærmbillederne i 1920×1080 og 390×844 i `tools/screens/out/<opgave-id>/`. Mappen skal være gitignored.
  3. Sammenlign med mockuppen, og skriv afvigelserne i commit-beskeden.
- Codex må gerne afvige fra mockuppen, hvis appens eksisterende komponenter giver et bedre resultat. Afvigelsen skal dog stå i commit-beskeden.
- Det gælder stadig at bumpe cachen i `sw.js`, køre `node tools/check-project.mjs` og committe uden at pushe.

**Prompt-skabelon**

```text
Læs quiz-jagten/docs/quizjagten/UI-REVIEW-01.md (afsnit 0, 2 og opgaven <ID>)
og åbn reference/ui-v2-mockup.html. Lav opgave <ID>. Følg PLAN.md afsnit 1 (arbejdsregler).
Kør tools/screens.mjs <ID> og check-project. Commit, men push ikke.
Skriv til sidst: hvad er lavet, afvigelser fra mockup, stier til skærmbilleder.
```

---

## 1. Grundvurdering

| Område | Karakter | Største problem |
|---|---|---|
| Funktion og bredde | 8/10 | Ingen alvorlige. 11 spilformer, live på rigtige telefoner, to sprog, kilder og privatliv. |
| Visuel identitet | 6/10 | Mørk + guld og logoet er stærkt. Syne bruges til tal og små tekster, og alle elementer har samme vægt. |
| Forside og overblik | 5/10 | 14 ligestillede kort med blandede begreber. "Deltag" er begravet nederst. Kolonnerne er ujævne og har tomme flader. |
| Storskærm (lobby, regler, spil) | 4/10 | Ligner en webside på et tv: venstrestillet, lille tekst, lille QR og ingen spillere eller grafik. |
| Tidslinjen på tv | 4/10 | Ligner ikke en tidslinje. Pilene peger forkert, der er ingen huller og ingen afsløringsscene. |
| Tidslinjen på telefon | 5/10 | Virker, men hullerne er for store, der er scroll inde i en boks, slideren starter på 1000, og der er ingen finjustering. |
| Indhold i Tidslinjen | 3/10 | 10 live-kort og 3 faste startkort betyder, at alle spil er ens. |

**Samlet:** Motoren er solid, og det meste af det, der mangler, er layout og CSS frem for ny logik. Udtrykket er i dag en pæn prototype, men endnu ikke lækkert og professionelt. Den største effekt kommer fra storskærmen og Tidslinjen, fordi det er dem, folk ser ved en spilleaften.

---

## 2. Fælles regler (gælder alle opgaver)

1. **Syne** bruges kun til logo og overskrifter fra 24 px og op. Den bruges aldrig til tal, koder eller tekst under 20 px. Den har old-style-tal, så "1" ligner "ı" og "01" ligner "o1".
2. **Tal** sættes i Inter med `font-variant-numeric: tabular-nums` (klassen `.num`).
3. **Tv-skala** (1920×1080, læses på 3 m afstand): brødtekst mindst 26 px, sekundær tekst mindst 22 px, overskrifter 64–104 px, årstal på kort mindst 56 px. Brug `clamp()` med `vh`, så skalaen virker på 1366×768 og 4K.
4. **Kontrast:** `--daemp` hæves fra `.56` til `.70` (på tv `.78`). Sekundær tekst må aldrig gå under 4.5:1 mod baggrunden.
5. **Deaktiveret knap:** neutral (`--tavle2` med `--daemp2` tekst) og ikke dæmpet guld, der ligner oliven. Teksten siger, hvad der mangler ("Vælg først et hul").
6. **Flertal** går gennem én hjælper, `plural(n, 'deltager', 'deltagere')`, også i `UI_EN`.
7. **Ingen intern jargon i UI:** ord som "live-kort", "live-startkort" og "status" må ikke stå på skærmen.
8. **Tv-skærme** er centreret og bruger hele viewporten med et grid på `100vh`. Indholdet må ikke klumpe sig øverst til venstre.

---

## 3. Rækkefølge

**Pakke A – klar til næste spilleaften:** U0 → U10 → U1 → U2 → U3 → U4 → U5 → U6 → U7
*Test pakke A til en rigtig spilleaften, før du går videre.*

**Pakke B – forside og opsætning:** U8 → U9 → U11

**Pakke C – nye måder at spille på:** U13 → U14

**Pakke D – oprydning:** U12

---

## 4. Opgaver

### U0 · Skærmbillede-værktøj og demo-tilstande (gør alt andet hurtigere)

**Formål:** Codex og Rasmus skal kunne se alle skærme uden at samle fem telefoner.

- Tilføj demo-tilstande med `?demo=<navn>`. De indlæser en fast tilstand fra `tools/fixtures/*.json`. Tilstandene virker kun på `localhost` eller med `?dev=1`.
- Demo-navne:
  - `home`
  - `setup-tl`
  - `lobby-tv`
  - `rules-tl`
  - `tl-tv-question`
  - `tl-tv-reveal`
  - `tl-phone-place`
  - `tl-phone-result`
  - `quiz-tv-question`
  - `quiz-tv-reveal`
- Lav `tools/screens.mjs` med Playwright. Den tager skærmbilleder af de relevante demoer i 1920×1080 (tv/desktop) og 390×844 (telefon) og gemmer dem i `tools/screens/out/<label>/`.
- Fixturerne bruger 5 spillere med dyr og farver: ræv, ugle, bjørn, hare og ulv.

**Accept**
- `node tools/screens.mjs all` laver mindst 14 billeder på under 60 s.
- Ingen netværkskald til Supabase i demo-tilstand.

---

### U10 · Typografi, tal og kontrast (lille, men overalt)

- Indfør reglerne fra afsnit 2, punkt 1–4.
- Disse tre steder skal rettes:
  - Lobbyens "1 tilsluttet · 1 deltagere"
  - Forsidens "01 / 02 / 03"
  - Tal i overskrifter

**Accept**
- Ingen Syne-tal nogen steder. Du kan teste det ved at søge efter elementer med `font-family` Syne, hvis tekst indeholder cifre.
- Kontrastmålingen i Playwright (axe-core) giver 0 kontrastfejl på forside, opsætning og lobby.

---

### U1 · Tidslinjen: variation i kort og startkort

**Problem:** Med 10 live-kort og 10 runder er hvert spil ens. De 3 startkort er også altid de samme (1849, 1945, 1989).

- Kort trækkes tilfældigt blandt `status: "live"`.
- Startkort trækkes tilfældigt blandt `is_anchor: true`. Hvis der er færre end 6 af dem, bruges alle live-kort som mulige startkort.
- De 3 startkort skal ligge mindst 25 år fra hinanden, og der skal være ét før 1900, hvis det er muligt.
- Husk de sidste 30 brugte kort-id'er i `localStorage` (`qj-tl-recent`) på værtens enhed. De nedprioriteres ved trækningen.
- Opsætningen viser "40 kort klar" og ikke "3 live-startkort og 10 live-kort". Hvis der er færre end runder + 5 kort, vises "Få kort – nogle spil kan ligne hinanden".

**Accept**
- Med 40 live-kort deler to spil i træk højst 3 kort.
- Startkortene varierer mellem spil.

> **R1 (dig, ikke Codex):** Gennemse de 37 kort med kilder i editoren, og sæt dem live. Markér cirka 8 som startkort, spredt over tid.

---

### U2 · Telefon: placér og gæt (mockup D1)

**Layout**
- **Kortrækker:** årstal til venstre (Inter 800, 18 px, guld) og begivenhed til højre (14–15 px). Højde mindst 50 px.
- **Huller:** smalle rækker på 36 px med stiplet guldkant. De viser et nummer (1, 2, 3 …) og spændet: "Før 1849", "1849–1945", "Efter 1989".
- **Valgt hul:** 46 px, fuld guldkant, `--fog` baggrund og flueben.
- **Ingen indre scroll.** Hele siden ruller. Bundpanelet med årstalsvælgeren er `position: sticky` (eller fixed) og fylder højst 40 % af højden.

**Årstalsvælger**
- Vises først, når der er valgt et hul. Før det står knappen som "Vælg først et hul", og vælgeren er skjult.
- Spænd:
  - Mellem to kort: `[venstre år, højre år]`. Samme år tæller på begge sider, se PLAN.
  - Før første kort: `[floor50(laveste år i dette spils bunke), første år]`.
  - Efter sidste kort: `[sidste år, indeværende år]`.
- Startværdi er midten af spændet.
- Ved siden af slideren står knapperne **−1** og **+1**. Holdes de nede, gentages de hvert 80. ms efter 400 ms.
- Slideren har guld-stil: track 6 px og thumb 28 px. Brug `accent-color` plus egne `::-webkit-slider-thumb`/`::-moz-range-thumb`.
- Årstallet vises stort (58 px, guld).

**Timer**
- Bjælken øverst skrumper. De sidste 5 sekunder er den rød. På Android vibrerer telefonen én gang ved 5 s med `navigator.vibrate?.(30)`.
- Nedtællingen regnes ud fra værtens `endsAt`-tidsstempel og ikke en lokal tæller. Så viser tv og telefon samme sekund ±1.

**Accept**
- Ved 390×844 med 13 kort på linjen er der ingen nested scroll.
- Det valgte hul ruller i syne over bundpanelet (`scrollIntoView` med offset).
- Vælgeren viser aldrig "1000".
- ±1 virker, og slideren kan bruges med tastatur og skærmlæser (`aria-valuetext="2019"`).

---

### U3 · Telefon: resultat efter runden (mockup D2)

- Skærmen viser:
  - en stor status: "Ramt plet!", "Tæt på!" eller "Forkert hul"
  - pointlinjer: rigtigt hul +500, årstal X med afvigelse og point, i alt
  - placering ("Du fører · 1. af 5" eller "3. af 5")
  - top 3
- Tallene tæller op med `--qj-ease-out-cubic`. Når `prefers-reduced-motion` er slået til, vises de uden animation.

**Accept**
- Skærmen er vist, før tv'ets afsløring er færdig, og viser samme point som tv'et.

---

### U4 · Tv: Tidslinjen spørgsmål (mockup C1)

**Topbar**
- Venstre: "Tidslinjen" (Syne) og "Runde 1 af 10".
- Midt: 10 runde-prikker.
- Højre: timer-ring på 96 px. Ringen er rød de sidste 5 sekunder.
- Under topbaren ligger en tynd timer-bjælke.

**Begivenhed**
- Centreret: chip med region/kategori, begivenheden i 88–104 px og undertekst "Vælg hul 1–4 på telefonen – og gæt årstallet".

**Tidslinje**
- Én vandret linje over hele bredden. Kort og nummererede hul-cirkler veksler.
- **Ingen pile.**
- Kortstørrelse efter antal kort:
  - Op til 7 kort: store kort (330×168, årstal 60 px).
  - 8–13 kort: kompakte kort. Bredden fordeles efter plads, minimum 112 px. Årstal 40 px, tekst 17 px, højst 3 linjer. Hul-markører på 44 px ligger oven på mellemrummet.

**Hvem har svaret**
- Avatarer med flueben for dem, der har svaret. De andre vises dæmpet. Ved siden af står "3 af 5 har svaret".
- Hvem der har valgt hvad, vises ikke før afsløringen.

**Accept**
- 13 kort fylder højst 1776 px i bredden ved 1920.
- Teksten kan læses på et skærmbillede skaleret ned til 960 px.

---

### U5 · Tv: Tidslinjen afsløring (mockup C2, prototypen)

**Rækkefølge**
1. Pause i `--qj-suspense-ms`.
2. Kortet flyver ind på sin plads (FLIP, `--qj-reveal-ms`, `--qj-ease-out-back`).
3. Årstallet vises stort.
4. Avatarer under det hul (eller kort), hver spiller valgte. Grøn ring for rigtigt, rød for forkert.
5. Aksen "Årstalsgæt" viser spillernes gæt omkring det rigtige år. Kun spillere, der valgte rigtigt hul, kan ligge tæt på.
6. Panelet "Point i runden" viser alle spillere med begrundelse ("Rigtigt hul · 2 år fra").
7. Forklaring og "Kilde: <domæne>" fra `source_url`.

**Videre**
- "Næste kort om N sek." med en lille progressbjælke, når auto er slået til.
- Uden auto: "Tryk mellemrum".

**Accept**
- Hele scenen passer i 1920×1080 uden overlap ved 5 og ved 12 spillere. Ved mere end 8 spillere samles avatarerne til "+4".

---

### U6 · Tv: lobby (mockup B1)

**Venstre side**
- QR-kode på mindst 48 % af viewport-højden på hvid baggrund.
- Under den: "Scan koden – eller gå ind på", den korte adresse og koden i Inter 800 (ca. 150 px, `letter-spacing: .12em`).

**Højre side**
- "Spillere" (Syne) og antal (Inter).
- Grid af spillerkort med dyr, farve, navn og sprog.
- En ny spiller får en pop-animation (scale `.9 → 1.03 → 1`) og en kort lyd fra `motion.js`/WebAudio.
- Afbrudte spillere vises dæmpet med "mangler forbindelse".
- **Fjern spiller:** lille × der kun vises ved hover/fokus, med bekræftelse.

**Bund**
- Stor knap "Start <spil>" og teksten "Tryk mellemrum for at starte".

**Topbar**
- Chip med spillets indstillinger, lydknap og knap til fuld skærm (`requestFullscreen`).

**Skærm**
- Wake Lock (`navigator.wakeLock.request('screen')`). Anmod igen ved `visibilitychange`.

**Kort adresse (dig, ikke Codex)**
- Opret repoet `rasmus0705-star.github.io` med én `index.html`, der sender videre til `/quiz-platform/quiz-jagten/` og bevarer `?`/`#`.
- Codex viser den korte adresse, når `config.js` har `SHORT_URL`, og ellers den fulde.

**Accept**
- QR-koden kan scannes fra 3 m på et 55" tv. Det testes manuelt.
- Rettelserne fra U10 er med.

---

### U7 · Tv: regler som 3 trin

- Erstat punktlisten med tre store, centrerede trin med ikoner:
  1. **Vælg hul**
  2. **Gæt årstal**
  3. **Op til 1000 point**
- Reglerne om uafgjort og intet svar flyttes til "Sådan spiller du" på forsiden.
- Startknappen er centreret og højst 560 px bred, ikke fuld bredde.
- Med auto starter runde 1 efter 8 s.

**Accept**
- Ingen tekst på skærmen er under 26 px ved 1920×1080.

---

### U8 · Forside (mockup A1 og A2)

**Header**
- Samme container som indholdet (max 1200 px), så logoet flugter med venstrekanten.
- Sproget er en DA/EN-toggle frem for en dropdown med label.

**Hero**
- Fjern "Velkommen til" og den lyse boks bag hero.
- Venstre side: eyebrow, H1 "Quiz sammen." og underlinjen "På tv eller telefon."
- Knapper: "Start et spil for selskabet" (primær) og "Dagens quiz".
- Højre side: **Deltag-boks.**
  - Ét `input` med `maxlength=4`, `autocapitalize=characters`, `autocomplete=off` og `inputmode=text`, stylet som 4 felter. Det skal være ét felt, så indsæt og skærmlæser virker.
  - Knapperne "Deltag" og "Scan QR-kode" (brug den eksisterende scanner).
  - Koden udfyldes automatisk ved `?kode=ARXP` eller `#ARXP`.

**Kort**
- Kortene "Scan QR-kode" og "Deltag i live-spil" fjernes.
- "Spil sammen" er to fremhævede kort med små illustrationer: **Live-quiz** og **Tidslinjen** (med NY-mærke).
- Under dem tre grupper med tre kort hver. `align-items: start`, så der ikke er tomme kolonner:
  - **Alene:** Dagens quiz, Træning, Survival
  - **To spillere:** Duel på én telefon, Tidslinjen på én telefon (efter U14), Udfordr en ven
  - **Lav selv og læs op:** Lav din egen quiz, Spil en quizkode, Læs op
- **Læs op** samler "Spørg løs" og "Quizmaster" i ét kort, og man vælger tilstand inde i det.
- Dagens quiz viser "Ikke spillet i dag" eller "Spillet · 8/10".
- Survival viser kun "Rekord", når den er over 0.
- Sektionen "Let at komme i gang" (01-02-03) flyttes til "Sådan spiller du".

**Mobil**
- Rækkefølge: header, kort H1, deltag-boks, Dagens quiz-kort, Spil sammen, grupperne.

**Accept**
- Ved 390×844 er deltag-feltet synligt uden at rulle.
- Ved 1440 er der ingen tomme kortflader.
- Alle spilformer kan stadig nås.

---

### U9 · Opsætning af spil (mockup E1)

- **Spiltype** vælges med fliser i stedet for en dropdown: Quiz, Tidslinjen, Egen quiz. "Brug en quiz fra Quizbyggeren" bliver flisen **Egen quiz**.
- **Hvor vises spillet?** Valg mellem "Storskærm + telefoner" og "Kun telefoner". "Kun telefoner" er deaktiveret med teksten "Kommer snart", indtil U13 er lavet.
- **Kun relevante indstillinger pr. spiltype:**
  - Tidslinjen: runder, sek. pr. kort og "X kort klar".
  - Quiz: emner, sværhed, sek. pr. spørgsmål og "Vis spørgsmålstekst".
- **"Flere indstillinger"** er foldet sammen og indeholder spilleaften, automatisk videre og lignende.
- **Kontakter:** afkrydsningsfelter bliver til kontakter på samme linje som teksten. Ingen bokse inde i bokse.
- **Emner:** en "Alle emner"-chip. Fravalgte chips har kant uden fyld, valgte er guld med flueben.
- **Sværhed:** "Blandet" omdøbes til "Alle niveauer", så det ikke forveksles med emnet "Blandet".
- **"Opret rum"** er sticky i bunden.

**Accept**
- Med Tidslinjen valgt vises ingen quiz-indstillinger.
- Formen kan sendes uden at rulle ved 390×844, når standardindstillingerne bruges.

---

### U11 · Komponenter og polish

- `details > summary` får egen pil i stedet for browserens trekant.
- Lobbyens spillerchip har en indre firkantet kant, der skal fjernes.
- `:focus-visible` får en guld ring (`0 0 0 3px var(--fog)` og `outline: 2px solid var(--guld)`).
- Ikoner har samme stregtykkelse. Pladsholder-ikonet ved "Scan QR-kode" (gul firkant) erstattes eller forsvinder med U8.
- **Tomme tilstande:**
  - "Rekord: 0" → "Sæt din første rekord".
  - "0 / 1 har svaret" vises som avatarer (U4).

---

### U13 · Spil uden storskærm – "Kun telefoner" (mockup E1–E3)

**Idé:** Værtens telefon kører værtens tilstandsmaskine *og* er spiller. Afsløring og stilling vises på alle telefoner. Det er samme kanal (`quiz-<kode>`), samme beskeder og samme pointregler.

**Opsætning og lobby**
- `display: 'tv' | 'phones'` gemmes i rummets snapshot.
- Værten skriver sit navn i lobbyen eller bruger det gemte navn og tæller med som spiller.
- Værtens lobby (E2) viser kode, QR-kode, "Del link" (Web Share API, ellers kopiér) og "Vis stort", der viser kode og QR i fuld skærm.

**Under spillet**
- Værtens skærm er spillerens skærm plus en diskret værtsbjælke med Pause, Næste og Afslut.
- "Gå automatisk videre" er slået til som standard.
- **Quiz:** Spørgsmålsteksten vises altid på telefonerne i denne tilstand.
- **Tidslinjen:** Telefonen viser allerede begivenheden. Afsløringen vises som D2 plus en mini-tidslinje med det nye kort.

**Robusthed**
- Wake Lock på værtens enhed.
- Når værten kommer tilbage (`visibilitychange`), genoptages spillet fra `qj-host-<kode>` og der sendes et nyt `snapshot`. Spillerne ser "Venter på værten …", hvis der ikke er kommet en hjertebanke i 5 s.
- **Fair play:** Facit må ikke ligge i DOM'en på værtens telefon før afsløringen. Det er godt nok til hyggespil, og serveren håndhæver det ikke.

**Accept**
- Med 3 telefoner, hvor værten spiller med, kan et spil på 10 runder gennemføres i både Quiz og Tidslinjen.
- Værten kan skifte app i 10 s og komme tilbage, uden at spillet går tabt.
- Tv-tilstanden er uændret. Det tjekkes med regressionstest og skærmbilleder.

---

### U14 · Tidslinjen på én telefon (mockup F1–F2)

**Regler (tæt på Hitster)**
- 2–6 spillere.
- Hver spiller starter med ét tilfældigt startkort.
- På sin tur placerer spilleren et nyt kort i *sin egen* tidslinje og gætter årstallet.
- Rigtigt hul betyder, at kortet bliver. Forkert hul betyder, at det ryger ud.
- Først til 8 kort vinder.
- Ved lige mange kort vinder den med lavest samlet årstalsafvigelse.

**Flow**
- Skærmen "Giv telefonen til <navn>" (F1) skjuler kortet, til spilleren trykker "Jeg er klar". Samme mønster som Duel.
- Placeringskomponenten fra U2 genbruges.

**Teknik**
- Ingen Supabase-kald, bortset fra valgfri anonym statistik.
- Virker offline efter første indlæsning, fordi kortene er i SW-cachen.

**Accept**
- Et spil med 3 spillere kan gennemføres i flytilstand.
- Kortet afsløres aldrig på overleveringsskærmen.

---

### U12 · CSS-oprydning (sidst)

- `style.css` har dobbelte regler, der overskriver hinanden. For eksempel er `.btn` og `.btn.primary` defineret to gange.
- Saml reglerne uden visuel ændring.

**Accept**
- Pixelforskellen mellem før og efter er under 0,5 % på alle billeder fra `tools/screens.mjs all`. Brug `pixelmatch`.

---

## 5. Senere idéer (ikke en del af denne review)

- "Udfordr en ven" med Tidslinjen: samme seed i linket, og man sammenligner point.
- Tidslinjen med filter på emne og region (Danmark, verden, musik, film), når der er mindst 150 kort.
- Eget domæne (ca. 100 kr./år), når appen har brugere. Indtil da bruges den korte adresse fra U6.
