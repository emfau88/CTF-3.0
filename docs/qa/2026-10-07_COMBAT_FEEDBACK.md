# Owner-Feedback: Pulse-Kadenz und Waffen-Drops

Stand: 2026-10-07. Lokaler Fix, nicht committed oder veröffentlicht.

## Auftrag und Befund

Der Owner beobachtet eine möglicherweise niedrigere Pulse-Feuerrate im
Qualifier als im ersten regulären Helix-Match und einen fälschlich am
Todes-Drop sichtbaren Spawnkreis.

### Pulse Repeater: kein unterschiedlicher Waffenwert gefunden

`ARENA_WEAPON_CATALOG.pulse` legt den Cooldown gemeinsam auf 160 ms fest.
`fireArenaProjectile` in `v1Weapons.ts` verwendet ihn für beide Worlds;
`updateActorWorld` reduziert den Cooldown mit derselben Simulationszeit.
`createQualifierWorld` verändert nur Waffenroster und Map-Pickups, nicht die
Waffenparameter. Gehaltener Linksklick und R erzeugen über die gemeinsame
Desktop-Eingabelogik automatische Pulse-Feueranforderungen.

`tests/qualifier-pulse-cadence.test.ts` vergleicht die tatsächlichen Runtime-
Schussereignisse und verbleibende Munition unter isolierten, gleichen
Bedingungen. Qualifier und reguläres Helix-TDM werden mit gehaltenem
Linksklick/R bei 10-, 16- und 33-ms-Frames verglichen. Die Resultate sind
identisch; die Intervalle betragen 160 ms beziehungsweise bei 33-ms-Frames
165 ms durch die Framegrenze, in beiden Matches gleichermaßen.

Das ist ein überprüfbarer Code-/Simulationsnachweis, kein Beweis, dass der
Owner sich das unterschiedliche Gefühl einbildet. Andere Waffen, Einzelklicks,
reale Framezeiten und Feedbackwahrnehmung sind damit nicht ausgeschlossen.
Falls der Eindruck bleibt: gleicher Waffenname und Eingabeweg (Linksklick
halten oder R halten) in beiden Matches vergleichen. Keine vorsorgliche
Änderung an Feuerrate, Schaden, Munition oder Projektiltempo.

### Todes-Drop: bestätigter Rendererfehler

`PhaserArenaPickupRenderer` benutzte die feste Spawnstation auch für
`origin === "death-drop"`. Der Renderer blendet für Drops jetzt Pad,
Pad-Energie und Glow aus, zeichnet keine Ringe/Labels und setzt das
Waffenbild auf die Drop-Position statt es über der Station schweben zu lassen.
`PhaserArenaRendererPort` erzeugt Spawn-Partikel nur für aktive Map-Pickups.

Nicht verändert: vier Sekunden Drop-Lebensdauer, exakte Restmunition,
Teilaufnahme und Ablauf, kein Drop beim Sturz, Bots/Qualifier-Dropregeln,
Flaggenrückgabe und permanente Map-Pickups. Keine Audio- oder Assetänderung.

## Prüfung

- Vollständiger Unit-/Integrationstestlauf: 262/262 bestanden.
- Test-Typecheck: bestanden.
- Produktionsbuild: bestanden; bestehende Warnung zu großen JS-Chunks bleibt.
- Der erste Buildversuch scheiterte am Sandbox-Dateizugriff (`EPERM` beim
  Auflösen von `index.html`); außerhalb der Sandbox bestand derselbe Build.
- Neue Renderer-Regressionen in `tests/pickup-rendering.test.ts` prüfen alle
  sechs Pickup-Waffen, fehlende Station/Ringe/Labels, Änderung der Restmunition,
  Ablauf/Entfernung, unveränderte Map-Respawns sowie den echten Partikelemitter.
- Browser-Sichtprüfung mit echten Runtime-Assets und echtem Phaser-Renderer:
  sechs feste Spawns oben, sechs Todes-Drops unten. Pads bleiben nur oben;
  unten ist jeweils nur das Waffenbild sichtbar. Keine Browser-Konsolenfehler.
  Separater temporärer Aufbau unter
  `tmp/qa/death-drop-rendering-2026-10-07.html`; kein Produktfeature,
  keine Save-Veränderung und nicht Teil des Produktionsbuilds.
- Vollständige Browser-E2E: 13/13 bestanden (einschließlich Qualifier und
  Sechs-Match-Karriereflow; 1,4 Minuten).
- `git diff --check`: bestanden.

## Grenzen und Übergabe

- Kein vollständiger menschlicher Karriere-/Balance-Test abgeschlossen.
- Neue Korrektur ist lokal, nicht auf GitHub Pages.
- Bestehender Owner-Spielstand wurde weder zurückgesetzt noch für die
  Sichtprüfung verwendet. Nicht verwandtes WIP bleibt unberührt.
- Phase 5 bleibt offen. Das Pulse-Feedback bleibt als Beobachtung dokumentiert,
  nicht als reproduzierter Qualifier-Balancefehler.
