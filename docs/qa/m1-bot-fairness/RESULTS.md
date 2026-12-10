# M1 Bot-Fairness – Ergebnisse der Simulation

Stand: 2026-12-10. Grundlage sind die PRs #16 (Waffe halten), #17 (Ausweichen),
#18 (Zielen und Reaktion), #19 (Kampf-Strafen), #20 (Informationsfairness) und
dieser Bericht.

> **Was dieser Bericht zeigt und was nicht:**
> - Alle Zahlen stammen aus Simulationen: Bots gegen skriptgesteuerte Proxys im
>   Duell-Benchmark und Bots gegen Bots im Premium-Audit.
> - Sie zeigen, dass die v2-Regeln die gemessenen Unfairness-Ursachen
>   beseitigen und die Schwierigkeitsstufen trennen.
> - Ob sich die Bots für einen Menschen fairer, lesbarer oder spaßiger
>   anfühlen, zeigen sie **nicht**. Das klärt erst der
>   [Owner-Blindtest](OWNER_PLAYTEST.md). Bis dahin bleibt `legacy` der
>   Standard; `v2` läuft nur mit `?lab=bots-v2`.

## Kurzfassung

| Ziel aus der [Baseline](BASELINE.md#zielwerte-für-meilenstein-1-bot-regeln-v2) | Ergebnis |
| --- | --- |
| Stufen Easy < Normal < Hard, Hard mindestens 20 Punkte über Easy (Pulse gegen „average“) | **erfüllt:** 36 / 68 / 79 % (200 Duelle), 43 / 67 / 76 % (600 Duelle) |
| Interleaving: höchstens 1 schneller Waffenwechsel je Duell | **erfüllt:** 0–0,2 (Legacy 22–32) |
| Interleaving: Bot-DPS im Pulse+Shard-Duell nicht über der besten Einzelwaffe | **knapp verfehlt:** bis 3 DPS darüber, siehe [Grenzen](#grenzen-der-aussagekraft) |
| Strafen: Hard gewinnt gegen „good“ mit Pulse mindestens 20 % | **erfüllt:** 24 % (200 Duelle), 30 % (600 Duelle); Legacy 5 % |
| Ausweichen: Easy höchstens 5 Punkte über dem Wert ohne Ausweichen | **erfüllt:** 36 % gegenüber 36 % (Legacy: 43 % gegenüber 26 %) |
| Audit: 0 kritische Befunde | **erfüllt:** 0 |
| Audit: TDM-Aktivität mindestens 60 % der Baseline | **erfüllt:** 102 % (TDM-Score 90,7 gegenüber 88,7) |
| Audit: Objective-Kontakt nicht schlechter | **erfüllt:** Flag-Pickups 99,1 gegenüber 87,0 |
| Alter Modus: `legacy` liefert exakt die Baseline | **erfüllt:** Duell und Audit nach jedem PR bitgleich |

Eine Änderung an den Parametern aus dem Umsetzungsplan war nicht nötig.
Zusätzlich zum Plan kam das Kampf-Strafen (#19) hinzu, siehe unten.

## Was die v2-Regeln ändern

| Befund im Audit | Legacy | v2 (Easy / Normal / Hard) | PR |
| --- | --- | --- | --- |
| E1 Waffen im Wechsel | Feuert jede gerade bereite Waffe; füllt Abklingzeiten mit der zweiten Waffe | Hält eine aktive Waffe; sofortiger Wechsel nur, wenn sie unbrauchbar wird; sonst frühestens nach 1200 / 800 / 500 ms und nur zu einer klar besseren | #16 |
| E3 Ausweichen | Weicht jedem anfliegenden Projektil im Umkreis von 180 px sofort aus | Nur bei vorhergesagtem Treffer, nach 450 / 300 / 180 ms Flugzeit, mit 15 / 45 / 75 % Chance je Projektil | #17 |
| E4 Zielen | Pulse, Shard und Disc exakt auf die aktuelle Position; Granate exakt aufs Ziel; sofortiges Feuer bei Wiedersicht | Zielfehler bis 9° / 5° / 2,5° (wächst mit Quergeschwindigkeit und Entfernung); Vorhalt 0,2 / 0,6 / 0,9; Granatenstreuung 70 / 45 / 25 px; nach über 400 ms Sichtverlust 100 / 60 / 40 % der Reaktionszeit erneut | #18 |
| Kampfhaltung | Steht still (`magnitude 0`), solange er nicht ausweicht | Strafet seitlich in Abschnitten von 700–1400 ms; Anteil 50 / 75 / 90 %; dreht an Wand, Abgrund und Kartenrand um | #19 |
| E5 Information | Radar auf den nächsten Gegner mit echter Position; Wandgespür 165 px; Koordinator kennt alle Gegner; Sichtweite 780 / 940 / 1150 px | Kein Radar: Suche an der letzten bekannten Stelle, dann Patrouille über Mitte und gegnerische Spawns; Wandgespür 0 / 80 / 120 px; Team kennt nur, was ein Teammitglied sieht, plus Objective-Träger; Sichtweite 650 / 820 / 950 px | #20 |

Alle Werte stehen in `BOT_FAIRNESS_V2` und `BOT_DIFFICULTY_PROFILES_V2`
(`src/core/bots/BotDifficulty.ts`). Für Legacy ist `fairness` überall `null`.

**Warum Kampf-Strafen dazukam:**
- Erst mit dem fairen Ausweichen (#17) wurde sichtbar, dass ein Bot in der
  Kampfhaltung stillsteht.
- Das Legacy-Ausweichen hatte das verdeckt: Es reagiert auf jedes Projektil,
  der Bot bewegt sich unter Beschuss dadurch ständig.
- Ohne Strafen erreichte Hard gegen den „good“-Proxy selbst mit perfektem
  Zielen und Ausweichen nur 11 %.

## Duell-Benchmark (Helix, 1v1, Bot-Siegquote Easy / Normal / Hard)

| Szenario | Legacy, 200 Duelle | v2, 200 Duelle | v2, 600 Duelle |
| --- | --- | --- | --- |
| good, Pulse, 300 px | 3 / 5 / 5 % | 3 / 16 / 24 % | 2 / 22 / 30 % |
| good, Pulse, Bot blind für Projektile | 1 / 0 / 0 % | 3 / 16 / 24 % | 2 / 21 / 27 % |
| average, Pulse, 300 px | 43 / 48 / 48 % | 36 / 68 / 79 % | 43 / 67 / 76 % |
| average, Pulse, Bot blind für Projektile | 26 / 27 / 31 % | 36 / 68 / 79 % | 43 / 67 / 76 % |
| average, Pulse, 160 px | 39 / 51 / 61 % | 63 / 86 / 89 % | 62 / 83 / 86 % |
| good, Shard | 30 / 46 / 58 % | 25 / 33 / 42 % | 27 / 34 / 39 % |
| average, Shard | 27 / 16 / 22 % | 4 / 21 / 13 % | 4 / 23 / 12 % |
| average, Pulse+Shard | 73 / 79 / 78 % | 46 / 58 / 55 % | 47 / 57 / 54 % |
| good, Pulse+Shard | 68 / 69 / 77 % | 27 / 53 / 60 % | 27 / 52 / 60 % |

**Lesart:**
- Legacy trennt die Stufen kaum (Pulse gegen „average“: 43 / 48 / 48 %).
  Seine Stärke kommt aus Mechaniken, die ein Mensch nicht hat: Interleaving
  und Ausweichen vor jedem Projektil. Ein Mensch, der diszipliniert strafet,
  schlägt jede Legacy-Stufe fast immer.
- v2 trennt die Stufen deutlich. Gegen den strafenden „good“-Proxy gewinnt
  Hard jetzt etwa jedes vierte Duell.

**Schnelle Waffenwechsel** im Pulse+Shard-Duell (anderer Waffe als der vorige
Schuss, weniger als 500 ms danach), Mittel je Duell:

| Pulse+Shard-Duell | Legacy | v2 |
| --- | --- | --- |
| gegen „average“ | 22,5 / 24,8 / 24,3 | 0,1 / 0,2 / 0,2 |
| gegen „good“ | 30,1 / 31,0 / 32,3 | 0 / 0 / 0 |

## Premium-Audit (3 Maps × 3 Modi × 3 Teamgrößen × 10 Läufe = 270 Läufe)

| Messgröße | Legacy | v2 |
| --- | --- | --- |
| Kritische Befunde | 0 | 0 |
| Warnungen | 20 | 10 |
| davon „Kein Objective-Kontakt“ | 20 | 8 |
| TDM-Score (Summe über 9 Konfigurationen) | 88,7 | 90,7 |
| Flag-Pickups in CTF und One Flag (Summe) | 87,0 | 99,1 |
| Sturz-Tode (alle Läufe) | 19 | 20 |

Die vollständigen Tabellen stehen in `diagnostics/bots/premium/latest.md`
(Legacy) und `diagnostics/bots/premium/v2/latest.md` (v2).

## Grenzen der Aussagekraft

- **Proxys sind keine Menschen.**
  - Der „good“-Proxy strafet perfekt quer, zielt mit 2° Streuung und ohne
    Vorhalt.
  - Der „average“-Proxy wandert, läuft auf den Gegner zu und bleibt ab und
    zu stehen.
  - Beide reagieren nicht auf Deckung, Pickups oder Map-Struktur.
  - Absolute Siegquoten sagen deshalb wenig über ein echtes Match. Belastbar
    sind die Unterschiede zwischen Stufen und Regelwerken.
- **Ausweichen gegen Pulse:**
  - Auf 300 px bringt v2-Ausweichen gegen Pulse praktisch nichts: Mit und
    ohne Projektilsicht gleiche Siegquoten.
  - Ein Pulse-Schuss braucht etwa 0,3 s, selbst Hard reagiert erst nach
    180 ms.
  - Für Menschen gilt dieselbe Physik, das ist also beabsichtigt. Gegen
    langsamere Projektile (Rakete 371 px/s, Shard, Disc, Granate) bleibt
    Ausweichen wirksam; diese Fälle misst der Benchmark nicht eigens.
- **Shard gegen „average“:**
  - Die Reihenfolge der Stufen ist hier in beiden Regelwerken nicht
    monoton (Legacy 27 / 16 / 22 %, v2 4 / 21 / 13 %).
  - Der „average“-Proxy läuft mit dem zielsuchenden Shard auf den Bot zu.
    Das Szenario misst vor allem dieses Proxy-Verhalten.
- **Bot-DPS mit Pulse+Shard:**
  - Sie liegt bis 3 DPS über der besten Einzelwaffe: gegen „good“ Normal 21
    statt 19, Hard 21 statt 18; gegen „average“ Normal 22 statt 21.
  - Interleaving ist es nicht, die schnellen Wechsel sind praktisch null.
  - Plausibel, aber nicht eigens geprüft: Mit zwei Waffen hat der Bot die
    doppelte Munition und wechselt legitim, wenn eine leer ist. Ein Mensch
    kann das genauso.
- **Messrauschen:**
  - Mit 40 Duellen je Zelle schwanken Siegquoten um etwa ±8 Punkte; ein
    Beispiel ist Easy gegen „average“ mit 50 % bei 40 gegenüber 36 % bei
    200 Duellen.
  - Für Kalibrierung deshalb mindestens 200, für Grenzfälle 600 Duelle je
    Zelle nutzen.
- **Bekannter Map-Fehler:**
  - Der v2-Audit meldet einen Hänger auf Drowned Sun Temple: 6,5 s
    Bewegungsabsicht ohne Fortschritt in TDM 1v1, Lauf 3.
  - Der Bot rutscht dort mit Restschwung in den 20 px breiten Spalt zwischen
    Abgrund `cenote-west` und Block `solar-sight-altar`.
  - Das ist der „Temple-Spalt“ aus dem Audit und für M3 eingeplant. Legacy
    kann dort genauso hängen.
- **Ein Spieler:** Der Owner-Blindtest ist ein Spieltest mit einer Person. Er
  zeigt, ob die Änderungen spürbar sind, ersetzt aber keine externen Tests.

## Reproduktion

```
npm run bot:duel -- --duels 200
npm run bot:duel -- --bot-rules v2 --duels 200
npm run bot:duel -- --bot-rules v2 --duels 600
npm run bot:audit:premium
npm run bot:audit:premium -- --bot-rules v2
```

- **Ausgaben:**
  - Legacy schreibt nach `diagnostics/duel/` und `diagnostics/bots/premium/`.
  - v2 schreibt nach `diagnostics/duel/v2/` und
    `diagnostics/bots/premium/v2/`.
- **Achtung:** Ein Legacy-Lauf mit `--duels 200` überschreibt die
  Baseline-Dateien mit 40 Duellen je Zelle. Diese stellt
  `git checkout -- diagnostics/duel` wieder her.
- **Determinismus:** Alle Läufe sind deterministisch und liefern bei
  gleichem Code exakt dieselben Zahlen.
- **Unit-Tests:** `tests/bot-fairness-v2.test.ts` prüft die Regeln einzeln:
  Waffe halten, Trefferprognose, Reaktionszeit, Ausweich-Chance, Zielfehler,
  Vorhalt, Granatenstreuung, Wiedersicht, Strafen, Wandgespür, Suche und
  Teamwissen.

## Nächster Schritt

1. **Owner-Blindtest** nach der [Anleitung](OWNER_PLAYTEST.md): sechs
   Matches A-B-B-A-B-A plus je ein Match Easy-v2 und Hard-v2.
2. **Auswertung** mit `npm run playtest:summary` gegen die Gate-Kriterien
   aus C4 des Umsetzungsplans.
3. **Entscheidung des Owners:** Wird `v2` der Standard? Erst danach ändert
   sich das öffentliche Spiel.
