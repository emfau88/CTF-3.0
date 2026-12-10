# M1 – Owner-Spieltest: Anleitung

Diese Anleitung gilt für den Spieltest am Ende von Meilenstein M1. Die Festlegung
steht im [Umsetzungsplan](../../audits/2026-12-10-gameplay/UMSETZUNGSPLAN.md),
Abschnitt C4. Dauer: ca. 40 Minuten.

## Ablauf

1. **Blindtest starten.** Ein Quick-Play-Match auf Helix Canopy, TDM, 2v2,
   Bots auf Normal öffnen und an die URL `&lab=blind,telemetry` anhängen.
   Oben links steht dann „LAB · Blindtest · Variante A · Match 1/6 · Telemetry“.
2. **Sechs Matches spielen.** Die Reihenfolge der Varianten ist A-B-B-A-B-A.
   - Welche Variante die alten (`legacy`) und welche die neuen (`v2`)
     Bot-Regeln nutzt, wird beim Start einmal zufällig festgelegt.
   - Das Spiel zeigt die Zuordnung nie an.
   - Nach jedem Match im Ergebnisdialog:
     - die vier Fragen beantworten,
     - optional einen Kommentar schreiben,
     - „Spieltest-Daten speichern“ klicken.
   - „Nochmal spielen“ startet das nächste Match mit der nächsten Variante.
   - Ein Match zählt erst, wenn es regulär endet. Ein Abbruch oder Neustart
     wiederholt dieselbe Variante.
3. **Stufen vergleichen.** Danach im Quick-Play-Menü:
   - ein Match mit den roten Bots auf **Easy**, URL-Zusatz `&lab=bots-v2,telemetry`;
   - ein Match mit den roten Bots auf **Hard**.

   Der neue Lab-Parameter beendet den Blindtest.
4. **Zurück zum normalen Spiel:** `&lab=off`.

## Fragen im Ergebnisdialog (Skala 1–7)

| Frage | 1 | 7 |
| --- | --- | --- |
| Schwierigkeit | sehr leicht | sehr schwer |
| Fairness | sehr unfair | sehr fair |
| Hektik | sehr ruhig | sehr hektisch |
| Lust auf noch ein Match | gar keine | sehr große |

## Daten

- **Pro Match:** Jede gespeicherte Datei
  (`core-arena-playtest-….json`) enthält Matchdaten, Antworten und Telemetrie.
- **Sicherung:** Zusätzlich hält der Browser die letzten 60 Spieltests lokal.
  „Alle auf diesem Gerät“ lädt sie gesammelt als eine Datei herunter.
- **Keine Übertragung:** Es werden keine Daten über das Netzwerk gesendet.
- **Blindtest wahren:** Die Dateien enthalten die echte Regel-Version.
  Bitte erst nach dem Test öffnen.

Gemessene Telemetrie je Match:

- Tode pro Minute und K/D
- Lebensdauer (Mittelwert und Median)
- Zeit vom ersten Treffer bis zum Tod. Eine Pause von mehr als 3 s ohne
  Schaden beginnt einen neuen Kampf.
- Anteil der Tode unter 1 s
- Anzahl der Angreifer in den 3 s vor dem Tod
- erlittener Schaden je Waffe
- Anteil des Schadens von Gegnern außerhalb des Bildausschnitts (Position des
  Schützen beim Treffer)
- Schüsse und Treffer je Waffe für dich und für die Bots

## Auswertung

```
npm run playtest:summary -- <Ordner-mit-den-JSON-Dateien> --out bericht.md
```

Das Skript entfernt doppelte Dateien. Es ordnet die Matches nach Regeln und
Bot-Stufe und prüft die Gate-Kriterien aus Abschnitt C4:

- v2 ist mindestens 1 Punkt fairer als legacy, und die Hektik ist nicht höher.
- Easy-v2 und Hard-v2 liegen in der Schwierigkeit mindestens 2 Punkte auseinander.
- Hard-v2 erreicht Fairness ≥ 4.
- Der Anteil der Tode unter 1 s sinkt.

Einschränkung: Die Daten stammen von einer Person. Sie zeigen, ob die
Änderungen spürbar sind, ersetzen aber keine externen Spieltests.
