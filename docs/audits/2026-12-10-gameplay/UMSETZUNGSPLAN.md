# CORE ARENA – Umsetzungsplan

> Repo-Kopie des vom Owner freigegebenen Plans vom 2026-12-10. Status und Fortschritt werden in der [Release-Roadmap](../../CORE_ARENA_RELEASE_ROADMAP.md), Phase 5b, fortgeschrieben.

- **Stand:** 2026-12-10, Entwurf zur Freigabe
- **Grundlage:** [Audit-Bericht](README.md). Verweise wie „R1“ oder „E3“ beziehen sich auf die Roadmap (Kapitel 10) und die Experimente (Kapitel 8) des Berichts.
- **Code-Basis:** `main` @ `9794575`
- **Aufbau:** Teil A regelt die Arbeitsweise, Teil B ist der grobe Masterplan für alle vier Meilensteine, Teil C ist der Detailplan für Meilenstein 1.

Dieser Plan wird nach jedem Meilenstein fortgeschrieben. Den Detailplan für Meilenstein 2 gibt es erst, wenn Meilenstein 1 abgenommen ist.

---

# Teil A – Arbeitsweise

## A1. Grundsätze

1. **Erst messen, dann ändern.**
   - Vor der ersten Gameplay-Änderung werden die heutigen Werte als Ausgangszustand festgehalten.
   - Jede Änderung wird gegen diesen Zustand gemessen.
2. **Kleine Pull Requests.** Ein PR enthält ein Thema, ist einzeln prüfbar und einzeln grün in der CI.
3. **Neues Verhalten ist umschaltbar.**
   - Neue Bot-Regeln laufen hinter einem Labor-Schalter (`botRules=v2`). Standard bleibt das heutige Verhalten.
   - Erst nach deiner Abnahme schaltet ein eigener, kleiner PR den Standard um.
4. **Alter Modus bleibt exakt gleich.**
   - Mit Schalter „alt“ muss der Bot-Audit dieselben Ergebnisse liefern wie heute.
   - Das ist der Beweis, dass nichts unbeabsichtigt verändert wurde.
5. **Reihenfolge der Regeländerungen.**
   - Meilenstein 1 ändert nur das Bot-Verhalten.
   - Meilenstein 2 ändert Matchformat und Druck.
   - Erst Meilenstein 3 ändert Regeln, die für Menschen und Bots gleichermaßen gelten (Waffenwechselzeit, Arc Lash, Sichtfeld).
6. **Reproduzierbarkeit.**
   - Neue Zufallsentscheidungen der Bots nutzen das bestehende deterministische Muster (`deterministicSignedUnit` in `TdmBotCombatController.ts`).
   - Audits und Tests bleiben dadurch wiederholbar.
7. **Nachweise klar benennen.** Jede Abnahme sagt, worauf sie beruht: Unit-Test, Simulation, Owner-Spieltest oder externer Spieltest.

## A2. Git, Branches und Veröffentlichung

**Fakten aus `.github/workflows/deploy-pages.yml`:**

| Aktion | Folge |
| --- | --- |
| Push auf einen Feature-Branch | nichts (kein Deployment, keine CI) |
| Pull Request gegen `main` | volle CI (Tests, Typecheck, Build, E2E), **kein** Deployment |
| Merge bzw. Push auf `main` | CI **und öffentliches Deployment** auf GitHub Pages |

### Schritt 0 – lokale Änderungen sichern (braucht deine Entscheidung)

Im Projektordner liegen nicht committete Änderungen. Damit sie nicht später mit dieser Arbeit kollidieren (vor allem die Roadmap-Datei), sollten sie vorher gesichert werden.

| Gehört in einen eigenen kleinen Commit/PR „Todes-Drops nur als Waffen-Icon“ | Bleibt unberührt |
| --- | --- |
| `src/adapters/phaser/PhaserArenaPickupRenderer.ts` | Konzeptbilder unter `docs/concepts/` |
| `src/adapters/phaser/PhaserArenaRendererPort.ts` | Audio-WIP unter `public/assets/sounds/neu/` |
| `tests/pickup-rendering.test.ts` | Mantis-Spritesheet, Xeno-Portrait, `characterSpecialIdle.ts` |
| `tests/qualifier-pulse-cadence.test.ts` | `tmp/` |
| `docs/qa/2026-10-07_COMBAT_FEEDBACK.md` | |
| `docs/CORE_ARENA_RELEASE_ROADMAP.md` (Stand vom 07.10.) | |

- `package-lock.json` ist ebenfalls geändert; der Grund ist mir unbekannt. Ohne deine Erklärung würde ich die Datei nicht mitnehmen.
- **Du entscheidest:** Entweder committest du selbst, oder ich mache genau diesen Commit auf deine ausdrückliche Anweisung.

### Arbeitsordner

- Ein `git fetch origin` aktualisiert nur die Remote-Stände; Dateien ändern sich nicht.
- Danach legt ein **separater Git-Worktree** den neuen Branch in einem eigenen Ordner an, zum Beispiel `<lokaler Worktree> CTF-3.0-gameplay`. Dein bisheriger Checkout bleibt unverändert.
- Basis ist `origin/main`, nach Schritt 0 inklusive des Drop-Fixes.

### Branches und PRs

- Je PR ein kurzlebiger Branch, Präfix `gameplay/`, zum Beispiel `gameplay/m1-duel-benchmark`.
- Ein PR geht gegen `main` und lässt dort die volle CI laufen.

### Merge-Regel (Empfehlung)

- PRs, die das öffentliche Spiel **nicht** verändern (Werkzeuge, Doku, Telemetrie hinter Schalter, Bot-Regeln hinter Schalter mit Standard „alt“), dürfen nach grüner CI gemergt werden. **Jeder Merge nur mit deinem OK.**
- Vorteil: Du und externe Tester können die neue Version direkt auf der öffentlichen Seite per Schalter spielen, ohne lokalen Build.
- Der PR, der den Standard umschaltet, wird erst nach der Owner-Abnahme gemergt.
- **Alternative**, falls dir das lieber ist: alles bleibt bis zur Abnahme auf einem Meilenstein-Branch, und du testest lokal mit `npm run dev`.

---

# Teil B – Masterplan

| Meilenstein | Ziel | Inhalt | Voraussetzungen | Abnahme-Gate | Aufwand* |
| --- | --- | --- | --- | --- | --- |
| **M1 – Messbasis und Bot-Fairness** | Bots spielen nach denselben Regeln wie Menschen, machen menschliche Fehler, und die Stufen unterscheiden sich messbar. Spieltests liefern Zahlen. | R0 (Werkzeuge, Doku), R1 (E1, E3, E4, E5), R2 (Telemetrie), Labor-Schalter | Schritt 0. Annahme zur Zielgruppe: Gelegenheitsspieler auf Browser-Portalen (K5) | Simulationskriterien (Teil C, C5) **und** Owner-Spieltest A/B | 8–12 Tage |
| **M2 – Matchformat, Druck, Audio** | Matches dauern 3–6 Minuten, Mehrfachbeschuss wird begrenzt, der Einstieg ist ruhiger. Audio ist rechtlich sauber. | R3 (E6 Matchformat nach Teamgröße, E7 Bedrohungs-Token, E12 Quick-Start-Konfiguration), R6 (Ersatz der 17 WAVs, Grund-Trefferfeedback), Aufräumen des alten Bot-Pfads | M1 abgenommen. Entscheidung zur Audio-Quelle: selbst erzeugt oder CC0 | Matchdauer 3–6 min, Hektik ≤ 4/7 im Owner-Test, lückenlose Herkunftsnachweise | 4–8 Tage |
| **M3 – Maps und gemeinsame Regeln** | Kollision ist lesbar und eindeutig; Tode sind lesbar und vermeidbar. | R4 (Sprungregel, Foundry Forge, Temple-Spalt und -Diagonalen, Helix-Kerben, automatische Map-Gates), R5 (E8 Normsichtfeld und Randindikatoren, E2 Waffenwechselzeit, E9 Arc-Lash-Kegel, E10 Startrüstung) | **Entscheidungen K1–K4** (Bericht Kapitel 11) | Map-Gates grün, Blindtest ohne Widerspruch, Fairness ≥ 5/7, Schaden von außerhalb des Bildes < 5 % | 6–11 Tage |
| **M4 – Release-Vorbereitung** | Ein Release Candidate für CrazyGames | R7 (Scope schneiden: Legacy-Maps raus, Apex raus, Mobile ausblenden), R8 (5–10 externe Tester), R9 (Portal-Build), R10 (RC-QA), R11 (Feinmix und Polish) | **K6 (Apex verschieben)**, M1–M3 abgenommen | Zielkorridore aus Bericht Kapitel 6.5, Build < 50 MB, RC-QA grün | 13–23 Tage + Testzeit |

\* Entwickler-Tage mit KI-Unterstützung, grobe Spanne. Gesamt ca. 31–54 Tage, passend zur Schätzung im Bericht. M1 liegt etwas über der Berichtsschätzung, weil Labor-Schalter und In-Game-Fragebogen dazukommen.

### Entscheidungskalender

| Wann | Was | Standard ohne Entscheidung |
| --- | --- | --- |
| vor M1-Start | Schritt 0, Merge-Regel (A2) | keine Merges in `main` |
| vor M1-Abnahme | K5 Zielgruppe | Gelegenheitsspieler; Normal-Ziel 40–55 % Siegquote |
| vor M2-Start | Audio-Quelle | selbst erzeugte Sounds (jsfxr o. ä.) |
| vor M3-Start | K1 Sprungregel (entschieden 2026-12-11, siehe Roadmap), K2 Arc Lash, K3 Diagonalen, K4 Foundry-Absicht | ohne Entscheidung startet M3 nicht |
| vor M4-Start | K6 Apex | Apex nicht im ersten Release |

### Querschnitt: in die Projekt-Roadmap übernehmen

Im ersten Doku-PR wird dieser Masterplan als **Phase 5b „Gameplay-Kalibrierung“** in `docs/CORE_ARENA_RELEASE_ROADMAP.md` eingetragen. Die Roadmap bleibt damit die einzige maßgebliche Quelle.

---

# Teil C – Detailplan Meilenstein 1: Messbasis und Bot-Fairness

## C1. Ziel und Abgrenzung

**Ziel:**

- Bots feuern nur eine Waffe gleichzeitig.
- Sie weichen nicht mehr perfekt aus.
- Sie zielen mit Direktwaffen fehlerbehaftet.
- Sie kennen nur, was sie wahrnehmen.
- Die Stufen Easy, Normal und Hard unterscheiden sich messbar.
- Deine Spieltests erzeugen auswertbare Daten.

| Im Umfang | Nicht im Umfang |
| --- | --- |
| Bot-Kampf, Bot-Ausweichen, Bot-Wahrnehmung, Team-Koordinator, Difficulty-Profile | Spielerregeln, Waffenwerte, Matchformat |
| Diagnose-Werkzeuge, Telemetrie, Labor-Schalter | Maps, Kollision, Kamera |
| kleiner HUD-Hinweis, Fragebogen und Export im Ergebnisdialog (nur mit Schalter) | Audio, sonstiges Menü/UI |
| Doku-Korrekturen und Roadmap-Eintrag | Bedrohungs-Token (kommt in M2) |

Bewusst **nicht** geändert wird außerdem:

- **Bots bleiben beim Schießen stehen.** Das ist ein Nachteil für Bots. Er bleibt als Reserve-Hebel, falls Hard nach M1 zu schwach wird.
- **Basisalarm in CTF und bekannte Flaggenträger** bleiben als bewusste Spielregeln bestehen und werden dokumentiert.

## C2. Arbeitspakete in Reihenfolge

### PR 1 – Messbasis: Duell-Benchmark und Map-Sonden (R0a)

- **Inhalt:**
  - Den Duell-Proxy aus dem Audit nach dem Muster des Premium-Audits übernehmen:
    - Bibliothek: `tests/bot-duel-benchmark.ts`
    - Startskript: `scripts/run-bot-duel-benchmark.ts`
    - npm-Skript: `bot:duel`
    - Ausgabe: `diagnostics/duel/latest.json` und `latest.md`
  - Die Map-Sonden (Begehbarkeit, Scheinspalte, Wall-Slide, Sichtlinien) genauso übernehmen:
    - npm-Skript: `map:probe`
    - Ausgabe: `diagnostics/maps/`
    - Gebraucht werden sie erst in M3, die Basiswerte aber schon jetzt.
  - Ein kurzer Smoke-Test in `npm test`, mit 2 Duellen und 1 Map, damit die Werkzeuge nicht unbemerkt kaputtgehen.
  - Ausgangswerte festhalten in `docs/qa/<Datum>_M1_BASELINE.md`: Duell-Matrix, 270er-Premium-Audit, Map-Sonden.
- **Abnahme:**
  - Zwei Läufe mit denselben Seeds liefern identische Zahlen.
  - Die Werte entsprechen dem Audit.
  - Die volle Duell-Matrix läuft in unter 5 Minuten.
  - Alle Tests grün.
- **Aufwand:** 1 Tag

### PR 2 – Labor-Schalter (Infrastruktur, keine Verhaltensänderung)

- **Inhalt:**
  - Kleines Modul `src/labSettings.ts`: Es liest `?lab=…` auf jeder Seite und speichert die Werte in `localStorage`. Die Schalter überleben dadurch den Weg durchs Menü.
  - Werte:
    - `botRules`: `legacy` (Standard) oder `v2`
    - `telemetry`: an/aus
    - `blind`: Der HUD zeigt nur „Variante A/B“ statt der Regel-Version, für Blindvergleiche.
  - Weitergabe von `botRules` über die bestehende Difficulty-Zuordnung (`ArenaBotControllerGroup.ts`) an die Bot-Controller.
  - Ein Profil-Resolver liefert je Regel-Version die passenden Werte. Die Profile liegen weiter in `BotDifficulty.ts`.
  - Dezenter HUD-Hinweis, solange ein Labor-Schalter aktiv ist.
- **Abnahme:**
  - Ohne Schalter ändert sich nichts. Der Premium-Audit im Modus `legacy` ist identisch zum Ausgangswert.
  - Unit-Tests für das Einlesen der Schalter.
  - Ein E2E-Test zeigt den HUD-Hinweis.
- **Aufwand:** 0,5–1 Tag

### PR 3 – Owner-Telemetrie und Fragebogen (R2)

- **Inhalt:**
  - Core-Modul `src/core/stats/playtestTelemetry.ts`, analog zu `matchStats.ts`. Es wertet die vorhandenen Events `actor.damaged`, `actor.died` und die Feuer-Events aus. Pro Match und pro menschlichem Spieler:
    - Lebensdauer (Mittelwert, Median), Tode pro Minute, K/D
    - Zeit vom ersten Treffer bis zum Tod; Anteil der Tode unter 1 s
    - Anzahl verschiedener Angreifer in den 3 s vor dem Tod
    - erlittener Schaden nach Waffe
    - Schüsse und Treffer des Menschen und der Bots je Waffe; daraus Trefferquoten (Indikator fürs Ausweichen)
    - Matchdauer, Endstand, Map, Modus, Teamgröße, Stufe, Regel-Version
  - Adapter-Teil: Bei jedem Schaden am Menschen wird geprüft, ob der Schütze im sichtbaren Kamerabereich war. Das ergibt den Anteil „Schaden von außerhalb des Bildes“.
  - Im Ergebnisdialog, nur mit Schalter `telemetry`:
    - vier Fragen auf einer Skala von 1 bis 7: Schwierigkeit, Fairness, Hektik, Lust auf noch ein Match
    - ein Button „Spieltest-Daten speichern“, der eine JSON-Datei herunterlädt
    - **Keine Netzwerkübertragung.**
  - Ein kleines Auswerteskript `scripts/summarize-playtests.ts` fasst mehrere JSON-Dateien zu einer Tabelle zusammen.
- **Abnahme:**
  - Unit-Tests mit künstlichen Event-Folgen; jede Kennzahl ist einzeln geprüft.
  - Ein E2E-Test: Mit Schalter erscheint der Export-Button, ohne Schalter nicht.
  - Keine Netzwerk-Requests.
- **Aufwand:** 1,5–2 Tage

### PR 4 – Waffen-Regelgleichheit (E1)

- **Ursache:**
  - `TdmBotCombatController.chooseWeapon` nimmt jeden Frame die erste *bereite* Waffe.
  - Während Pulse abkühlt, feuert dadurch der Shardcaster und umgekehrt.
- **Inhalt:**
  - Der Bot hat eine **aktive Waffe**.
  - Er wechselt nur, wenn die aktive Waffe leer oder ungeeignet ist (Reichweite, Geometrie), oder wenn die Mindesthaltedauer abgelaufen ist und eine andere Waffe deutlich besser passt.
  - Neues Profilfeld `weaponHoldMinMs`:

| Stufe | Easy | Normal | Hard |
| --- | --- | --- | --- |
| `weaponHoldMinMs` | 1200 ms | 800 ms | 500 ms |

  - Im Modus `legacy` bleibt das alte Verhalten.
- **Abnahme:**
  - Unit-Test: Ein v2-Bot feuert innerhalb der Haltedauer nie zwei verschiedene Waffen, außer die aktive Waffe ist unbrauchbar.
  - Simulation: Das Pulse+Shard-Duell liegt höchstens 10 Prozentpunkte über dem reinen Pulse-Duell. Heute sind es gegen den durchschnittlichen Proxy 28–35 Punkte, gegen den guten Proxy sogar 65–80.
- **Aufwand:** 1–1,5 Tage

### PR 5 – Menschlicheres Ausweichen (E3)

- **Ursache:**
  - `BotLocalMovement.ts` weicht jedem anfliegenden Projektil im Umkreis von 180 px (Granate 190 px) sofort aus, auf jeder Stufe.
  - Ob das Projektil überhaupt treffen würde, wird nicht geprüft.
- **Inhalt:**
  - **Trefferprognose:** Ausgewichen wird nur, wenn der vorausberechnete nächste Abstand kleiner ist als Figurradius plus Projektilradius plus Sicherheitsrand.
  - **Wahrscheinlichkeit:** pro Projektil eine deterministische Entscheidung, ob ausgewichen wird.
  - **Reaktionszeit:** Das Ausweichen beginnt erst, wenn das Projektil eine bestimmte Zeit lang sichtbar war. Dafür hält der Controller ein kleines Gedächtnis pro Projektil.
  - Neue Profilfelder:

| Stufe | Easy | Normal | Hard |
| --- | --- | --- | --- |
| `evadeChance` | 15 % | 45 % | 75 % |
| `evadeReactionMs` | 450 ms | 300 ms | 180 ms |

  - Gilt für alle drei Bot-Controller (TDM, Classic CTF, One Flag); alle nutzen `planLocalBotSteering`.
- **Abnahme:**
  - Unit-Tests: Ein vorbeifliegendes Projektil löst kein Ausweichen aus; Wahrscheinlichkeit und Reaktion wirken.
  - Simulation: Gegen den durchschnittlichen Proxy liegt Easy höchstens 5 Prozentpunkte über dem Wert „Ausweichen aus“.
- **Aufwand:** 1–1,5 Tage

### PR 6 – Zielen und Reaktion (E4)

- **Ursache:**
  - Pulse, Shardcaster und Disc zielen exakt auf die aktuelle Position, ohne Fehler und ohne Vorhalt.
  - Die Granate landet exakt auf der Zielposition.
  - Nach einem Sichtverlust innerhalb des 1,25-s-Gedächtnisses gibt es keine neue Reaktionszeit.
- **Inhalt:**
  - **Zielfehler für Direktwaffen:** steigt mit der Quergeschwindigkeit und der Entfernung des Ziels.
  - **Vorhalt für Pulse und Disc:** nutzt die vorhandene Intercept-Berechnung der Rakete.
  - **Granaten-Streuung.**
  - **Reaktion bei Wiedersicht:** Nach einem Sichtverlust von mehr als 400 ms wird ein Teil der Reaktionszeit erneut fällig.
  - Neue Profilfelder:

| Stufe | Easy | Normal | Hard |
| --- | --- | --- | --- |
| `directAimErrorRad` | ≈ 9° | ≈ 5° | ≈ 2,5° |
| `directLeadFactor` | 0,2 | 0,6 | 0,9 |
| `grenadeScatterPx` | 70 | 45 | 25 |
| `reacquireReactionShare` | 100 % | 60 % | 40 % |

  - Die Arc Lash bleibt unverändert, weil sie für Menschen und Bots gleich funktioniert.
- **Abnahme (Simulation):**
  - Im Pulse-Duell gegen den durchschnittlichen Proxy liegt Hard mindestens 20 Prozentpunkte über Easy; Normal liegt dazwischen.
  - Gegen den guten Proxy gewinnt Hard mit Pulse mindestens 20 %, heute 0 %. Diszipliniertes Strafen ist dann kein Freifahrtschein mehr.
- **Aufwand:** 1–1,5 Tage

### PR 7 – Informationsfairness (E5)

- **Ursache:**
  - Fehlt ein sichtbares Ziel, nimmt `BotTargetSelector.ts` (Zeilen 99–128) den nächsten Gegner mit seiner echten Position.
  - Durch Wände spüren Bots auf 165 px.
  - Der Team-Koordinator nutzt echte Positionen und Lebenspunkte aller Gegner.
- **Inhalt:**
  - **Kein Radar mehr:** Der Bot sucht an der letzten bekannten Position, danach über Landmarken bzw. das Objective.
  - **Wand-Sinn je Stufe** (`proximitySenseRange`):

| Stufe | Easy | Normal | Hard |
| --- | --- | --- | --- |
| `proximitySenseRange` | 0 px | 80 px | 120 px |

  - **Teamwissen:** Der Koordinator sieht nur Gegner, die mindestens ein Teammitglied wahrnimmt.
  - **Vorläufige Wahrnehmungsradien:** 650 / 820 / 950 px. Die endgültige Abstimmung kommt mit dem Normsichtfeld in M3.
- **Abnahme:**
  - Unit-Test: Ein v2-Bot erhält nie die echte Position eines nicht wahrgenommenen Gegners.
  - Premium-Audit mit `v2`:
    - 0 kritische Befunde
    - TDM-Kills pro Minute bei mindestens 60 % des Ausgangswerts (Bots dürfen nicht ziellos herumirren)
    - Objective-Kontakt in CTF und One Flag nicht schlechter als der Ausgangswert
- **Aufwand:** 1,5–2 Tage

### PR 8 – Kalibrierung und Abnahmepaket

- **Inhalt:**
  - Volle Duell-Matrix und 270er-Audit, je einmal mit `legacy` und mit `v2`.
  - Feinjustierung der Profilwerte innerhalb der oben genannten Spannen.
  - Ergebnisbericht `docs/qa/<Datum>_M1_RESULTS.md`.
  - Danach dein Owner-Spieltest (C4) und die Auswertung.
- **Aufwand:** 1 Tag plus deine Spielzeit

### PR D – Doku-Hausputz (R0b, parallel nach Schritt 0)

- README korrigieren:
  - „sieben Maps“ stimmt so nicht, im Menü sind drei sichtbar
  - Proving Match 3 findet auf Foundry statt, nicht auf Temple
- Helix-Abschnitt im Map-Guide auf v2.1 aktualisieren.
- Hinweis zur Liga-Schwierigkeit im Audit-Status korrigieren.
- Sprung-über-Hindernisse-Regel als „Ist-Zustand, Entscheidung K1 offen“ dokumentieren.
- Phase 5b in die Roadmap eintragen.
- **Aufwand:** 0,5 Tag

**Summe M1:** ca. 8–12 Entwickler-Tage.

## C3. Abhängigkeiten

```
Schritt 0 ──► PR D (Doku)
PR 1 (Messbasis) ──► PR 2 (Schalter) ──► PR 3 (Telemetrie)
                                     └─► PR 4 ─► PR 5 ─► PR 6 ─► PR 7 ─► PR 8 ─► Owner-Test
```

- PR 3 kann parallel zu PR 4–7 laufen. Vor dem Owner-Test muss er fertig sein.
- PR 4–7 laufen nacheinander, damit jede Wirkung einzeln messbar bleibt.

## C4. Owner-Spieltest am Ende von M1

| Punkt | Festlegung |
| --- | --- |
| Referenz-Slice | Helix Canopy, TDM, 2v2, Normal. Matchformat unverändert (2 min, First to 10) |
| Ablauf | 6 Matches Normal im Blindmodus, Reihenfolge A-B-B-A-B-A (A = `legacy`, B = `v2`), danach je 1 Match Easy-v2 und Hard-v2 |
| Zeitbedarf | ca. 40 Minuten |
| Nach jedem Match | 4 Fragen im Ergebnisdialog, Export der JSON-Datei |
| Auswertung | `scripts/summarize-playtests.ts` plus kurzer Ergebnisbericht von mir |

**Gate für die Abnahme von M1:**

- Variante B ist im Mittel mindestens 1 Punkt fairer als A, und die Hektik ist nicht höher.
- Easy-v2 fühlt sich klar leichter an als Hard-v2 (Schwierigkeit mindestens 2 Punkte Abstand).
- Hard-v2 bewertest du trotzdem mit Fairness ≥ 4.
- Telemetrie: Der Anteil der Tode unter 1 s nach dem ersten Treffer sinkt gegenüber A.
- Wenn das Gate verfehlt wird, passen wir die Werte an und testen erneut. Ein zweiter Testlauf ist eingeplant.

**Danach:** ein kleiner PR schaltet den Standard auf `v2`, und ich schreibe den Detailplan für M2.

## C5. Definition of Done für M1

- [ ] Alle PRs gemergt bzw. von dir freigegeben; CI grün (Unit, Typecheck, Build, E2E)
- [ ] `legacy`-Modus liefert identische Premium-Audit-Werte wie die Baseline
- [ ] Duell-Matrix `v2`:
  - [ ] Easy < Normal < Hard
  - [ ] Easy–Hard-Abstand ≥ 20 Punkte
  - [ ] Vorteil durch Pulse+Shard ≤ 10 Punkte
- [ ] 270er-Audit `v2`: 0 kritische Befunde, TDM-Aktivität ≥ 60 % der Baseline, Objective-Kontakt nicht schlechter
- [ ] Owner-Test-Gate (C4) erfüllt und dokumentiert
- [ ] Roadmap, README und Map-Guide aktuell
- [ ] Ergebnisbericht M1 in `docs/qa/`

## C6. Risiken und Gegenmaßnahmen

| Risiko | Gegenmaßnahme |
| --- | --- |
| Bots werden zu schwach, Matches langweilig | Werte-Spannen statt Fixwerten; Hard als Gegengewicht; Reserve-Hebel „Schießen in Bewegung“ |
| Ohne Radar irren Bots umher, TDM stockt | Suchverhalten über letzte Position und Landmarken; Audit-Kriterium „mindestens 60 % TDM-Aktivität“ |
| Doppelter Code für `legacy` und `v2` | befristet; das Aufräumen ist fester Teil von M2 |
| Proxy-Ergebnisse übertragen sich nicht auf Menschen | Das Owner-Gate entscheidet, nicht die Simulation |
| Bestehende Tests brechen durch geänderte Zufallsfolgen | `legacy` bleibt bitgleich; neue Zufallsentscheidungen nur im `v2`-Pfad |

## C7. Was ich von dir brauche

1. **Schritt 0:** Committest du die lokalen Änderungen selbst, oder soll ich den beschriebenen Commit machen?
2. **Merge-Regel:** Sollen PRs hinter Schalter nach grüner CI in `main` gemergt werden (jeweils mit deinem OK)? Oder bleibt bis zur Abnahme alles auf einem Branch?
3. **Erster Push und PR:** einmal dein Go. Danach melde ich jeden weiteren PR.
4. **Zeit für den Owner-Spieltest:** ca. 40 Minuten am Ende von M1, eventuell ein zweiter Durchgang.
