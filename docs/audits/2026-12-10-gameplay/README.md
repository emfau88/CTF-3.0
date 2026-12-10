# CORE ARENA – Gameplay Quality & Release Audit

> Repo-Kopie des Audit-Berichts vom 2026-12-10. Lokale Pfade sind anonymisiert; der Inhalt ist sonst unverändert. Der fortgeschriebene Stand steht in der [Release-Roadmap](../../CORE_ARENA_RELEASE_ROADMAP.md), Phase 5b.

- **Stand:** 2026-12-10
- **Geprüfter Code:** `main` @ `9794575` (PR #9, 2026-09-30). Für die Prüfung wurde ein frischer Klon im Scratchpad verwendet; das Arbeitsverzeichnis `<lokales Projekt-Repo>` wurde nur gelesen.
- **Art des Auftrags:** reines Audit. Es wurden keine Spielsysteme, Maps, Balancewerte oder Assets geändert, nichts committed und nichts gepusht.
- **Belege:** Die annotierten Bilder liegen neben diesem Bericht. Das vollständige Beweisarchiv (alle Screenshots, Videos, Rohdaten, ursprüngliche Skripte) liegt lokal beim Owner und ist nicht im Repo. Die Mess-Skripte sind inzwischen als `npm run bot:duel` und `npm run map:probe` im Repo (PR #12).

### Evidenz-Kennzeichnung

| Kürzel | Bedeutung |
| --- | --- |
| **[Code]** | im Quellcode nachgelesen, mit Dateiangabe |
| **[Sim]** | mit den echten Core-Funktionen simuliert (Skripte in `audit-evidence/tools`) |
| **[Browser]** | im echten Build mit Headless-Chromium aufgenommen |
| **[Doku]** | Aussage aus der Projektdokumentation, nicht selbst nachgeprüft |
| **[Vermutung]** | begründete Interpretation ohne direkten Nachweis |

> **Wichtig:** Es hat **kein menschlicher Spieltest** stattgefunden. Alle Aussagen zu Spielgefühl, Spaß und Fairness sind entweder aus Code und Simulation abgeleitet oder als Vermutung gekennzeichnet. Auch der „Spieler-Proxy“ in den Duell-Simulationen ist ein Skript, kein Mensch.

---

## 1. Executive Summary

**Gesamturteil:** Core Arena ist technisch stark und in der Produkthülle (Menüs, Karriere, Saves, Tests) weit fortgeschritten. Der **Kern – Kampf gegen Bots – ist dagegen noch nicht releasereif**. Deine drei subjektiven Eindrücke lassen sich im Code und in Simulationen konkret erklären:

| Bereich | Bewertung (1–10) | Kurzbegründung |
| --- | ---: | --- |
| Technische Basis, Architektur, Tests | **8** | 259/259 Unit-Tests, Typecheck, Build, 13/13 E2E und der 270-Match-Bot-Audit (0 kritisch) sind grün. Die Core/Adapter-Trennung trägt. |
| Produkthülle (Menü, Qualifier, Karriere, Saves) | **7** | sauber, zweisprachig, robust; im Verhältnis zum Kern überinvestiert |
| Maps: Grafik/Kollision | **6,5** | solide Basis; mehrere konkrete Lesbarkeits- und Kollisionsbrüche, eine undokumentierte Grundregel |
| Bot-KI als Gegner für Menschen | **4** | einige feste, schwierigkeitsunabhängige Vorteile; die drei Stufen unterscheiden sich im Duell kaum |
| Tempo und Combat Feel | **4,5** | hohe Letalität, sehr kurzer Tod-Respawn-Loop, Matches enden teils in unter einer Minute, Schaden kommt von außerhalb des Bildschirms |
| **Release-Reife gesamt** | **5** | „Beta mit klaren, behebbaren Blockern“ |

### Die fünf wichtigsten Erkenntnisse

1. **Bots wirken zu stark, aber nicht wegen ihrer Schwierigkeitsstufe.**
   - Die Stärke kommt aus festen Vorteilen, die auf Easy genauso gelten wie auf Hard:
     - Bots feuern zwei Automatikwaffen abwechselnd. Ein Mensch kann das nicht.
     - Sie weichen jedem Projektil ohne Verzögerung aus.
     - Bei Pulse, Shardcaster, Disc, Granate und Arc Lash zielen sie ohne jeden Zielfehler.
     - Sie kennen die echte Position unsichtbarer Gegner.
   - Im Duell-Experiment **[Sim]** gewinnt der Bot gegen einen durchschnittlichen Spieler-Proxy auf Easy 40 %, auf Normal 55 % und auf Hard 50 %. Die Stufen trennen also kaum.
   - Hat der Bot dagegen Pulse **und** Shardcaster, gewinnt er auf Easy 75 % und auf Normal 83 %.
2. **Das Spiel ist hektisch, aber die Laufgeschwindigkeit ist nicht der Hauptgrund.**
   - Mit 212 px/s laufen die Figuren moderat schnell.
   - Hektisch machen es diese Faktoren **[Code/Sim]**:
     - Time to Kill von 0,85 bis 2,5 s, Burst-Kombos in einem Frame
     - Arc Lash trifft automatisch in alle Richtungen
     - 4 s Respawn und nur 3–5 s bis zum nächsten Kontakt
     - TDM „First to 10“ unabhängig von der Teamgröße: ein 4v4 endete nach rund 45 s
     - Schüsse von außerhalb des sichtbaren Bildes
   - Dazu kommt eine sehr dichte Startkonfiguration: Quick Start schickt 3v3 auf die kleinste Karte.
3. **Die Kollisionen sind technisch sauber, semantisch aber nicht eindeutig.**
   - Es gibt keine unerreichbaren Flächen, keine Lücken in der Außenmaske und kein Hängen an konvexen Ecken.
   - Die Probleme liegen in der Bedeutung der Hindernisse:
     - **Jeder Spieler kann jedes Hindernis bis ca. 212 px Tiefe überspringen.** Das ist nirgends dokumentiert, und Bots können es nicht.
     - Foundrys Forge Heart zeigt Wände, die begehbar sind, und Eingänge, die gesperrt sind.
     - Temple nähert Diagonalen mit Stufen an.
     - Am Helix-Rand bleibt man häufiger stehen.
     - Es gibt einen 31,6-px-Spalt, der offen aussieht, aber blockiert ist.
4. **Die Roadmap priorisiert Inhalt vor Spielgefühl.**
   - Sechs Phasen gingen in Plattform, Onboarding, Karriere, Recruitment und Saves.
   - Bot-Kalibrierung und Combat Feel stehen erst in Phase 8, also nach dem Portal-Build.
   - Die Sechs-Match-Owner-Abnahme kann an genau diesen Kernproblemen scheitern.
   - **Empfehlung:** eine Gameplay-Kalibrierungsphase vor jeden weiteren Inhalt stellen und Apex verschieben.
5. **Für den Release gibt es einen akuten Rechte-Blocker.**
   - Die 17 eingecheckten WAV-Dateien hießen ursprünglich zum Beispiel `doom_sniper_smg_crit.wav`, `quake_rpg_fire.wav`, `syringegun_reload_*.wav` und `imp death 2.wav`.
   - Sie werden heute schon öffentlich über GitHub Pages ausgeliefert.
   - Ein Ersatz ist billiger als jede Provenienzrecherche.

### Was ich als Nächstes beginnen würde (Details in Kapitel 12)

1. **Bot-Fairness-Paket:** gleiche Regeln für Bots und Menschen, menschlichere Fehler und eine Schwierigkeitsachse, die wirklich trennt.
2. **Tempo- und Matchformat-Experimente am Referenz-Slice**, mit einfacher Telemetrie für deine Owner-Spieltests.
3. **Kollisions- und Lesbarkeitsbereinigung der drei Premium-Maps**, plus neue automatische Map-Gates.

---

## 2. Bestandsaufnahme (Phase A)

### 2.1 Repository-Stand

| Ort | Stand | Bewertung |
| --- | --- | --- |
| `origin/main` (GitHub, per `git ls-remote` geprüft) | `9794575` – Merge PR #9, 2026-09-30 | entspricht deiner Angabe |
| Lokales Repo `<lokales Projekt-Repo>` | Branch `codex/league-result-dialog-viewport` @ `6353e7f` | Dateibaum identisch mit `main` @ `9794575` (`git diff` leer) |
| Lokaler Branch `main` | `cd661f6`, 36 Commits hinter `origin/main` | veraltet, aber unkritisch |
| Lokale Remote-Refs | `origin/main` zeigt noch auf `5c176dd` | seit 2026-09-21 kein `git fetch` |
| Session-Ordner `<lokaler Audit-Ordner>` (mit Leerzeichen) | leeres Git-Repo ohne Commits | nicht das Projekt; hier liegt nur dieser Bericht |

**Lokale, unveröffentlichte Änderungen im Projekt-Repo** (nicht angefasst, nicht integriert):

- **Geändert:**
  - `docs/CORE_ARENA_RELEASE_ROADMAP.md`: Status vom 2026-10-07, Pulse-Feedback, Idee für einen aufgezeichneten Owner-Spieltest
  - `src/adapters/phaser/PhaserArenaPickupRenderer.ts` und `PhaserArenaRendererPort.ts`: Korrektur der Todes-Drop-Darstellung
  - `package-lock.json`
- **Neu und nicht getrackt:**
  - `docs/qa/2026-10-07_COMBAT_FEEDBACK.md`
  - `tests/pickup-rendering.test.ts` und `tests/qualifier-pulse-cadence.test.ts` (laut QA-Notiz lokal 262 Tests grün)
  - `src/adapters/phaser/characterSpecialIdle.ts`
  - sieben Konzept-Mockups unter `docs/concepts/`
  - ein Mantis-Spritesheet, ein Portrait
  - sechs Audio-WIP-Dateien unter `public/assets/sounds/neu/`
  - `tmp/`
- **Bewertung:** Die Drop-Korrektur ist klein, getestet und sinnvoll; sie sollte bewusst committed werden. Das übrige WIP ist vom Release-Scope sauber getrennt.

### 2.2 Validierung (auf `main` @ `9794575`, frischer Klon)

| Prüfung | Ergebnis | Dauer |
| --- | --- | --- |
| `npm test` | **259/259** bestanden | 19 s |
| `npm run test:typecheck` | bestanden | 4 s |
| `npm run build` | bestanden; Warnung: Phaser-Chunk 1,46 MB (403 kB gzip); **`dist` = 90 MB** | 10 s |
| `npm run test:e2e` | **13/13** bestanden | 1,0 min |
| `npm run bot:diagnostics` | ohne Fehler | 10 s |
| `npm run bot:audit:premium` (2v2, 45 Läufe à 45 s) | 0 kritisch, 2 Warnungen | 19 s |
| `npm run bot:audit:premium` (Standard: 270 Läufe à 60 s, 1v1/2v2/4v4) | **0 kritisch, 20 Warnungen** (alle „keine Flaggenaufnahme“, überwiegend Classic CTF 4v4) | 3:17 min |

Rohdaten: `audit-evidence/data/`.

- Der 270-Match-Lauf erfüllt technisch das offene Phase-8-Gate „sauberer vollständiger 270-Match-Premium-Audit“.
- Git meldet „dirty“, weil `npm ci` im Klon die Lockfile berührt hat; der Code war unverändert.
- Inhaltlich zeigt der Lauf: **Classic CTF 4v4 kommt kaum voran.**

| Map | Runs ohne einzige Flaggenaufnahme (von 10) | Captures in 60 s |
| --- | ---: | ---: |
| Foundry | 8 | 0,0 |
| Temple | 5 | 0,2 |
| Helix | 4 | 0,5 |

### 2.3 Historisch, behoben, offen

| Thema | Status heute |
| --- | --- |
| Difficulty-Profile erreichen das Produkt nicht (Fremdaudit) | **behoben** [Code]: Wiring bis in Combat und Zielwahl vorhanden. Aber siehe Kapitel 6: Die Profile steuern die entscheidenden Faktoren nicht. |
| Helix mit 50 schwer registrierbaren Solids | **behoben**: v2.1 hat 32 Solids, davon 10 einfache Innenplanter |
| 270-Match-Audit nur auf dirty Worktree vom Juli | **heute neu gemessen**: 0 kritisch |
| Graph-Gate „zwei unabhängige Wege Basis→Objective“ | **offen** |
| Manuelle Easy/Normal/Hard-Abnahme | **offen**, wichtigste Lücke |
| Owner-Sechs-Match-Abnahme (Phase 5/6) | **offen** |
| Rechte-Gate 17 WAVs | **offen**, hohes Risiko (Kapitel 9) |
| Dokumentation „Liga spielt immer Normal“ (Audit-Status) | **überholt**: Contender-Runde 3 läuft auf Hard (`leagueCatalog.ts:85`) |
| README: „Proving Match 3 = CTF im Temple“ | **falsch**: Code sagt Foundry (`leagueCatalog.ts:66`) |
| README: „seven playable maps“ | **irreführend**: Die Kartenauswahl zeigt nur die drei Premium-Maps; die vier älteren sind nur per URL erreichbar (`index.html:131-146`) |
| Map-Guide, Helix-Abschnitt (`arena-master.png`, 30+20 Solids) | **veraltet** gegenüber v2.1 |

### 2.4 Ist die bisherige Roadmap noch sinnvoll?

**Teilweise.** Prozessdisziplin, Gates, Evidenzpflicht und Scope-Grenzen sind vorbildlich. Die **Reihenfolge** passt aber nicht mehr zu den beobachteten Problemen:

- **Phase 5:** Die Regel „Schwaches Combat-Gefühl → Werte kalibrieren“ ist als Reaktion vorgesehen, aber nicht als geplante Arbeit.
- **Phase 6:** Der Karriereausbau läuft weiter, obwohl der Kampf, auf dem er aufbaut, nicht abgenommen ist.
- **Phase 8:** Die manuelle Easy/Normal/Hard-Abnahme kommt erst nach dem Portal-Build. Dann ist jede Kalibrierung teurer.
- **Phase 9:** Audio steht ganz am Ende. Audio-Feedback ist aber ein Kernbestandteil von Combat Feel, und die Rechtefrage ist ein harter Blocker.

**Empfehlung:**

- Eine neue Phase **„5b – Gameplay-Kalibrierung“** wird zum aktiven Schwerpunkt.
- Bulk 5 (Apex) wird aus dem ersten Release herausgenommen.
- Der Audio-*Ersatz* (nicht der Feinmix) wird vor den Portal-Build gezogen.

---

## 3. Größte Stärken

1. **Saubere Architektur.**
   - Der framework-neutrale Gameplay-Core lässt sich direkt simulieren. Alle Experimente in diesem Audit liefen ohne Browser mit den echten Regeln.
   - Diese Basis rechtfertigt keinen Rewrite. Sie ist der Grund, warum die Kalibrierung schnell gehen kann.
2. **Ungewöhnlich gute Test- und Diagnosekultur.**
   - Map-Qualitätsgates, Clearance-Heatmap, Collision-Debug und Landmark-Registrierung sind vorhanden.
   - Dazu kommen ein 270-Match-Bot-Audit in gut 3 Minuten und E2E für die ganze Karriere.
3. **Integrierte Mastergrafik als Single Source of Truth.**
   - Der Helix-Ansatz (Kollision in Masterbild-Pixeln über denselben Transform wie der Renderer) ist richtig und übertragbar.
   - Foundry und Training Crossing zeigen in meinen Messungen **0 % Hängenbleiben** an Wänden.
4. **Visuelle Qualität der drei Premium-Maps.**
   - Sie sind klar über dem Niveau typischer Browser-Arena-Spiele.
   - Die Menüs (Arena Twilight) wirken professionell.
5. **Klare Produktgrenzen.**
   - Desktop zuerst, keine Stat-Progression, statneutrales Recruitment, kein Multiplayer.
   - Das ist ein realistischer Rahmen für einen Release.
6. **Fairness-Grundsätze sind im Code eingehalten**, wo sie geplant waren:
   - kein Schadensbonus, gleiche Bewegungsphysik für Bots und Menschen
   - kein Friendly Fire
   - der Mensch gewinnt Pickup-Gleichstände (`updatePickups.ts:76-78`)

---

## 4. Größte Probleme nach Schweregrad

| # | Schwere | Problem | Evidenz |
| --- | --- | --- | --- |
| P1 | **Blocker** | Bots haben schwierigkeitsunabhängige Regel- und Informationsvorteile: Waffen-Interleaving, perfektes Ausweichen, Zielen ohne Fehler bei Direktwaffen, Radar. Easy ist dadurch nicht wirklich leicht, die Stufen trennen kaum. | [Code] Kapitel 6, [Sim] Duelltabelle |
| P2 | **Blocker** | Audio-Rechte: Dateinamen deuten auf Doom-, Quake- und TF2-Sounds hin; die Dateien werden öffentlich ausgeliefert. | [Code] `docs/ASSET_PROVENANCE.md` |
| P3 | **Hoch** | Matchformat und Letalität erzeugen Hektik: TDM „First to 10“ bei jeder Teamgröße; 4v4 endet in rund 45–70 s. Dazu TTK 0,85–2,5 s, 4 s Respawn und 3–5 s bis zum Kontakt. | [Code/Sim/Browser] Kapitel 7 |
| P4 | **Hoch** | Undokumentierte Grundregel: Spieler überspringen jedes Hindernis bis ca. 212 px Tiefe. Bots nutzen nur je 4 authored Links. Die Deckungssemantik ist für Menschen unklar und für Bots asymmetrisch. | [Code] `applyWorldCollision.ts:40`, [Sim] |
| P5 | **Hoch** | Die Sichtweite hängt von der Fenstergröße ab, nicht von einem festen Sichtfeld. Bei 1366×768 sieht man ±683 px; Rail reicht 1100 px, Normal-Bots nehmen 940 px wahr. | [Code] `arenaCameraFit.ts` |
| P6 | Mittel | Foundry Forge Heart: Die sichtbare Achteckwand ist begehbar, der sichtbare Nord/Süd-Eingang gesperrt. | [Browser] annotiertes Bild |
| P7 | Mittel | Quick Start: 3v3 auf Helix. Helix hat die **kleinste begehbare Fläche aller Karten** (0,77 Mio. px², weniger als Training Crossing). | [Sim] |
| P8 | Mittel | Classic CTF 4v4 stagniert (bis zu 8/10 Läufe ohne Flaggenaufnahme). | [Sim] 270-Audit |
| P9 | Mittel | Diagonalen als Stufen (Temple), konkave Kerben am Helix-Rand, ein 31,6-px-Scheinspalt (Temple) | [Sim/Browser] |
| P10 | Mittel | Die Roadmap priorisiert Karriere-Content vor Kern-Kalibrierung; Apex ist geplant, obwohl der Kern unvalidiert ist. | [Doku] |
| P11 | Niedrig | Build 90 MB (Ziel laut Roadmap < 50 MB, besser < 20 MB bis Gameplay); `jungle-temple` allein 36 MB inklusive Pilot-Assets | [Build] |
| P12 | Niedrig | Doku-Drift in README, Map-Guide und Audit-Status (Kapitel 2.3) | [Doku/Code] |

---

## 5. Maps und Bewegungskollision (Phase B)

### 5.1 Wie Bewegung und Kollision tatsächlich funktionieren [Code]

- **Figur:**
  - Kreis mit Radius 16 (`world/maps/worldMapClearance.ts:5`).
  - Effektiv 212 px/s am Boden (228 × 0,93 Distanzskalierung) und 254 px/s in der Luft (+20 %).
  - 90 % der Endgeschwindigkeit nach 0,15 s; Stopp nach ca. 0,5 s bzw. 26 px; volle Richtungsumkehr ca. 0,28 s.
- **Kollision:**
  - Kreis gegen achsenparallele Rechtecke, 3 Auflösungspässe.
  - Die Geschwindigkeit in die Wand wird entfernt, die tangentiale bleibt. Das ergibt **sauberes Wall-Sliding**; an konvexen Ecken gleitet die Figur rund herum.
- **Gaps:**
  - Der Sturz-Trigger ist um 20 % pro Seite eingerückt.
  - Das ist absichtlich nachsichtig: Man fällt erst, wenn der Mittelpunkt tief in der Grube ist.
- **Sprung:**
  - 180 ms (Tippen) bis 620 ms (Halten), Höhe sin(·)·62, Cooldown 540 ms.
  - **Solange die Sprunghöhe über 31 liegt, werden sämtliche Solids ignoriert** (`applyWorldCollision.ts:40-42`).
- **Projektile und Deckung:**
  - Projektile und Rail werden von Solids blockiert, Gaps blockieren nicht.
  - Arc Lash braucht Sichtlinie.
  - Bot-Sicht nutzt dieselbe Solid-Linie (`BotCombatOpportunity.ts:235`).
  - Für Projektile ist Deckung also echte Deckung, für Körper nur bedingt (siehe Sprungregel).

### 5.2 Messungen über alle 7 Maps [Sim]

Methode:

- 4-px-Raster mit dem echten Figurradius für die Begehbarkeit.
- Wall-Slide-Sonde: 1600 Läufe pro Map mit der echten Bewegungsfunktion, 8 Richtungen.
- Sichtlinien-Stichproben zwischen begehbaren Punkten.
- Skripte: `tools/mapAnalysis.ts`, `tools/slideAnalysis.ts`, `tools/exposure.ts`, `tools/jumpThroughWall.ts`.

| Map | Welt | begehbare Fläche | Solids | Unerreichbare Taschen | Scheinspalte 4–32 px | Engstellen 32–48 px | Hängen bei Diagonaleingabe (Anteil der Wandkontakte) | Sichtlinie 400–700 / 700–1100 px | überspringbare Solids |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **Helix Canopy** | 2208×1104 | **0,77 Mio. px²** | 32 | 0 | 0 | 0 | **11,4 %** | 36 % / 21 % | 12 (alle Innenplanter) |
| **Temple** | 2280×980 | 1,35 Mio. px² | 53 | 0 | **2** | 0 | 6,3 % | 31 % / 12 % | 27 |
| **Foundry** | 2440×1046 | 1,73 Mio. px² | 20 | 0 | 0 | 0 | **0 %** | **54 % / 36 %** | 18 |
| Training Crossing | 1500×820 | 0,97 Mio. px² | 10 | 0 | 0 | 0 | 0 % | 34 % / 11 % | 10 |
| Grand Archive | 2500×820 | 1,60 Mio. px² | 20 | 0 | 0 | 2 | 1,4 % | 33 % / 12 % | 20 |
| Flank Switch | 2500×820 | 1,66 Mio. px² | 14 | 0 | 0 | 0 | 0 % | 33 % / 17 % | 14 |
| Sunken Court (flow-lab) | 2200×900 | 1,53 Mio. px² | 19 | 0 | 0 | 0 | 0 % | 29 % / 12 % | 19 |

**Lesart:**

- **Keine** Karte hat unerreichbare Flächen. Auch per Sprung erreicht man nirgends den Deko-Rand.
- Alle Spawns, Pickups und Basen liegen in der begehbaren Hauptfläche.
- Konvexe Ecken verursachen kein Hängenbleiben. Die gemessenen Stopps entstehen fast ausschließlich in **konkaven Kerben**, also dort, wo Rechteckstufen eine Rundung oder Schräge der Grafik annähern.

### 5.3 Konkrete Befunde mit Bildnachweis

**B1 – Sprung ignoriert alle Hindernisse (Grundregel, undokumentiert).**

- **[Sim]**
  - Mit gehaltenem Sprung und Anlauf überquert man Solids bis **ca. 212 px Tiefe**; aus dem Stand an der Wand bis 156 px; mit kurzem Tippen bis 32 px.
  - Landet die Figur über dem Hindernis, schiebt die Kollision sie zur näheren Seite heraus.
  - Praktisch alle Innen-Deckungen aller Maps sind damit überspringbar.
- **[Code]**
  - Der Map-Guide fordert „Sprünge … bleiben authored Traversals“ und Klarheit darüber, „was übersprungen werden kann“.
  - Die Engine kennt aber kein Attribut „überspringbar“.
  - Bots springen nur über die je 4 authored Links (Easy nie).
- **Folgen:**
  - Menschen haben einen Bewegungsvorteil, den Bots nicht abbilden.
  - Visuell hohe Elemente wie die Helix-Terminals mit Kraftfeld oder die Foundry-Schilde verhalten sich wie niedrige Kanten.
  - **[Vermutung]** Ein Teil des Eindrucks „Kollision fühlt sich nicht sauber an“ entsteht aus dem Pop-out beim Landen auf einem Hindernis.
- **Entscheidung nötig (Kapitel 11):** Ist das gewollt? Siehe Empfehlung K1.

**B2 – Foundry Forge Heart: Grafik und Kollision widersprechen sich.**

![Foundry Forge Heart](annotated-foundry-forge.jpg)

- Laut Code-Kommentar ist der Forge Heart „flat floor“ mit vier Schilden (`flowCircuitV2.ts:117-121`).
- Die Grafik zeigt aber ein erhöhtes Achteck mit dicker Wand und vier orangefarbenen Brücken als Eingänge.
- Ergebnis: Die vier diagonalen Wandsegmente sind begehbar. Die Kollisionsblöcke `forge-north` und `forge-south` liegen genau auf den sichtbaren Nord- und Süd-Brückeneingängen.
- Damit wird die Gameplay-Regel durch das Bild aktiv falsch kommuniziert. Das ist der deutlichste Lesbarkeitsfehler der Premium-Maps.
- **Ähnlich, zu bestätigen:** Die Basis-Einfassungen (Metallrahmen mit Lichtleisten) haben keine Kollision (Zoom). Ob sie als niedrige Bodenkante gelesen werden, kann nur ein Mensch beurteilen.

**B3 – Temple: Stufen-Diagonalen und Scheinspalt.**

![Temple Stufen-Diagonale](annotated-temple-sw-staircase.jpg)

- Die vier Arenaecken bestehen aus je 6 Stufenrechtecken. Diagonal laufende Spieler bleiben an jeder Stufe kurz stehen; die Messung zeigt Hotspots `temple-rim-side-*` und `temple-rim-*-step-*`.
- Zwischen `court-south-*` und `roots-center-*` (beide Seiten) liegt ein **31,6 px** breiter Diagonalspalt. Er sieht offen aus, aber die Figur (32 px) passt nicht hindurch ([Bild](annotated-temple-micro-gap.jpg)).

**B4 – Helix: konkave Kerben am Rand.**

![Helix Hängen-Hotspots](annotated-helix-canopy-v2-snags.jpg)

- **Kerben:** 113 von 992 Wandkontakten enden bei diagonaler Eingabe im Stillstand (11,4 %, Foundry 0 %). Die gelben Punkte liegen an den Ecken des Kuppelrands, neben beiden Terminals und an den Basisgärten.
- **Ursache:** Die Grafik zeigt dort gerundete oder abgeschrägte Übergänge, die Kollision rechtwinklige Nischen.
- **Innenraum und Terminal-Kraftfelder:** Die Innenplanter sind dagegen vorbildlich: eng am Bild, einfach, gut lesbar. Die Kraftfelder kennzeichnen die nicht begehbaren Terminals korrekt (Zoom).

**B5 – Sichtfeld hängt von der Auflösung ab (Kamera).**

- **[Code]** `arenaCameraFit.ts` begrenzt nur die Mindestsicht (1280×720) und den Maximalzoom (1,05).
- Das ergibt sehr unterschiedliche Sichtflächen:

| Bildschirm | sichtbare Welt |
| --- | --- |
| 1366×768 | 1366×768 |
| 1920×1080 | 1920×1080 |
| 2560×1440 | ca. 2438×1371, also die **gesamte** Helix-Karte |

- **Folgen:**
  - Schwierigkeit und Informationslage hängen vom Monitor und vom Fenstermodus ab.
  - Kalibrierung ist so kaum reproduzierbar.
- Der Map-Guide priorisiert konstante Figurengröße. Für Fairness und Tempo-Kalibrierung ist aber eine **konstante Sichtfläche** wichtiger (Experiment E8).

**B6 – Ältere Maps.**

![Ältere Maps](sheet-legacy-maps-plain.jpg)

- Die vier älteren Maps sind technisch sauber (0 % Hängen, keine Taschen), visuell aber Prototyp-Niveau: Kachel-Optik und inkonsistente Perspektiven.
- Bei Grand Archive ist unklar, ob die dunklen Holzflächen oben und unten Boden oder Wand sind; laut Kollision sind sie begehbar.
- Bei Flank Switch liegen gezeichnete Rohre und Tanks teilweise ohne Kollision in der Spielfläche.

### 5.4 Was Helix konkret verbessert hat – und ob das ein Standard sein kann

| Helix-Maßnahme | Standardtauglich? |
| --- | --- |
| Kollision in nativen Masterbild-Pixeln, derselbe Transform wie der Renderer | **Ja, verbindlich** (Foundry hat es übernommen, Ergebnis 0 % Hängen) |
| Gameplay-Hindernisse als einfache Rechtecke **auch in der Grafik** (Art folgt Kollision) | **Ja, verbindlich**: Das Engine-Modell kann nur Rechtecke, also muss die Kunst rechtwinklig sein, wo Kollision ist |
| Geschlossene Außenmaske statt einzelner Flicken | **Ja** |
| Diagonale oder gerundete Ränder per Rechteckstufen | **Nein**: Das erzeugt die Kerben in Temple und Helix. Entweder rechtwinklige Ränder malen oder schräge Kollisionskanten einführen (Engine-Erweiterung K3) |
| Semantische Overlays für unklare Hindernisse (Kraftfeld) | **Ja, als Ausnahme**, wenn Bild und Regel nicht anders zusammenpassen |
| Sehr offener Innenraum (10 kleine Planter) | **Nein als Standard**: lesbar, aber taktisch dünn und offen für Rail; zudem kleinste Spielfläche |

### 5.5 Bewertung je Map (1 = schwach, 5 = sehr gut)

| Kriterium | Helix Canopy | Temple | Foundry | Training Crossing | Grand Archive | Flank Switch | Sunken Court |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| Visuelle Lesbarkeit | **5** | 3,5 (dunkle Palette) | 3,5 | 3 | 2 | 2,5 | 3 |
| Grafik ↔ Kollision | 4 | 3,5 | **2,5** (Forge) | 4 | 2,5 | 3 | 3,5 |
| Bewegungsfluss | 3,5 | 3,5 | **5** | 4,5 | 4 | 4,5 | 4,5 |
| Taktische Qualität | 2,5 (offen, wenig Deckung, kleine Fläche) | **4** | 3 (sehr offen, Rail) | 2 | 2 | 2,5 | 2,5 |
| Bot-Kompatibilität | 4 | 3,5 (CTF 4v4) | 3,5 (CTF 4v4) | 4 | 3 | 3 | 3 |
| Teamgrößen | **1v1–2v2** | 2v2–3v3 | 2v2–3v3 (4v4 TDM) | 1v1 | – | – | – |
| **Release-Reife** | **gut nach kleinen Fixes** | **gut nach Fixes** | **erst nach Forge-Fix** | Training/Dev | streichen | streichen | streichen |

### 5.6 Drei oder sieben Maps?

**Klare Empfehlung: drei.**

- Die Kartenauswahl zeigt heute schon nur die drei Premium-Maps. Die vier älteren sind nur per URL-Parameter erreichbar (`index.html:142-145`, versteckter Select).
- Das sollte offiziell werden: README, Release-Profil und Build schließen die Legacy-Maps aus und lagern ihre Assets aus. Das senkt zugleich die Buildgröße.
- Training Crossing kann als internes Testgelände bleiben.

### 5.7 Reproduzierbarer Qualitätsstandard für zukünftige Maps

Den bestehenden Map-Guide beibehalten und um diese **automatischen Gates** ergänzen (alle in diesem Audit bereits prototypisch umgesetzt):

1. **Scheinspalt-Detektor:** keine Lücke zwischen Solids zwischen 4 und 32 px, die an begehbare Fläche grenzt. Engstellen unter 48 px brauchen eine dokumentierte Absicht.
2. **Wall-Slide-Sonde:** Hängenbleiben bei diagonaler Eingabe in **höchstens 3 %** der Wandkontakte. Hotspots werden als Bild exportiert.
3. **Sprung-Inventar:** Jedes Solid bekommt ein Attribut `vault: "low" | "tall"`. Die Engine respektiert es, Bots kennen es, und die Kunst muss dazu passen (siehe K1).
4. **Offenheitsprofil:** Sichtlinienanteil bei 700–1100 px zwischen 10 und 25 %. Darüber liegt eine Rail-Dominanz vor, darunter droht Korridor-Enge.
5. **Fläche pro Figur:** mindestens 0,2 Mio. px² begehbare Fläche pro Figur für jede *angebotene* Teamgröße. Helix 2v2 = 0,19, Helix 3v3 = 0,13, Foundry 4v4 = 0,22.
6. **Objective-Fortschritt im Bot-Audit:** In CTF und One Flag mindestens eine Flaggenaufnahme in jedem Lauf, für jede angebotene Teamgröße.
7. **Kamera-Gate:** Die sichtbare Welt muss im Normsichtfeld (E8) Engagement-Reichweite und Bot-Wahrnehmung abdecken.

Dazu kommen **menschliche Prüfungen** (je 15 Minuten, protokolliert):

- **„Wände ablaufen“:** an jeder Außenkante entlang, diagonal in jede Ecke.
- **Blindtest:** Jemand ohne Vorwissen markiert auf dem Masterbild „Wand / Boden / überspringbar“. Danach mit der Kollision vergleichen. Abweichungen sind Stop-Gate-Fehler.
- **Ein 2v2-Match je Modus** mit kurzer Notiz zu Lesbarkeit und Hektik.

---

## 6. Bot-KI: Schwierigkeit und Fairness (Phase C)

### 6.1 Was die Schwierigkeitsstufen tatsächlich steuern [Code]

| Parameter | Easy (`casual`) | Normal | Hard (`strong`) | Quelle |
| --- | ---: | ---: | ---: | --- |
| Reaktionszeit (erster Schuss nach Zielwechsel) | 480 ms | 300 ms | 180 ms | `BotDifficulty.ts:72-131` |
| Wahrnehmungsradius | 780 px | 940 px | 1150 px | ebd. |
| Rail-Streuung (Faktor) | 1,65 | 1,0 | 0,62 | ebd. |
| Raketen-Vorhalt | 0,55 | 0,82 | 1,0 (perfekter linearer Abfang) | ebd., `TdmBotCombatController.ts:258-288` |
| Health suchen ab | 32 % | 58 % | 78 % | ebd. |
| Armor und Waffen suchen | nie | ja | ja, mit Reservierung | ebd. |
| Jump-Links | nie | teurer | bevorzugt | ebd. |
| Teamkoordination | nein | ja | ja, verteilt | ebd. |

**Was die Stufen *nicht* steuern**, also auf allen Stufen identisch ist [Code, selbst nachgeprüft]:

| Faktor | Verhalten | Quelle |
| --- | --- | --- |
| **Projektil-Ausweichen** | jedes anfliegende gegnerische Projektil im Umkreis von 180 px (Granate 190 px), sofort, jeden Frame, ohne Trefferprüfung | `BotLocalMovement.ts:15-96` |
| **Zielen mit Pulse, Shardcaster, Disc, Arc Lash** | exakte Richtung zum Ziel, ohne Streuung; Granate landet exakt auf der aktuellen Zielposition | `TdmBotCombatController.ts:84-95` |
| **Waffen-Interleaving** | Bots wählen jeden Frame irgendeine *bereite* Waffe. Pulse (160 ms) und Shardcaster (190 ms) laufen dadurch parallel. Menschen feuern genau eine Waffe; der erste gehaltene Trigger gewinnt | Bot: `BotCombatOpportunity.ts`; Mensch: `desktopWeaponControls.ts:70-87` |
| **Radar-Fallback** | Sieht der Bot niemanden, wählt er den nächsten Gegner *irgendwo* mit echter Position und läuft hin (feuert aber erst bei Sicht) | `BotTargetSelector.ts:99-128` |
| **Wahrnehmung durch Wände** | innerhalb von 165 px | `BotTargetSelector.ts:180` |
| **Gedächtnis** | 1250 ms; danach Radar | `BotTargetSelector.ts:194` |
| **Sichtfeld** | 360°, keine Blickrichtung | – |
| **Reaktionszeit nach Sichtverlust** | wird innerhalb des Gedächtnisfensters *nicht* erneut angewendet (Peeks werden sofort bestraft) | `TdmBotCombatController.ts:54-65` |

Zusätzlich gilt für Normal und Hard: Der Team-Koordinator verteilt Ziele mit Kenntnis aller echten Gegnerpositionen und Lebenspunkte (`BotTeamCoordinator.ts:124-171`).

**Was für den Menschen spricht** [Code]:

- Bots bleiben beim Schießen stehen.
- Sie halten bei Pulse, Disc und Shard nicht vor.
- Sie ziehen sich nie hinter Deckung zurück.
- Rail bevorzugen sie erst ab 520 px (`BotCombatOpportunity.ts:197-202`).
- Bots ziehen den Menschen **nicht** bevorzugt ins Visier; die Zielwahl kennt keine Human-IDs.

### 6.2 Duell-Experiment [Sim]

**Aufbau:**

- Echter `GameplayCoreRuntime` und echter `TdmBotController` auf Helix, 1v1, keine Pickups, Start mit Sichtlinie.
- Zwei Skript-Proxies:
  - **„gut“:** 250–350 ms Reaktion, ca. 2° Zielfehler, diszipliniertes Seitwärts-Strafen
  - **„durchschnittlich“:** 350–550 ms Reaktion, ca. 6° Zielfehler, unregelmäßige Bewegung mit Standphasen
- Je 40 Duelle pro Zeile; statistische Unschärfe ca. ±8 Prozentpunkte.
- „Ausweichen aus“ heißt: Die eigenen Projektile wurden nur in der Bot-Wahrnehmung ausgeblendet; der Code blieb unverändert.
- Skript: `tools/duelProxy.ts`, Daten: `data/duel-results.json`.

**Bot-Siegquote:**

| Proxy | Waffen | Distanz | Bot-Ausweichen | Easy | Normal | Hard |
| --- | --- | ---: | --- | ---: | ---: | ---: |
| durchschnittlich | Pulse | 300 | an | 40 % | 55 % | 50 % |
| durchschnittlich | Pulse | 300 | **aus** | 35 % | 33 % | 38 % |
| durchschnittlich | Pulse | 160 | an | 48 % | 60 % | 68 % |
| durchschnittlich | **Pulse + Shard** | 300 | an | **75 %** | **83 %** | **78 %** |
| gut | Pulse | 300 | an | 3 % | 0 % | 0 % |
| gut | Shard | 300 | an | 20 % | 40 % | 55 % |
| gut | **Pulse + Shard** | 300 | an | **68 %** | **68 %** | **80 %** |

**Interpretation:**

1. **Die Schwierigkeitsachse trennt kaum.** Bei gleicher Ausrüstung liegt Easy oft nur 10–15 Punkte unter Hard, teils gar nicht. Erst auf kurze Distanz (Reaktionszeit) entsteht eine sichtbare Staffel.
2. **Waffen-Interleaving ist der stärkste Einzelfaktor.** Mit zwei Automatikwaffen verdoppelt sich die Siegquote des Bots, auf *jeder* Stufe.
   - Helix führt Pulse und Shardcaster im regulären Roster.
   - Damit betrifft das Quick Start und Proving-Match 1, also die ersten Matches nach dem Qualifier.
   - Der Qualifier selbst hat nur Arc Lash, Pulse und Rakete (`qualifier.ts:190`).
3. **Perfektes Ausweichen** macht gegen durchschnittliche Spieler 15–20 Punkte aus.
4. **Bots sind zugleich ausnutzbar:** Wer diszipliniert seitwärts strafet, schlägt Pulse-Bots aller Stufen, weil sie nicht vorhalten.
5. **Zusammen ergibt das das ungünstigste Profil für Spielspaß:** Bots sind für Einsteiger übermächtig und für disziplinierte Spieler schematisch schlagbar. Eine Stufenwahl gleicht das kaum aus.

**[Vermutung zu deiner Pulse-Beobachtung]:**

- Im Qualifier kämpfen Easy-Bots ohne Shardcaster; im folgenden Helix-Karrierematch feuern Normal-Bots Pulse und Shard verschränkt.
- Die *wahrgenommene* Feuerdichte steigt dadurch deutlich, obwohl die eigene Pulse-Kadenz identisch ist (das hat dein lokaler Test bereits bewiesen).

### 6.3 Difficulty-Wiring im Produkt [Code]

| Pfad | Format | Eigene Bots | Gegner |
| --- | --- | --- | --- |
| Qualifier | Helix TDM 2v2, 90 s, First to 20, Roster Arc Lash/Pulse/Rakete | Easy | Easy |
| Quick Start | **Helix TDM 3v3** | Normal | Normal |
| Custom Match | frei, Standard Normal | wählbar | wählbar |
| Proving (3 Matches, 2v2) | Helix TDM → Temple One Flag → Foundry CTF | Normal | Normal, Normal, Normal |
| Contender (3 Matches, 2v2) | Helix One Flag → Foundry TDM → Temple CTF | Normal | Normal, Normal, **Hard** |
| Apex (gesperrt) | – | – | Hard |

**Bewertung:**

- **Der Sprung vom Qualifier zum ersten Karrierematch ist zu groß.** Easy ohne Shard wird zu Normal mit Pulse+Shard und koordinierten Zielen.
- Quick Start ist mit 3v3 auf der kleinsten Map die hektischste Konfiguration im ganzen Spiel. Gleichzeitig ist es der Ein-Klick-Einstieg für neue Spieler.
- Easy ist für Anfänger **nicht** geeignet, weil die Faktoren aus Kapitel 6.1 voll greifen.
- Normal ist für Durchschnittsspieler vermutlich frustrierend, sobald zwei Automatikwaffen im Spiel sind. **[Vermutung, menschlich zu prüfen]**

### 6.4 Teamkameraden und Gegner

- Wingmen laufen über denselben Code. Archetypen (`assault`, `guardian`, `objective`, `all-rounder`) beeinflussen Ziel-, Rollen- und Positionsgewichte, nie Wahrnehmung, Reaktion oder Zielen.
- Das ist fair, aber ein guter Wingman braucht andere Eigenschaften als ein guter Gegner:

| Gegner-Bot (soll) | Wingman (soll) |
| --- | --- |
| lesbar: kündigt Angriffe an, macht erkennbare Fehler, hat Lücken | verlässlich: bleibt in Rufweite, folgt Kommandos sichtbar, deckt den Rücken |
| Fairness über Information: nur, was er „sehen“ oder „hören“ kann | **darf** dem Spieler Informationen geben: entdeckte Gegner als HUD-Ping |
| Schwierigkeit über Zielfehler, Reaktion, Ausweichwahrscheinlichkeit | Stärke über Teamplay, nicht über Kills; stiehlt keine Pickups, die der Spieler braucht |

- **Konkreter Vorschlag:** Die Wahrnehmungsvorteile der Bots für das *eigene* Team in Spielerinformation verwandeln, zum Beispiel als Callout-Pings „Gegner Nord“ oder als Pfeil am Bildschirmrand.
- Teamkommandos gibt es heute nur in Classic CTF (`GameplayV2Scene.ts:258-284`). In TDM und One Flag hat der Spieler keinen Einfluss auf Wingmen.

### 6.5 Vorschläge zur Kalibrierung (Startwerte für Experimente, keine Endwerte)

Grundsatz: **erst Regelgleichheit herstellen, dann menschliche Fehler einbauen, dann Stufen staffeln.** Keine HP- oder Schadensboni.

| Hebel | Easy | Normal | Hard | Umsetzung |
| --- | --- | --- | --- | --- |
| **Waffenwahl wie ein Mensch:** eine aktive Waffe, Mindesthaltedauer, Wechselzeit | 1200 ms halten | 800 ms | 500 ms | im Bot-Combat-Controller; alternativ eine globale Waffenwechselzeit für alle (E2) |
| **Ausweichen:** Wahrscheinlichkeit und Reaktion, nur bei vorhergesagtem Treffer | 15 % / 450 ms | 45 % / 300 ms | 75 % / 180 ms | `BotLocalMovement.ts`, Profilfeld |
| **Zielfehler für Direktwaffen** (σ, skaliert mit Distanz und Quergeschwindigkeit des Ziels) | 9° | 5° | 2,5° | `rotateDirection` existiert bereits (`TdmBotCombatController.ts:84-88`) |
| **Vorhalt für Pulse und Disc**, mit Fehler | 0,2 | 0,6 | 0,9 | bestehende Intercept-Funktion |
| **Wahrnehmung** höchstens sichtbare Normbreite (E8) | 650 | 820 | 950 | Profilwert |
| **Wand-Sinn** (Radius) | 0 | 80 | 120 | `BotTargetSelector.ts:180` |
| **Radar-Fallback** ersetzen durch „letzte bekannte Position, dann Suche über Landmarken“ | ja | ja | ja | `BotTargetSelector.ts:99-128` |
| **Koordinator** nur mit wahrgenommenen bzw. geteilten Informationen | – | ja | ja | `BotTeamCoordinator.ts` |
| **Reaktion erneut nach Sichtverlust** von mehr als 400 ms | 100 % | 60 % | 40 % | analog zum Rail-Gate |
| **Feuerpausen** (Burst/Pause) | 0,8–1,2 s / 0,6 s | 1,2–1,8 s / 0,4 s | keine | neuer kleiner Zustand |
| **Bedrohungs-Token:** höchstens so viele Bots feuern gleichzeitig auf den Menschen | 1 | 2 | 3 | Koordinator; klassische „Attack-Token“-Technik |

**Validierung mit Menschen** (vor dem Test versioniert festlegen):

- Owner plus möglichst 5–10 externe Spieler.
- Je 3 Referenz-Slice-Matches pro Stufe, in zufälliger Reihenfolge.
- Nach jedem Match vier Fragen auf einer Skala von 1 bis 7: Schwierigkeit, Fairness, Hektik, Lust auf noch ein Match.
- Telemetrie: Tode pro Minute, mittlere Lebenszeit, Schaden von außerhalb des Bildschirms, Treffer- und Ausweichquoten beider Seiten.

**Zielkorridore:**

| Stufe | Ziel |
| --- | --- |
| Easy | Neueinsteiger gewinnt mindestens 60 %, K/D mindestens 1,0, Fairness mindestens 5 |
| Normal | Durchschnittsspieler gewinnt 40–55 %, Hektik höchstens 4 |
| Hard | Durchschnittsspieler gewinnt 15–30 %, Fairness mindestens 4,5 |

**Bot-gegen-Bot-Ergebnisse sind dafür kein Nachweis.** Der Duell-Proxy ist nur ein schneller, reproduzierbarer Regressionstest für die Richtung der Änderung.

---

## 7. Spieltempo und Combat Feel (Phase D)

### 7.1 Faktenlage [Code/Sim]

| Faktor | Wert | Einordnung |
| --- | --- | --- |
| Laufgeschwindigkeit | 212 px/s; 9 s, um eine 1920-px-Bildbreite zu durchqueren | **moderat**, nicht das Hauptproblem |
| Beschleunigung | 0,15 s auf 90 %, Stopp 0,5 s | direkt und „twitchy“, aber präzise |
| Lebenspunkte und Rüstung beim Spawn | 100 HP, 0 Armor, 0 Munition | sehr verwundbar |
| Time to Kill gegen 100 HP | Pulse 1,44 s · Arc Lash 1,6 s · Rakete 2,0 s · Rail 2,5 s · Disc mit Abpraller **0,85 s** | hoch letal |
| Burst-Kombos ohne Wechselzeit | Rail + Arc Lash 120 Schaden, Rail + Rakete 130 Schaden in 1–2 Frames | Sofort-Tode ohne Reaktionschance |
| Kaum ausweichbar | Rail (Hitscan), Arc Lash (Auto-Ziel 360°, 136 px), Shardcaster (Zielsuche 2,1 rad/s, schneller als jede Ausweichbewegung) | Tode fühlen sich unvermeidbar an |
| Respawn | 4 s, danach 2 s Spawnschutz | kurz |
| Weg Spawn → Mitte | Helix 3,4 s · Temple 4,7 s · Foundry 5,2 s | erster Kontakt 1,4–3,8 s nach dem Spawn |
| **Ausfall pro Tod** | 4 s Respawn + 3–5 s Weg = **7–9 s** | ständiger Wechsel aus Sterben und Wiedereinstieg |
| TDM-Format | 120 s, First to 10, **unabhängig von der Teamgröße** | 4v4: 16–17 Kills pro Minute → Ende nach ca. 45–70 s |
| Gleichzeitige Bedrohungen | Quick Start 3v3 auf 0,77 Mio. px², also **0,13 Mio. px² pro Figur** (Foundry 2v2: 0,43) | sehr dicht |
| Schaden von außerhalb des Bildes | Rail 1100 px, Hard-Wahrnehmung 1150 px; die sichtbare Breite ist auflösungsabhängig (±683 bis ±960 px) | Tode ohne sichtbare Ursache |
| Steuerung | 7 Waffentasten + Mausrad + Sprung + 3 Kommandos | für Einsteiger viel; das Mausrad-Modell ist gut |

**Browser-Nachweise** (Videos sind keine Menschentests, der Proxy spielt stur ein Muster):

- `videos/foundry-tdm-4v4-normal-proxy.webm`: Endstand 6:10 nach rund 45 s Spielzeit (Ergebnisbild).
- `videos/helix-tdm-2v2-normal-proxy.webm`: 5 Kills in 41 s.
- `videos/temple-ctf-2v2-casual-idle.webm`: Spieler steht still in der Basis, Easy-Bots. Nach 41 s noch 0:0, Spieler bei 30 HP.

### 7.2 Combat Feedback, Trefferlesbarkeit, HUD

- **Stärken:** klares HUD, eindeutige aktive Waffe, Respawn-Countdown, Ergebnis-Bildschirm mit Impact-Werten; Cover-Impacts in Temple.
- **Lücken:**
  - keine Schadensrichtungs-Anzeige
  - keine Bedrohungsanzeige am Bildschirmrand für Gegner außerhalb des Bildes
  - Figuren sind mit 32 px Durchmesser klein, während viele Projektile gleichzeitig unterwegs sind
  - die Todesursache wird nicht erklärt („Railgun von Rot BOT 1, außerhalb des Bildes“)
  - **[Vermutung]** Weil Audio-Feedback bewusst bis Phase 9 eingefroren ist, fehlt ein wesentlicher Teil des Treffergefühls. Combat Feel lässt sich so nur begrenzt beurteilen.

### 7.3 Drei Ansätze

**A – Schnelles Arena-Gameplay behalten, Bots und Kampfdruck entschärfen.**

- **Inhalt:**
  - Bot-Fairness-Paket (Kapitel 6.5)
  - Bedrohungs-Token
  - Schadensrichtung und Randindikatoren
  - Rail-Reichweite höchstens Normsichtbreite
  - Matchformat nach Teamgröße
- **Vorteil:** Die Identität („Move fast“) bleibt; das Problem wird dort gelöst, wo es objektiv entsteht.
- **Nachteil:** Die Letalität bleibt hoch; für Gelegenheitsspieler kann es trotz fairer Bots hektisch bleiben.
- **Identität:** unverändert.

**B – Allgemeines Tempo moderieren.**

- **Inhalt:**
  - Laufgeschwindigkeit −10 %
  - Projektilgeschwindigkeiten −10 %
  - Time to Kill +30 % (zum Beispiel 50 Armor beim Spawn oder 125 HP)
  - Respawn 4 s → 3 s, weil längeres Überleben den Ausfall ausgleicht
- **Vorteil:** spürbar ruhiger für alle.
- **Nachteil:**
  - Viele Werte ändern sich auf einmal, dadurch schwer zu kalibrieren.
  - Es droht ein zähes Gefühl.
  - Das Problem der Bot-Asymmetrie bleibt ungelöst.
- **Identität:** Richtung „taktischer Top-down-Shooter“.

**C – Kombination aus Regeln, Bots und Mapgestaltung (empfohlen).**

- **Inhalt:**
  - A vollständig
  - eine **gemeinsame Waffenwechselzeit** für alle (ca. 250 ms), die Burst-Kombos beendet
  - **Arc Lash nur innerhalb eines Zielkegels.** Ein Halbwinkel von 35° ist bereits konfiguriert (`V1WeaponConfig.ts:35`), wird aber nur an den Effekt weitergegeben und nicht für die Trefferwahl genutzt (`v1Weapons.ts:257-293`)
  - Startrüstung 25
  - TDM-Limit und -Dauer nach Teamgröße
  - Helix: 2–4 zusätzliche Sichtlinienbrecher und der Hinweis „1v1–2v2 empfohlen“
- **Vorteil:**
  - Jede Änderung adressiert eine gemessene Ursache.
  - Das Spiel bleibt schnell, Tode werden aber lesbar und vermeidbar.
- **Nachteil:** Arc Lash verliert etwas Einsteiger-Freundlichkeit. Ausgleich: einen großzügigen Halbwinkel (35–45°) für alle wählen, statt je Schwierigkeit unterschiedliche Regeln einzuführen.
- **Identität:** Die Kernidentität bleibt, wird aber skill-lesbarer.

**Empfehlung:** C, umgesetzt in der Reihenfolge der Experimente unten. B nur, falls nach A+C die Hektik-Bewertung weiter über 4 liegt.

---

## 8. Gameplay-Experimente

Jedes Experiment ändert **eine** Parametergruppe. Gemessen wird am Referenz-Slice (Kapitel 13) mit dem Duell-Proxy als schneller Regressionstest und mit Owner-Matches samt Telemetrie als eigentlichem Urteil.

| # | Experiment | Hypothese | Erwartete Wirkung | Messung / Abbruch |
| --- | --- | --- | --- | --- |
| **E1** | Bots: eine aktive Waffe, Mindesthaltedauer (Regelgleichheit) | Interleaving ist der stärkste unfaire Vorteil | Bot-Sieg im Pulse+Shard-Proxy-Duell sinkt von ca. 75–80 % auf das Niveau eines Waffen-Duells (ca. 40–55 %) | Proxy-Duell; Owner: weniger „Projektilwand“ |
| **E2** | Globale Waffenwechselzeit 250 ms für alle | Burst-Sofort-Tode erzeugen Unfairness-Gefühl | Kein Tod in weniger als 250 ms mehr möglich; Time to Kill der Kombos +0,25 s | Telemetrie: Anteil Tode unter 300 ms nach erstem Treffer |
| **E3** | Ausweichen: Wahrscheinlichkeit, Reaktion, Trefferprüfung je Stufe | Sofortiges Ausweichen macht Projektilwaffen nutzlos | Treffer des Proxy auf Easy +30–50 % relativ | Proxy-Trefferquote; Owner: „meine Schüsse treffen“ |
| **E4** | Zielfehler und Vorhalt für Direktwaffen je Stufe | Die Stufen trennen sonst nicht | Staffel Easy < Normal < Hard mit mindestens 20 Punkten Abstand in der Bot-Siegquote | Proxy-Duelle aller Stufen |
| **E5** | Informationsfairness: kein Radar, Wand-Sinn je Stufe, Koordinator nur mit wahrgenommenen Infos | Flanken und Verstecken muss sich lohnen | Mehr „Überraschungs-Kills“ des Menschen, weniger Tode von hinten | Telemetrie: Tode durch nicht gesehene Gegner |
| **E6** | Matchformat: TDM-Limit und -Dauer nach Teamgröße (z. B. 1v1: 10 Kills / 4 min, 2v2: 15 / 5 min, 3v3: 20 / 6 min) | Kurze Matches verstärken Hektik und Zufall | Matchdauer 3–6 min, weniger Zufallssiege | Matchdauer, „Noch ein Match?“-Frage |
| **E7** | Bedrohungs-Token (Easy 1 / Normal 2 / Hard 3) | Mehrfachbeschuss ist der Hauptauslöser von Überforderung | Weniger Tode in unter 1 s; Hektik −1 Punkt | Telemetrie: Anzahl Angreifer pro Tod |
| **E8** | Normsichtfeld (z. B. 1700×956 Welt, Zoom nach Auflösung) plus Randindikatoren | Schaden von außerhalb des Bildes ist unfair; Kalibrierung muss vom Monitor unabhängig sein | Gleiche Informationslage auf allen Monitoren | Anteil Schaden von außerhalb des Bildes unter 5 % |
| **E9** | Arc Lash mit Zielkegel (Halbwinkel 35–45°) | Automatische 360°-Treffer verwischen Skill und erzeugen „Woher kam das?“ | Nahkampf wird bewusster; Wirkung auf Einsteiger ist zu beobachten | Owner-Feedback; Arc-Lash-Kills pro Match |
| **E10** | Startrüstung 25 (Time to Kill +25 %) | Längeres Überleben senkt die Hektik | Mittlere Lebenszeit +20–30 % | Telemetrie, Hektik-Frage |
| **E11** | *(nur falls nötig)* Laufgeschwindigkeit −10 % | Restliche Hektik kommt aus der Bewegung | ruhigeres Gefühl, aber Gefahr von Trägheit | A/B im Owner-Test |
| **E12** | Quick Start auf 2v2 Foundry oder Temple statt 3v3 Helix | Der Einstieg ist zu dicht | geringere Dichte beim ersten Eindruck | Owner und externe Erstspieler |

**Reihenfolge:**

1. **Zuerst E1 → E3 → E4 → E5.** Das ist reine Bot-Seite und berührt keine Spielerregeln.
2. **Dann E6 und E7** (Struktur und Druck).
3. **Danach E8, E2, E9, E10** (Regeln für alle).
4. **E11 zuletzt.**

**Hinweis zur Messung:** Die in der lokalen Roadmap vorgemerkte „aufgezeichnete Owner-Spieltest“-Telemetrie ist dafür die richtige Grundlage. Sie sollte vor E6 gebaut werden. Ergänzungen:

- Schaden von außerhalb des Bildes
- Anzahl der Angreifer beim Tod
- Zeit vom ersten Treffer bis zum Tod
- Ausweich- und Trefferquoten der Bots

---

## 9. Produktqualität und Releaseumfang (Phase E)

### 9.1 Bewertung der Systeme

| System | Mehrwert | Bewertung |
| --- | --- | --- |
| Qualifier (Ein-Klick-Onboarding) | hoch | gut. Er vermittelt Bewegung, Zielen, Pickup und Sprung, aber nicht Ausweichen und Deckung. 90 s mit First to 20 ist sinnvoll ruhig. Der Sprung zum ersten Karrierematch ist zu steil (Kapitel 6.3). |
| Quick Start | hoch | Konzept gut, Konfiguration falsch gewählt (3v3 auf der kleinsten Map, E12) |
| Custom Match | mittel | vollständig und gut strukturiert; 4v4 sollte als „Chaos“ gekennzeichnet oder je Modus begrenzt werden |
| League Proving + Contender | hoch | sechs Matches sind ein runder Umfang für einen ersten Release |
| Recruitment und Archetypen | mittel | sauber umgesetzt; ob man es *spürt*, ist unbelegt. Kein weiterer Ausbau vor dem Spieltest. |
| **Apex** | gering vor der Kern-Kalibrierung | **verschieben**, als späteres Update („Season 2“) |
| Teamkommandos | mittel | nur in CTF; mindestens „Folgen“ sollte in allen Modi funktionieren |
| Mobile/Touch | gering für den Release | im Release-Profil ausblenden, Code behalten |
| Sieben Maps | negativ (Qualitätsgefälle) | auf drei reduzieren |

### 9.2 Technische Stabilität und Performance

- **Stabilität:** alle Gates grün; die Bot-Entscheidung kostet laut 270-Audit pro Frame im p95 0,5–2,7 ms (4v4 Helix am höchsten).
- **Echte Geräte:** Profiling auf schwacher Hardware steht noch aus [Doku].
- **Buildgröße:** 90 MB `dist` (Assets 88 MB, davon `jungle-temple` 36 MB und `map-previews` 14 MB). Der Phaser-Chunk hat 1,46 MB. Für CrazyGames sind Auslagerung und Lazy Loading Pflicht (die Roadmap-Phase 7 deckt das ab).

### 9.3 Asset- und Lizenzrisiken

- **Audio, zwingend vor jeder weiteren öffentlichen Verbreitung:**
  - Ursprüngliche Dateinamen deuten auf Doom (`doom_sniper_smg_crit`, `imp death 2`), Quake (`quake_rpg_fire`) und Team Fortress 2 (`syringegun_reload_*`) hin.
  - Die Dateien sind eingecheckt und werden öffentlich ausgeliefert.
  - **Empfehlung:** alle 17 Dateien ersetzen, durch selbst erzeugte Sounds (z. B. sfxr/jsfxr) oder nachweisbar CC0-lizenzierte Quellen mit dokumentierter Herkunft. Umbenennen ändert nichts am Recht.
  - Als **Sofortmaßnahme** sollte erwogen werden, die eindeutig auffälligen Dateien schon vor Phase 9 aus dem öffentlichen Build zu nehmen.
- **Bilder:**
  - Laut `ASSET_PROVENANCE.md` stammen sie aus ChatGPT/ImageGen; für ältere Assets fehlen Einzelprompts.
  - Das Risiko ist niedriger, aber vor einem kommerziellen Release nachzudokumentieren.
- **Markennamen:** keine Unreal-Tournament-Namen oder -Assets gefunden.

### 9.4 Releaseweg

- **Browser-Portale zuerst** (CrazyGames, dann Kongregate/Y8): passt zu Desktop, Bots und kurzen Sessions.
  - Voraussetzungen: Kern-Kalibrierung, Audio-Ersatz, Buildgröße.
- **Steam später:**
  - Erst nach positiven Portal-Daten.
  - Benötigt Wrapper (z. B. Electron/Tauri), Optionen (Grafik, Tastenbelegung), Controller-Fragen und Store-Assets.
  - Der Wettbewerb mit Arena-Shootern ist dort deutlich härter.

### 9.5 Empfehlung zum endgültigen Releaseumfang

| Kategorie | Inhalt |
| --- | --- |
| **Zwingend notwendig** | 3 Premium-Maps; TDM, One Flag, Classic CTF mit Teamgrößen je Modus (TDM 1v1–3v3, One Flag 2v2–3v3, CTF 2v2–3v3); Qualifier; Quick Start; Custom Match; Proving + Contender; kalibriertes Easy/Normal/Hard; Bot-Regelgleichheit; Kollisionsfixes B2–B4 und eine Entscheidung zu B1; Audio-Ersatz; Desktop-Release-Profil; Portal-Build unter 50 MB |
| **Hoher Mehrwert** | Schadensrichtung und Randindikatoren; Normsichtfeld; Owner-Telemetrie; Wingman-Callouts; Matchformat nach Teamgröße; „Folgen“-Kommando in allen Modi |
| **Optional** | 4v4 als „Chaos“-Option in TDM; Archetyp-Feinschliff; animierte Terminal-Kraftfelder; Training Crossing als Übungsplatz |
| **Streichen oder verschieben** | Apex (als Update); vier Legacy-Maps (aus dem Build); Mobile als Release-Feature; neue Waffen, Maps oder Modi; Steam (nach dem Portal); Sechs-Team-Ligen |

---

## 10. Priorisierte Roadmap

Aufwand in Entwickler-Tagen (mit KI-Unterstützung, grobe Spanne). „Abh.“ = Abhängigkeit.

| # | Arbeitspaket | Klasse | Aufwand | Abh. | Abnahmekriterien |
| --- | --- | --- | --- | --- | --- |
| **R0** | Hausputz: lokalen Drop-Fix bewusst committen; README, Map-Guide und Audit-Status korrigieren; Duell-Proxy und Map-Sonden ins Repo übernehmen | hoher Mehrwert | 1 | – | Doku stimmt mit dem Code überein; Sonden laufen in `npm test` oder als Skript |
| **R1** | **Bot-Fairness-Paket** (E1, E3, E4, E5) mit neuen Profilfeldern | zwingend | 4–7 | R0 (Sonden) | Proxy-Duelle: Easy < Normal < Hard mit mindestens 20 Punkten Abstand; Pulse+Shard-Vorteil höchstens 10 Punkte; 270-Audit 0 kritisch; alle Tests grün |
| **R2** | **Owner-Telemetrie** (lokaler Export) | zwingend | 2–3 | – (parallel zu R1) | Export pro Match: Tode/min, Lebenszeit, Angreifer pro Tod, Schaden von außerhalb des Bildes, Trefferquoten |
| **R3** | **Matchformat und Druck** (E6, E7, E12) | zwingend | 2–4 | R1, R2 | Matchdauer 3–6 min; Owner-Hektik höchstens 4 von 7; Quick Start mit Dichte von mindestens 0,2 Mio. px² pro Figur |
| **R4** | **Kollision und Lesbarkeit** der Premium-Maps: Entscheidung K1 (Sprungregel), Foundry-Forge-Fix, Temple-Spalt und Diagonalen, Helix-Kerben; neue Map-Gates (Kapitel 5.7) | zwingend | 3–6 | Entscheidung K1 | Scheinspalte 0; Hängen höchstens 3 %; Blindtest ohne Widerspruch; bestehende Map-Tests grün |
| **R5** | **Regel-Feinschliff für alle** (E8, E2, E9, E10) | hoher Mehrwert | 3–5 | R3 | Schaden von außerhalb des Bildes unter 5 %; keine Tode unter 250 ms durch Kombos; Owner-Fairness mindestens 5 von 7 |
| **R6** | **Audio-Ersatz** der 17 WAVs plus Basis-Trefferfeedback | zwingend | 2–4 | – (parallel möglich) | Für jede ausgelieferte Datei ist die Herkunft dokumentiert; Treffer, Schaden und Tod sind hörbar unterscheidbar |
| **R7** | **Scope schneiden:** Legacy-Maps aus dem Build, Apex aus dem Release, Mobile ausblenden | zwingend | 1–2 | – | Build ohne Legacy-Assets; UI und README ohne Apex-Versprechen |
| **R8** | Externe Spieltests (5–10 Personen) am Referenz-Slice und am Qualifier | zwingend | 2–3 + Testzeit | R1–R5 | Zielkorridore aus Kapitel 6.5 erreicht oder bewusst angepasst |
| **R9** | Bestehende Phase 7 – Portal-Build | zwingend | 4–8 | R7 | unter 50 MB gesamt, unter 20 MB bis Gameplay; SDK nur über `PlatformServices` |
| **R10** | Bestehende Phase 8 – RC-QA | zwingend | 3–5 | R9 | wie in der Roadmap, ergänzt um Normsichtfeld und Map-Gates |
| **R11** | Phase 9 – Feinmix und Polish | zwingend | 3–5 | R10 | wie in der Roadmap |

**Grobe Gesamtspanne bis zum Release Candidate:** ca. 30–55 Entwickler-Tage plus Testzeit. Das ist eine Planungsannahme; die größte Unsicherheit sind die Ergebnisse von R8.

---

## 11. Offene Fragen und fehlende Nachweise

**Entscheidungen, die nur du treffen kannst:**

- **K1 – Sprungregel:** Sollen Spieler jedes Hindernis überspringen können? Es gibt drei Wege:
  - (a) ja, dann alle Deckung visuell niedrig und Bots ebenfalls frei springen lassen
  - (b) nein, nur Hindernisse mit `vault: "low"` sind überspringbar, und die Kunst passt dazu (**empfohlen**)
  - (c) Sprung ignoriert Solids gar nicht mehr, nur noch Gaps
- **K2 – Arc Lash:** Ist das 360°-Auto-Ziel eine bewusste Einsteigerhilfe? Davon hängt E9 ab.
- **K3 – Diagonalen:** Rechtwinklige Kunst (billig) oder schräge Kollisionskanten (Engine-Erweiterung, ca. 2–4 Tage plus Bot-Navigation)?
- **K4 – Foundry:** Sind Forge-Rand und Basis-Einfassungen als begehbarer Boden gemeint? Dann muss die Grafik angepasst werden, sonst die Kollision.
- **K5 – Zielgruppe:** Gelegenheitsspieler (Portal) oder Arena-Shooter-Veteranen? Das bestimmt, ob Normal sich an 45 % oder 55 % Siegquote orientiert.
- **K6 – Apex:** bestätigen, dass er aus dem ersten Release fällt.

**Fehlende Nachweise:**

- Kein menschlicher Spieltest in diesem Audit; keine externe First-Run-Beobachtung im ganzen Projekt.
- Duell-Proxy: nur 1v1 auf Helix, 40 Duelle pro Zeile, Skriptverhalten. Echte Menschen zielen und bewegen sich anders. Die Tendenz ist belastbar, die absoluten Prozentwerte sind es nicht.
- Das Hängen-Maß der Wall-Slide-Sonde ist eine Heuristik; ein Teil der Stopps an echten Innenecken ist physikalisch korrekt.
- Lesbarkeit von Foundry-Basisrahmen, Grand-Archive-Holzflächen und Terminal-Kraftfeldern: nur ein Mensch kann sie beurteilen.
- Performance auf echter schwacher Hardware und anderen Browsern ungeprüft.
- Audio-Feedback in den Videos nicht bewertet (Aufnahmen ohne Ton, `sfx=off`).
- Rechtsstatus aller Bild-Assets ohne Einzelprompts.
- Karriere-Motivation, Recruitment-Relevanz und Wiederspielwert: nur strukturell geprüft, nicht erlebt.

---

## 12. Die nächsten drei Arbeiten

1. **Bot-Fairness-Paket (R1, mit Sonden aus R0).**
   - **Inhalt:** Waffen-Regelgleichheit, Ausweichen je Stufe, Zielfehler und Vorhalt je Stufe, Informationsfairness.
   - **Warum zuerst:**
     - Das ist der größte gemessene Hebel.
     - Er ist rein auf Bot-Seite und berührt keine Spielerregeln.
     - Ohne ihn ist jede andere Kalibrierung verfälscht.
   - Der Duell-Proxy wird dabei zum Regressionstest.
2. **Owner-Telemetrie plus Matchformat- und Druck-Experimente am Referenz-Slice (R2 + R3).**
   - **Inhalt:** Matchdauer und Limit nach Teamgröße, Bedrohungs-Token, Quick-Start-Konfiguration.
   - **Warum:** So werden aus „fühlt sich hektisch an“ messbare Werte, die du in deinen eigenen Matches prüfen kannst.
3. **Kollisions- und Lesbarkeitsbereinigung der drei Premium-Maps (R4).**
   - **Inhalt:** Entscheidung K1, Foundry-Forge-Fix, Temple-Spalt und -Diagonalen, Helix-Kerben, neue automatische Map-Gates.
   - **Warum:** Das sind klar abgegrenzte, sichtbare Qualitätsgewinne, und die Gates verhindern Rückfälle bei jeder künftigen Map.

**Parallel und klein, aber zwingend:** die auffälligen Audio-Dateien aus dem öffentlichen Build nehmen (Teil von R6).

---

## 13. Gameplay-Referenz-Slice

| Element | Wahl | Begründung |
| --- | --- | --- |
| **Map** | **Helix Canopy** | Sie ist das Erste, was jeder Spieler sieht (Qualifier, Quick Start, Proving 1), visuell die klarste Map und für 1v1/2v2 entworfen. Sie enthält zugleich die wichtigsten Problemtreiber (Pulse+Shard, offene Rail-Linien, kleine Fläche); daran lässt sich jede Verbesserung direkt messen. |
| **Modus** | **Team Deathmatch** | reiner Kampf ohne Objective-Rauschen; Combat Feel und Bot-Fairness sind isoliert beurteilbar |
| **Teamkonfiguration** | **2v2** (du + 1 Wingman gegen 2 Bots) | Zielgröße der Map; enthält Wingman- und Gegnerverhalten; nach heutigem Matchformat 0,19 Mio. px² pro Figur |
| **Bot-Profil** | **Normal** (beide Teams) | Standard in Karriere und Custom Match; muss für Durchschnittsspieler motivierend sein |
| **Matchformat (zu testen)** | 5 min, First to 15 | E6 |

**Definition „gewünschtes Spielerlebnis“** (vor dem Test festschreiben):

- Ein durchschnittlicher Spieler gewinnt 40–55 % der Matches.
- Mittlere Lebenszeit mindestens 20 s.
- Unter 10 % der Tode innerhalb 1 s nach dem ersten Treffer.
- Unter 5 % des Schadens kommt von außerhalb des Bildes.
- Hektik höchstens 4 von 7, Fairness mindestens 5 von 7, „Noch ein Match?“ mindestens 5 von 7.

Alle anderen Inhalte (Temple, Foundry, One Flag, CTF, Easy/Hard, 3v3) werden anschließend **relativ zu diesem Slice** gemessen: dieselbe Telemetrie, derselbe Fragebogen, dieselben Proxy-Duelle.

---

## Anhang: Belege und Reproduktion

> Repo-Kopie: Die folgenden Dateien gehören zum lokalen Beweisarchiv des Owners und liegen nicht im Repository. Die Messwerkzeuge sind als `npm run bot:duel` und `npm run map:probe` reproduzierbar.

| Datei | Inhalt |
| --- | --- |
| `audit-evidence/maps/*-plain/collision/clearance/landmark.jpg` | alle 7 Maps, 1600×800, Debug-Overlays aus dem echten Build |
| `audit-evidence/annotated-*.jpg` | annotierte Befunde B2–B4 und Hängen-Hotspots je Premium-Map |
| `audit-evidence/zoom-*.jpg` | Detailausschnitte |
| `audit-evidence/sheet-legacy-maps-*.jpg` | Übersicht der vier älteren Maps |
| `audit-evidence/videos/*.webm` | drei 45-s-Clips (Headless-Chromium, Skript-Proxy bzw. Idle) mit End-Screenshots |
| `audit-evidence/data/` | Testzusammenfassung, Map-Analyse, Wall-Slide-Daten, Duell-Ergebnisse, Bot-Audit-Berichte (45 und 270 Läufe) |
| `audit-evidence/tools/` | alle Analyse-Skripte. Sie erwarten einen Klon des Repos unter `../ctf-main` relativ zum Tools-Ordner; Start mit `node --import tsx <skript>` aus dem Klon heraus. Die Capture- und Record-Skripte erwarten `vite preview` auf Port 5199. |

Keine dieser Dateien liegt im Projekt-Repository. Am Projekt wurde nichts verändert.
