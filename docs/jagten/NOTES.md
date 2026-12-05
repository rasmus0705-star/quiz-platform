# Jagten · kortlægning før implementering

## J0 · status 3. december 2026

### Quizjagtens indgange og QR

| Parameter/indgang | Nuværende virkning |
|---|---|
| `?rum=ABCD` | Går direkte til `liveJoin()` med rumkoden. |
| `?kode=ABCD` | Udfylder kun kodefeltet på Quizjagtens forside; spilleren trykker stadig Deltag. `#ABCD` gør det samme. |
| `?styr=ABCD` | Åbner opsætningen til en vært, der er parret med TV-koden. |
| `?vaert=ABCD` | Åbner værtens genoptagelsesprompt. |
| `?duel=<id,id,...>` | Modtager en vennequiz. Parametrene `fra`, `r` og `t` bærer afsendernavn, resultater og svartider; `mod`, `mr` og `mt` viser sammenligningen efter modtagerens svar. |
| `?egen=XXXXXXXX` | Afspiller en brugerquiz med den angivne kode. |
| `?demo=…` | Kun lokal udvikling eller `dev=1`; ikke en spilform. |

Dagens quiz, træning, survival, duel på én telefon, udfordr en ven, Quizmaster, Quizbygger og live-quiz åbnes fra knapper på forsiden; de har ikke hver deres direkte URL-parameter. Tidslinjen åbnes fra live-opsætningen (`?styr=` kan åbne den almindelige opsætning, hvorefter værten vælger spiltype).

Kodefeltet normaliserer til fire store bogstaver/tal. Deltag-knappen kalder `liveJoin(kode)`. QR-scanneren åbner kameraet direkte ved valg af Scan QR-kode; den bruger `BarcodeDetector`, accepterer en firetegnsrumkode fra `?rum=`, og tilbyder billedupload eller manuel kode som fallback. Browser uden `BarcodeDetector` kan ikke scanne direkte med kameraet. TV'ets QR peger på Quizjagten med `?rum=ABCD`.

### GPS-adresser og eksisterende henvisninger

- Repo-roden `/` og `index.html` er den nuværende GPS Jagten-forside. De skal efter J2 være Jagten-forsiden.
- `bestil.html` har logo og “Til forsiden”-links med `href="./"`; de er i dag GPS-forsideindgange. Logoet skal til `gps.html`, mens generiske “forside”-links skal blive på den nye `index.html`.
- `js/api.js` sender udloggede brugere til `index.html`; dette er en generisk forside/indgang og skal fortsat virke efter flytningen.
- `404.html` linker til `/` som “Til forsiden”; det er en generisk forside og skal forblive på `/`.
- Rodens `index.html` navigerer primært med lokale sektionsankre (`#produkter`, `#hvordan`, `#paavej`, `#kontakt`) og med relative links til bestilling, hjælp og vilkår. Der er ikke andre fundne links, hvor et GPS-logo entydigt skal flyttes, men logo-/tilbage-links i `hjaelp.html` og undersiderne skal gennemgås i J1.
- De QR-/holdadresser, der ikke må ændres, er relative til projektroden: `play/quiz.html?t=…`, `board/scoreboard.html`, `app/*` og `quiz-jagten/`.

### Rodens PWA og cache

- `sw.js`: cache `jagten-v6`. Den indeholder `index.html`, `privatliv.html`, `hjaelp.html`, `tjekliste.html`, `js/config.js`, `js/api.js`, `js/map-config.js`, `js/map.js`, `js/themes.js`, `play/quiz.html`, `board/scoreboard.html`, `app/login.html`, selvhostede Supabase/NoSleep/Leaflet/MapLibre-biblioteker, lokale skrifttyper, `manifest.json`, favicon, ikoner og `404.html`. Cachetilføjelser fejler enkeltvis uden at afbryde installationen; fetch bruger netværk først og cache som fallback.
- `manifest.json`: `start_url: "./index.html"`, `scope: "./"`, navn og kort navn “GPS Jagten”, display `standalone`. Behold `start_url` og scope; omdøb appen til Jagten som beskrevet i J1.
- Ingen af de to nye forsidescripts eller `gps.html` findes i cachen endnu. Rodens cacheversion skal blive `jagten-v7` og inkludere de fire filer fra planen.

### GPS-editorens lagring og aktivitetstyper

- Både `app/editor.html` og `app/customer-editor.html` gemmer opgavens prompt, type, point, medier, godkendelsesvalg og svarmuligheder i `quiz.activities` via insert/update. Når der findes et facit, indsættes/opdateres `quiz.answer_keys` med `correct` og eventuel `tolerance`. Opgaver uden facit (fx foto/info) skriver ikke en answer key.
- Standardpoint er 10 i begge editorer (`act?.points ?? 10` og formularfeltets fallback). MC-editoren kan gemme to muligheder; spillersiden tegner så mange `options` som aktiviteten indeholder, og facit kontrolleres mod den valgte mulighed. Sandt/falsk kan derfor repræsenteres som MC med to muligheder.
- Der findes to redigeringsflader, så J5 skal genbruge én gemmefunktion pr. relevant editor eller samle fælles lagring uden at bryde de eksisterende to flows.

### Spillerside, svarbedømmelse og adgang til facit

- `play/quiz.html` henter opgaver med `quiz.get_quiz_stops(token)`. RPC'en er `SECURITY DEFINER` og returnerer spørgsmål, medie, svarmuligheder og point; den returnerer aldrig `answer_keys`/facit.
- Direkte læsepolitik for anonyme spillere på `quiz.activities` blev fjernet i migration 001. Migration 005 giver kun direkte læseadgang via en gyldig PIN-session. Spilleren med holdtoken kan derfor ikke læse `quiz.activities` direkte; spilleren får de begrænsede felter gennem RPC'en. `quiz.answer_keys` er tilsvarende PIN-beskyttet.
- `quiz-check-answer` finder hold og aktivitet via holdtoken og henter facit med service-role. Succes returnerer `{is_correct, points, status, message}`. Gentaget svar returnerer `{is_correct, points, message, duplicate}`. Den sender ikke forklaringen nu.
- Tekstsvar trimmes i begge ender og sammenlignes case-insensitivt (`toLowerCase()`), men indre mellemrum, tegnsætning og diakritik normaliseres ikke. Facit kan være en streng eller en liste; listeværdier sammenlignes hver for sig.
- Tal konverterer komma til punktum og sammenligner `abs(gæt-facit) <= tolerance` (standard 0). Den nuværende `parseFloat` accepterer også et gyldigt talpræfiks efterfulgt af tekst, fx `12abc`; hvis importen bringer sådanne svar ind, bør J5-testen afdække det, og det kan strammes uden at ændre spillersiden.
- Forklaringen kan sikkert ligge i `answer_keys`, ikke i `activities`: spillere får ikke answer key fra RPC'en, og svarfunktionen kan returnere forklaringen efter vurderingen. J6 skal også give forklaring ved dublet/genindlæsning efter et allerede indsendt svar, hvis den vises på resultatet.

### J0-beslutninger til senere opgaver

- `mc` med to svarmuligheder fungerer ud fra editorens dynamiske optionsliste, spillerens knaprendering og Edge Functionens strengsammenligning. Medtag stadig en test i J5.
- Frie tekstsvar bruger trim + case-insensitiv eksakt sammenligning. Bevar denne adfærd i bankimporten; del ikke et array-facit på komma, men gem det som JSON-liste.
- Spillere kan se spørgsmål og MC-muligheder før svar, men ikke facit eller `answer_keys`. J6-placeringen i `answer_keys` er korrekt. Edge Functionen skal kun sende forklaringen efter vurdering.
- Videoerne, der blev leveret, er `assets/jagten-forside.mp4` og `assets/gps-jagten-demo.mp4`. De fylder henholdsvis 18,7 MB og 18,8 MB, så fællesfilmen overskrider planens ønskede 5 MB. Ingen `ffmpeg` blev fundet i PATH ved J0. J2 genererede JPG-plakaten lokalt ved at indfange filmens billede ved 1 sekund i Chromium; MP4-filen er stadig 18,7 MB og overstiger planens mål på 5 MB.

### J4-afvigelse
J0 viste, at QR-kameraet kun kunne åbnes ved at trykke på Quizjagtens forsideknap. For at lade den fælles forside åbne kameraet direkte blev en lille `?scan=1`-indgang tilføjet; den genbruger den eksisterende scanner og ændrer ikke spilflowet.

## K1–K3 · Kontrol af indgange, 4. december 2026

Kontrolleret i lokal Chromium ved 1440 × 900, 1024 × 900, 768 × 900 og 390 × 844. Klik tæller fra **Jagten** til den relevante visning. Tastning og rulning tæller ikke. Deltagelse med testkoden ABCD blev kontrolleret frem til formularen til navn og kode. Prøven brugte intet aktivt rum eller virkelig brugerquiz.

| Opgave | Computer | Mobil | Synlig fra første skærm på Jagten? |
| --- | --- | --- | --- |
| Find en quiz, du kan spille alene | 1 klik på **Alene** på Quizjagten-kortet. Træning kan vælges med ét klik mere. | Samme vej og klikantal. | **Start et spil** er synlig på begge. Det direkte link **Alene** krævede rulning på begge testskærme. |
| Deltag med en kode fra tv'et | Indtast koden i topmenuen, og klik **Deltag** (1 klik). | Tryk **Deltag i quiz**, indtast koden, og tryk **Deltag** (2 klik). | Ja, på begge. |
| Find ud af, hvordan du kommer i gang med at lave dit eget GPS-løb | **Lav et GPS-løb** viser de tre trin (1 klik). **Få adgang** åbner bestillingen (2 klik i alt). | Samme vej og klikantal. | Ja, på begge. |
| Find feltet til en kode til en quiz, en ven har lavet | **Start et spil**, derefter **Kode til en quiz, som nogen har lavet (8 tegn)** (2 klik). | Samme vej og klikantal. | Quizindgangen er synlig på Jagten. Knap og kodeforklaring er synlige på første skærm i Quizjagten på begge testskærme. |

Ved 390 px var begge produktnavne synlige på første skærm med plakaten og tre rækker i hvert kort. Den lokale browserkontrol bekræftede, at demofilmen hentes efter tryk på mobil, at pause virker på computer, og at reduceret bevægelse holder begge demoer på plakaten. De tre indgange med `?vis=` blev kontrolleret, inklusive at en ukendt værdi viser forsiden. Dagens quiz viser en startknap eller dagens resultat, hvis quizzen allerede er spillet.

## Selvbetjent GPS-adgang med e-mail

Selvbetjening bruger en engangskode på seks cifre sendt fra Edge Functionen `gps-email-access`. Den bruger det eksisterende `x-session`-system til kundeadgang. Aktivér ikke offentlig Supabase Auth-registrering som led i denne ændring, da GPS' ældre adgangsregler giver rollen `authenticated` administrative rettigheder.

### Klargør udgivelsen

1. Kontrollér og anvend `supabase/migrations/20261205120000_gps_email_access.sql`. Følgende databasefunktioner er kun tilgængelige for serverrollen: `quiz.reserve_email_access` og `quiz.finish_email_access`.
2. Bekræft et afsenderdomæne hos Resend. Indstil `RESEND_API_KEY`, `GPS_ACCESS_MAIL_FROM` og `GPS_ACCESS_CODE_SECRET` (mindst 32 tilfældige tegn) som Supabase Edge Function-hemmeligheder. Gem ingen nøgler i repoet. Edge Functionen bruger også de normale Supabase-variabler og genbruger `APP_ORIGINS`, hvis den er sat. Afsenderformat kan være `GPS Jagten <adgang@dit-domæne>`.
3. Deploy kun `gps-email-access` med gatewayens JWT-kontrol slået fra, fordi brugeren først får en arrangørsession efter koden. Funktionen udsteder ingen Supabase Auth-bruger.
4. Afprøv med en testadresse, der modtager rigtig mail. Kontrollér første kladde, login igen, forkert/udløbet kode og den gamle PIN-vej. Brug en kendt testadresse, og send ikke koder til tilfældige modtagere.
5. Sæt derefter `GPS_EMAIL_ACCESS_ENABLED` til `true` i `js/config.js`, øg rodcachen i `sw.js`, og udgiv frontend. Ved `false` vises den hidtidige adgangsformular.

Koderne udløber efter 10 minutter, kan kun bruges én gang og låses efter fem forkerte forsøg. Sendekald har både grænser pr. adresse og samlet. Kodeudfordringer over 24 timer ryddes ved næste sendekald. Et nyt login med samme bekræftede e-mail går til de eksisterende løb. Konti fra den gamle PIN-ordning får ikke automatisk e-mailadgang.

## Engangsinvitationer til GPS Jagten

1. Anvend kun den navngivne migration `supabase/migrations/20261205082603_gps_organiser_invitations.sql` til denne funktion, før frontend udgives. Invitationer har ingen afhængighed af migrationen til e-mailkoder og kræver ingen Edge Function eller ny tjeneste.
2. Log ind med administratorens PIN. Åbn **Invitationer** i GPS Jagtens administration og vælg **Opret invitation**. Kopiér linket, mens det vises, og del det privat med den nye arrangør. Oversigten viser op til 100 seneste invitationer og deres status.
3. Åbn invitationen i et separat browservindue til afprøvning. Vælg et navn og en PIN med 6–8 cifre. Arrangøren får sit personlige loginlink og kan åbne kladdeløbet ved trin **Poster**. Log ind igen med det personlige link og PIN for at se samme løb.
4. Afprøv også et brugt, annulleret eller udløbet link. Kun en gyldig administrator-PIN-session kan oprette, liste og annullere invitationer. Invitationen udløber efter syv dage. En indløst invitation kan ikke oprette endnu en konto.

Hvis loginlinket mistes, kan administratoren finde arrangøren under **Kunder** og kopiere kundens loginlink eller nulstille PIN. Slå ikke `GPS_EMAIL_ACCESS_ENABLED` til for at bruge invitationer.

## Åben GPS-tilmelding

Den åbne formular gemmer navn, e-mail og telefon samt virksomhed/forening, arrangementstype, dato og besked, når de er udfyldt. Oplysningerne ligger på kunden og i den behandlede anmodning. E-mail normaliseres og kan kun bruges til én eksisterende kunde. Telefonen er søgbar i kundekataloget. Kontaktoplysninger bekræftes ikke automatisk.

Dagsgrænsen er 10 åbne tilmeldinger i den danske kalenderdag og håndhæves i databasen. Administratorens invitationer har deres egen adgangsvej. Dagsgrænsen kan justeres i en ny migration. For at lukke åben tilmelding kan den offentlige EXECUTE-tilladelse til oprettelsesfunktionen tilbagekaldes.
