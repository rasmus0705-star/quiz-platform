# Ændringslog – Quizjagten

Én linje pr. færdig opgave: `ÅÅÅÅ-MM-DD · opgave-id · kort beskrivelse`. Afvigelser fra planen noteres med **Afvigelse:**.

- 2026-11-28 · PLAN · Implementeringsplan v1.0 oprettet med referencefiler og eksempeldata.
- 2026-11-28 · F0.1 · Kortlægning udført af Codex (NOTES.md).
- 2026-11-28 · PLAN v1.1 · Planen tilpasset kortlægningen: stier relativt til `quiz-jagten/`, spørgsmål og tidslinjekort som JSON, live-genforbindelse uden database, scoreboard via iframe/postMessage, `qj_`-præfiks og tidsstempel-migrationer, engelsk med, service worker-version.
- 2026-11-28 · F0.2 · Tilføjet semantiske svar-/spillerfarver, fælles bevægelsestokens og reduced-motion-hjælper til app og scoreboard; eksisterende standardvisning bevaret.
- 2026-11-28 · Oprydning · Samlet plan og ændringslog i docs/quizjagten, flyttet motion-helper til js/ og tilføjet mangler-forklaring-filter til F3.4.
- 2026-11-28 · F1.1 · Tilføjet spilleridentitet pr. rum, automatisk genforbindelse via hello/snapshot, låst-svar-visning og diskret forbindelsesbanner uden database.
- 2026-11-28 · F1.2 · Værtens spiltilstand gemmes lokalt i op til 12 timer og kan genoptages med samme rum, spørgsmål, point og resterende tid.
- 2026-11-28 · F1.3 · Tilføjet 5-sekunders spiller-heartbeat, offline-markering efter 15 sekunder, fjernelse af deltagere fra lobbyen og optælling kun af tilsluttede spillere.
- 2026-11-28 · F1.4 · Tilføjet skjulte testværktøjer med otte automatiske testspillere, tilfældige svar og ca. 60 % rigtige uden database eller statistik-påvirkning.
- 2026-11-28 · F1.5 · Tilføjet Playwright-live-test med vært og seks spillere, genindlæsning af vært/spiller og kontrol af ens slutstilling.
- 2026-11-28 · F1.6 · Begrænset live-rum til 50 deltagere med besked ved fuldt rum og dokumenteret Supabase Realtime-kapacitet.
- 2026-11-28 · F2.1 · Tilpasset scoreboardet til 1–12 spillere, vandret raketløb på brede skærme, energikerner på én række, pause ved skjult lærred og reduceret bevægelse.
- 2026-11-28 · F2.2 · Tilføjet 3-sekunders spørgsmålsintro med genoptagelse og podieceremoni med 3., 2. og 1. plads før den fulde stilling.
- 2026-11-28 · F2.3 · Ændret visningen Delt til svarbånd over grafikken og testet G-skift mellem alle tre visninger uden at genindlæse scoreboardet.
- 2026-11-28 · F2.4 · Tilføjet F-fuldskærm, P-pause, visning af stillingen pr. 1/2/3 spørgsmål og værtsmenu, der skjules efter tre sekunders inaktivitet.
- 2026-11-28 · F2.5 · Tilføjet tv-side med QR-parring, lobby-/spilvisning over den eksisterende kanal, display-rolle uden deltageroptælling, automatisk og manuel tv-tilstand samt guide til brug af separat skærm.
- 2026-11-28 · F2.6 · Tilføjet farve- og figurkodede telefonsvar, valgfri skjulning af spørgsmålstekst, animeret svarlås, fuldskærms point-/placerings-/stimefeedback, iPhone-lydfallback og genanmodning af skærmlås efter appskift.
- 2026-11-28 · F2.7 · Udvidet tv-lobbyen med synlig QR og rumkode oven på scoreboardets levende bobler, navnebadges med blød ind-animation, antal tilsluttede og valgfri ploplyd; testet at nye spillere vises inden for fem sekunder.
- 2026-11-28 · F3.1 · Tilføjet lokal indholdseditor med søgning, emne-/type-/status-/sværhedsfiltre, dansk/engelsk spørgsmål, tidslinjekort, lokal kladde og JSON-eksport; `live`-spørgsmål kan nu afspilles, og tom `timeline.json` er klar til F4.1.
- 2026-11-28 · F3.2 · Tilføjet CSV-import med BOM/UTF-8, semikolon/komma, forhåndsvisning, validering pr. række samt dansk Excel-import af begge skabeloner; tilføjet dansk CSV-eksport med felter til begge sprog.
- 2026-11-28 · F3.3 · Udvidet formular- og CSV-validering med normaliserede dubletter, unikke svar, gyldige sværhedsgrader og HTTP(S)-kilder før live samt forbud mod årstal i tidslinjens begivenhedstekst.
- 2026-11-28 · F3.4 · Tilføjet kvalitetskø med import af question_quality-CSV, sortering på fejlmeldinger/svarprocent, filter for manglende forklaring, lokal gennemgået-markering, ret/arkivér og dokumenteret grænse for manglende distraktordata.
- 2026-11-28 · F3.5 · Viser viewets foreslåede niveau ved siden af det nuværende for spørgsmål med mindst 30 svar; værten kan godkende forslaget med ét klik, som opdaterer begge sprog lokalt uden at ændre Supabase-viewets eksisterende grænser.
- 2026-11-28 · F3.6 · Tilføjet fælles svarshuffle for multiple choice og sandt/falsk, bevaret korrekt svar efter blanding og oversættelse mellem værts-/telefonsprog; øget service worker-cache til v40.
- 2026-11-28 · F4.1 · Importeret 37 tidslinjeudkast til `timeline.json` (3 startkort, alle `draft` uden kilder), udvidet datatjek og cache til v41 samt tilføjet manuel oprettelse fra 38 årstalsspørgsmål; live-spærre følger med F4.3's spilflow.
- 2026-11-28 · F4.2 · Tilføjet rene tidslinjefunktioner for korrekte huller, kombineret hul-/årstalsscore, valg af kort uden for de seneste tre spil med højst to pr. årti samt tre startkort spredt over tid; tilføjet kanttilfældetests og cache v42.
- 2026-11-29 · F4.3 · Tilføjet Tidslinjen som live-spil med kilde-/statusspærre (3 live-startkort + 10 live-kort), 20-sekunders runder, svar pr. telefon på eget sprog, point, genforbindelses-snapshot, testrunde med seks spillere og cache v43; en fuld ti-runders Playwright-session bestod.
- 2026-11-29 · F4.4 · Tilføjet særskilt TV-visning med centreret vindue på 13 kort, tidsrums-minibjælke til større tidslinjer, spillerstatus, korrekte huller, forskudte svarmarkører, tællende årstal og kortflip; animationer respekterer reduceret bevægelse. Tilføjet enhedstests for vindues-/minibjælkelogik, og cache v44. Kildekortene i `tidslinje-kort-kilder.csv` bevares som `review` og bruges kun som live-data i testens isolerede fixture.

- 2026-11-29 · F4.5 · Lodret tidslinjekortliste, trykflader på mindst 48 px, intervalbegrænset årstalsskyder, tydelig låsning, timeout-lås og bevaret svarudkast under live-opdateringer; service worker-cache v45.
- 2026-11-29 · F4.4 rettelse · Vis det nye kort i det sorterede forløb med det samme i afsløringen, og bevar animationstilstanden ved forsinkede beskeder.
- 2026-11-29 · F4.6 · Regler før første runde på storskærmen, pointlighedsafgørelse på samlet årstalsafvigelse og svartid (ubeskvaret tæller som største afvigelse/20 s), slutstilling viser tiebreak-data; Tidslinjen har eget menupunkt, og review-kort tillader rumtest mens spilstart er låst; cache v46. 10 relevante Playwright-tests bestod.
- 2026-11-29 · F5.1 · Værten kan starte Quiz eller Tidslinjen fra samme rum efter afslutningen; deltagerne bliver på samme telefon med samme spiller-id, tv’et viser ventebesked under valget, og Tidslinjen er låst indtil kortene er live; cache v47. Live Playwright-testen skiftede Quiz→Tidslinjen med seks telefoner uden ny scanning.
- 2026-11-29 · F5.2 · Tilføjet aftensoversigt med samlet stilling på tværs af afsluttede spil, hurtigste svar, længste quizstime, præcise årstal og tætteste årstalsmiss; vises på vært, tv og telefoner. Cache v48.
- 2026-11-29 · F5.3 · Tilføjet resultatgrafik i PNG på 1080 × 1350 med Quizjagten-logo, dato, podie og fire højdepunkter; deles via Web Share API på telefoner og hentes som fil, når fildeling ikke er tilgængelig. Cache v49.
- 2026-11-29 · F6.1 · Duel på én telefon viser nu farvekodet afleveringsskærm pr. spiller, kompakt tovtræk under spørgsmålene og animeret genafspilning af stillingsskiftene på slutskærmen; rematch beholder spillerne. Tilføjet live UI-test og cache v50.
- 2026-11-29 · F6.2 · Venneudfordringer gemmer svartider og svar i linket; modtageren får vennefeedback efter hvert svar, slutstillingen genafspiller spørgsmålene med tovtræk, og resultatet kan deles som 1080 × 1080 PNG eller hentes. Cache v51.
- 2026-11-29 · F6.3 · Tilføjet valgfri +1-tæller ved hver spiller i Spørg løs; point kan justeres uden at skifte tur, og indstillingen huskes til næste spil. Tilføjet UI-test og cache v52.
- 2026-11-29 · F7.1 · Dagens ti spørgsmål er nu identiske på tværs af enheder og roterer deterministisk uden at blive ændret af lokal spørgehistorik; deling viser dagsstimen som `Quizjagten #N · X/10` og ti grønne/røde felter. Tilføjet to dagligquiztests og cache v53.
- 2026-11-29 · F7.2 · Tilføjet lokal svarhistorik og ni SVG-ringe med andel rigtige og niveau fra seneste 30 svar pr. emne; afslutningen fremhæver emner, der er rykket et niveau op. Tilføjet to træningstests og cache v54.
- 2026-11-29 · F7.3 · Survival har nu raketbane med rekordlinje, diskret Web Audio-hjerteslag og pulserende baggrund tæt på rekorden, nyrekord-banner med konfetti samt game-over-animation og Igen-knap. Tilføjet to spilflowtests og cache v55.
- 2026-11-29 · F8.1 · Tilføjet quizbygger med 5–30 multiple-choice-/årsspørgsmål, forhåndsvisning, kode/delelink, privat redigering og 90-dages forlængelse; svarnøgler skjules i offentligt opslag.

- 2026-11-29 | F8.2 | Added standalone and live playback for user quizzes, server-checked answers, report buttons, and cache v58. Five targeted Playwright tests pass.
- 2026-11-29 | F8.3 | Added blocked-word checks, a 10-quiz daily per-device limit, unique device reports, and automatic hiding at three reports; bumped cache to v59. Targeted browser and rollback-safe database checks pass.
- 2026-11-29 | F8.2 security hardening | Live hosts now need the private owner key to load answer keys; the public code alone only serves answer-safe content.
- 2026-11-29 | F9.1 | Added Quizmaster answer reveal, per-team tap scoring and long-press undo, two-team tug-of-war, multi-team mini standings, and a lead-change fanfare; bumped cache to v60. Two Playwright tests pass.
- 2026-11-29 | T1 | Added anonymous start/completion/exit events, a public aggregate statistics page, 180-day retention, and cache v61; no player names, answers, cookies, or player IDs are sent.
- 2026-11-29 | T2 | Added a restricted client-error RPC with 30-day retention, URL/token/email scrubbing, per-session deduplication and a 20-error cap; bumped cache to v62.
- 2026-11-29 | T3 | Added 12-hour expiry for locally saved player/team names and room identity, startup cleanup for expired/legacy entries, and a Danish/English privacy note; bumped cache to v63.
- 2026-11-29 | T4 | Added a reload notice when a service-worker update takes control, verified cached Dagens quiz and Træning with the network disabled, and bumped cache to v64.
- 2026-11-29 | T5 | Lighthouse 13.6.0 accessibility reached 100 on home and scoreboard; added 192/512 PNG manifest icons, documented the retired PWA category, and bumped cache to v65.
- 2026-11-29 | T6 | Added app version v0.9.0 in the footer and sent the same version with client error reports; bumped cache to v66.
- 2026-11-29 | T5 documentation | Clarified that the final published scoreboard was not remeasured with Lighthouse after the accessibility fix.
- 2026-11-29 | F5.4 | Added 20/45/90-minute game-night plans with Quiz/Timeline rotation, same-room continuation, persisted progress and end/extend choice; bumped app to v0.10.0 and shell cache to v67.
- 2026-11-29 | F8.4 | Closed the payment item as explicitly deferred; the product remains free and no payment integration was added.
