# Bot-Duell-Benchmark

- Lauf: 2026-12-10T18-25-57-013Z
- Git: be0b02ab4de1f21502bb2a462a2a2485ed64a51e (dirty)
- Bot-Regeln: v2
- Map: helix-canopy-v2; 40 Duelle je Zeile und Stufe; 16 ms/Frame; max. 15.04 s je Duell
- Skript-Proxy gegen echten TdmBotController. **Kein menschlicher Spieltest**; die Werte zeigen Richtungen, keine absoluten Siegquoten echter Spieler.
- Statistische Unschärfe bei 40 Duellen: etwa ±8 Prozentpunkte.

## Bot-Siegquote

| Szenario | Proxy | Waffen | Distanz | Bot sieht Projektile | Easy | Normal | Hard |
| --- | --- | --- | ---: | --- | ---: | ---: | ---: |
| good-pulse-300 | good | pulse | 300 | ja | 3 % | 0 % | 0 % |
| good-pulse-300-no-evasion | good | pulse | 300 | nein | 0 % | 0 % | 0 % |
| average-pulse-300 | average | pulse | 300 | ja | 30 % | 38 % | 38 % |
| average-pulse-300-no-evasion | average | pulse | 300 | nein | 25 % | 23 % | 23 % |
| average-pulse-160 | average | pulse | 160 | ja | 28 % | 38 % | 45 % |
| good-shard-300 | good | shard | 300 | ja | 20 % | 40 % | 55 % |
| average-shard-300 | average | shard | 300 | ja | 10 % | 8 % | 8 % |
| average-pulse-shard-300 | average | pulse+shard | 300 | ja | 48 % | 50 % | 45 % |
| good-pulse-shard-300 | good | pulse+shard | 300 | ja | 38 % | 55 % | 57 % |

## Details

Schnelle Wechsel: Bot-Schüsse mit einer anderen Waffe als der vorige Schuss, weniger als 500 ms danach (Interleaving), Mittel je Duell.

| Szenario | Stufe | Proxy-Sieg | Bot-Sieg | Zeitlimit | Ø Duell | Proxy-DPS | Bot-DPS | Schnelle Wechsel |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| good-pulse-300 | casual | 90 % | 3 % | 8 % | 7 s | 14 | 5 | 0 |
| good-pulse-300 | normal | 100 % | 0 % | 0 % | 6.1 s | 16 | 5 | 0 |
| good-pulse-300 | strong | 100 % | 0 % | 0 % | 6.1 s | 16 | 5 | 0 |
| good-pulse-300-no-evasion | casual | 100 % | 0 % | 0 % | 5.1 s | 20 | 4 | 0 |
| good-pulse-300-no-evasion | normal | 100 % | 0 % | 0 % | 4.6 s | 22 | 5 | 0 |
| good-pulse-300-no-evasion | strong | 100 % | 0 % | 0 % | 4.6 s | 22 | 4 | 0 |
| average-pulse-300 | casual | 70 % | 30 % | 0 % | 5.8 s | 15 | 12 | 0.4 |
| average-pulse-300 | normal | 63 % | 38 % | 0 % | 5.9 s | 15 | 13 | 0.3 |
| average-pulse-300 | strong | 63 % | 38 % | 0 % | 5.6 s | 16 | 14 | 0.3 |
| average-pulse-300-no-evasion | casual | 73 % | 25 % | 3 % | 6.3 s | 15 | 10 | 0.2 |
| average-pulse-300-no-evasion | normal | 78 % | 23 % | 0 % | 5.7 s | 16 | 11 | 0.3 |
| average-pulse-300-no-evasion | strong | 78 % | 23 % | 0 % | 5.8 s | 16 | 12 | 0.3 |
| average-pulse-160 | casual | 73 % | 28 % | 0 % | 2.3 s | 41 | 34 | 0.4 |
| average-pulse-160 | normal | 63 % | 38 % | 0 % | 2.3 s | 40 | 37 | 0.5 |
| average-pulse-160 | strong | 55 % | 45 % | 0 % | 2.2 s | 40 | 40 | 0.5 |
| good-shard-300 | casual | 75 % | 20 % | 5 % | 6.1 s | 15 | 13 | 0 |
| good-shard-300 | normal | 57 % | 40 % | 3 % | 5.6 s | 16 | 15 | 0 |
| good-shard-300 | strong | 45 % | 55 % | 0 % | 5.5 s | 16 | 16 | 0 |
| average-shard-300 | casual | 83 % | 10 % | 8 % | 5.3 s | 18 | 13 | 0.2 |
| average-shard-300 | normal | 93 % | 8 % | 0 % | 4.5 s | 22 | 14 | 0.3 |
| average-shard-300 | strong | 93 % | 8 % | 0 % | 4.5 s | 22 | 14 | 0.3 |
| average-pulse-shard-300 | casual | 50 % | 48 % | 3 % | 5.2 s | 15 | 14 | 0.2 |
| average-pulse-shard-300 | normal | 48 % | 50 % | 3 % | 5.5 s | 14 | 14 | 0.3 |
| average-pulse-shard-300 | strong | 53 % | 45 % | 3 % | 5.4 s | 16 | 14 | 0.3 |
| good-pulse-shard-300 | casual | 63 % | 38 % | 0 % | 5.1 s | 17 | 16 | 0 |
| good-pulse-shard-300 | normal | 43 % | 55 % | 3 % | 5.5 s | 15 | 16 | 0 |
| good-pulse-shard-300 | strong | 40 % | 57 % | 3 % | 5.4 s | 15 | 17 | 0 |
