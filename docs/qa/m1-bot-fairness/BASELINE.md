# M1 Bot-Fairness – Ausgangswerte (Baseline)

- **Stand:** 2026-12-10, Code `main` @ `9794575` (Gameplay identisch mit PR #11 @ `4fc88eb`)
- **Zweck:** Messbasis für Meilenstein 1 („Messbasis und Bot-Fairness“). Jede Änderung an Bot-Regeln wird gegen diese Werte verglichen.
- **Herkunft:** `CORE_ARENA_GAMEPLAY_AND_RELEASE_AUDIT.md` vom 2026-12-10. Die Werkzeuge aus dem Audit sind jetzt als `npm run bot:duel` und `npm run map:probe` im Repo und reproduzieren die Audit-Werte exakt (gleiche Seeds).
- **Nachweis-Ebene:** Simulation mit echtem Core-Code. **Kein menschlicher Spieltest.** Absolute Prozentwerte beschreiben nicht, wie echte Spieler abschneiden; belastbar sind Richtung und Abstand zwischen Varianten.

## Reproduktion

| Befehl | Dauer (lokal) | Ausgabe |
| --- | --- | --- |
| `npm run bot:duel` | ca. 17 s | `diagnostics/duel/latest.{json,md}` |
| `npm run map:probe` | ca. 20 s | `diagnostics/maps/latest.{json,md}` |
| `npm run bot:audit:premium` | ca. 3–4 min | `diagnostics/bots/premium/latest.{json,md}` |

Beide Bot-Messungen akzeptieren `-- --bot-rules v2`. Die Ergebnisse landen
dann unter `diagnostics/duel/v2/` bzw. `diagnostics/bots/premium/v2/`; die
Baseline-Dateien oben bleiben unberührt.

## Labor-Schalter im Spiel

| URL-Zusatz | Wirkung |
| --- | --- |
| `?lab=bots-v2` | Bots nutzen die Regeln `v2`. Die Badge „LAB · Bots v2“ erscheint oben links im Match. |
| `?lab=bots-v2,telemetry` | zusätzlich Owner-Telemetrie mit Fragebogen und JSON-Export im Ergebnisdialog |
| `?lab=blind,telemetry` | Blindtest A-B-B-A-B-A mit verdeckter Zuordnung, siehe [Owner-Spieltest](OWNER_PLAYTEST.md) |
| `?lab=off` | zurück zum ausgelieferten Verhalten |

Der Schalter wird im Browser gespeichert (`localStorage`, Schlüssel
`core-arena.lab.v1`). Er gilt also auch nach dem Wechsel über das Menü, bis
`?lab=off` aufgerufen wird. Ohne Schalter sieht und spielt niemand etwas
anderes als bisher.

## 1. Bot-Duell-Benchmark (Helix, 1v1, 40 Duelle je Zelle)

Skript-Proxy gegen echten `TdmBotController`.

- **„good“:** 250–350 ms Reaktion, ca. 2° Zielfehler, diszipliniertes Seitwärts-Strafen.
- **„average“:** 350–550 ms Reaktion, ca. 6° Zielfehler, unregelmäßige Bewegung mit Standphasen.
- Der Proxy hält wie ein Mensch nur einen Automatik-Trigger (Pulse *oder* Shard) und nutzt Arc Lash unter 130 px.
- „Bot sieht Projektile: nein“ blendet die Proxy-Projektile nur in der Bot-Wahrnehmung aus, also Ausweichen aus.

**Bot-Siegquote:**

| Szenario | Proxy | Waffen | Distanz | Bot sieht Projektile | Easy | Normal | Hard |
| --- | --- | --- | ---: | --- | ---: | ---: | ---: |
| good-pulse-300 | good | pulse | 300 | ja | 3 % | 0 % | 0 % |
| good-pulse-300-no-evasion | good | pulse | 300 | nein | 0 % | 0 % | 0 % |
| average-pulse-300 | average | pulse | 300 | ja | 40 % | 55 % | 50 % |
| average-pulse-300-no-evasion | average | pulse | 300 | nein | 35 % | 33 % | 38 % |
| average-pulse-160 | average | pulse | 160 | ja | 48 % | 60 % | 68 % |
| good-shard-300 | good | shard | 300 | ja | 20 % | 40 % | 55 % |
| average-shard-300 | average | shard | 300 | ja | 25 % | 15 % | 18 % |
| average-pulse-shard-300 | average | pulse+shard | 300 | ja | 75 % | 83 % | 78 % |
| good-pulse-shard-300 | good | pulse+shard | 300 | ja | 68 % | 68 % | 80 % |

**Lesart:**

- **Die Stufen trennen kaum.** Im Pulse-Duell gegen „average“ liegen Easy und Hard nur 10 Punkte auseinander, und Normal liegt sogar über Hard.
- **Das Waffen-Interleaving ist der größte Einzelfaktor.** Pulse+Shard liegt gegen „average“ 28–35 Punkte über dem reinen Pulse-Duell, gegen „good“ 65–80 Punkte.
  - Seit PR 4 misst der Benchmark das Interleaving auch direkt. Die Spalte „Schnelle Wechsel“ zählt Bot-Schüsse mit einer anderen Waffe als der vorige Schuss, weniger als 500 ms danach.
  - Legacy: 22–32 schnelle Wechsel je Pulse+Shard-Duell; die Bot-DPS steigt von 14–15 (nur Pulse) auf 19–20.
- **Perfektes Ausweichen** bringt gegen „average“ 5–22 Punkte.
- **Kein Vorhalt mit Pulse:** Gegen diszipliniertes Strafen gewinnen Bots mit Pulse fast nie.

## 2. Map-Qualitätssonde (alle 7 Maps)

| Map | begehbar | isolierte Taschen | Scheinspalte 4–32 px | Engstellen 32–48 px | Hängen (Anteil Wandkontakte) | Sichtlinie 400–700 / 700–1100 px |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| helix-canopy-v2 | 0,77 Mio. px² (31,7 %) | 0 | 0 | 0 | 11,4 % | 36 % / 21 % |
| drowned-sun-temple-v2 | 1,35 Mio. px² (60,2 %) | 0 | 2 | 0 | 6,3 % | 31 % / 12 % |
| flow-circuit-v2 | 1,73 Mio. px² (67,8 %) | 0 | 0 | 0 | 0 % | 54 % / 36 % |
| training-crossing-v2 | 0,97 Mio. px² (79,2 %) | 0 | 0 | 0 | 0 % | 34 % / 11 % |
| grand-archive-v2 | 1,60 Mio. px² (77,9 %) | 0 | 0 | 2 | 1,4 % | 33 % / 12 % |
| flank-switch-v2 | 1,66 Mio. px² (80,9 %) | 0 | 0 | 0 | 0 % | 33 % / 17 % |
| flow-lab-v2 | 1,53 Mio. px² (77,3 %) | 0 | 0 | 0 | 0 % | 29 % / 12 % |

Die exakten Werte und Hotspots stehen in `diagnostics/maps/latest.md`. Ein Unit-Test sichert für die drei Premium-Maps ab:

- keine unerreichbaren Spawns, Pickups oder Basen
- keine isolierten Taschen
- keine Taschen, die nur per Sprung erreichbar sind

Die Map-Gates mit Grenzwerten folgen in Meilenstein 3.

## 3. Premium-Bot-Audit (270 Läufe)

3 Maps × 3 Modi × 1v1/2v2/4v4 × 10 Läufe à 60 s. Ergebnis: **0 kritische Befunde, 20 Warnungen.** Alle Warnungen lauten „keine Flaggenaufnahme“; davon entfallen 17 auf Classic CTF 4v4: Foundry 8, Temple 5, Helix 4.

**TDM, Ø Score pro Team in 60 s:**

| Map | 1v1 | 2v2 | 4v4 |
| --- | ---: | ---: | ---: |
| Helix Canopy | 4,2 | 9,7 | 16,2 |
| Temple | 3,0 | 9,9 | 16,5 |
| Foundry | 2,8 | 9,2 | 17,2 |

Details: `diagnostics/bots/premium/latest.md`.

## Zielwerte für Meilenstein 1 (Bot-Regeln `v2`)

Die Messung gegen diese Ziele steht in den [Ergebnissen](RESULTS.md).

- **Stufen:** Easy < Normal < Hard, Abstand Easy–Hard mindestens 20 Punkte im Pulse-Duell gegen „average“.
- **Interleaving:**
  - Im Pulse+Shard-Duell gibt es höchstens 1 schnellen Wechsel je Duell.
  - Die Bot-DPS liegt dort nicht über der besten Einzelwaffe.
  - *Präzisiert in PR 4:* Das ursprüngliche Ziel „Pulse+Shard höchstens 10 Punkte über reinem Pulse“ misst auch die Waffenwahl. Der Proxy nutzt in diesem Szenario nur Pulse, der Bot darf den zielsuchenden Shard wählen, gegen den Strafen kaum hilft. Die Siegquote wird weiter berichtet, ist aber kein reines Interleaving-Maß.
- **Strafen:** Gegen „good“ gewinnt Hard mit Pulse mindestens 20 %.
- **Ausweichen:** Easy liegt gegen „average“ höchstens 5 Punkte über dem Wert ohne Ausweichen.
- **Audit:** 270er-Audit mit 0 kritischen Befunden; TDM-Aktivität mindestens 60 % der Baseline; Objective-Kontakt nicht schlechter als hier.
- **Alter Modus:** Die Bot-Regeln `legacy` liefern weiterhin exakt diese Werte.
