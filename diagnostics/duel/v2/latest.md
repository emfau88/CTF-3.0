# Bot-Duell-Benchmark

- Lauf: 2026-12-10T18-34-10-944Z
- Git: 60e6ee589c85e541765f057a00bfceb955f741bd (dirty)
- Bot-Regeln: v2
- Map: helix-canopy-v2; 40 Duelle je Zeile und Stufe; 16 ms/Frame; max. 15.04 s je Duell
- Skript-Proxy gegen echten TdmBotController. **Kein menschlicher Spieltest**; die Werte zeigen Richtungen, keine absoluten Siegquoten echter Spieler.
- Statistische Unschärfe bei 40 Duellen: etwa ±8 Prozentpunkte.

## Bot-Siegquote

| Szenario | Proxy | Waffen | Distanz | Bot sieht Projektile | Easy | Normal | Hard |
| --- | --- | --- | ---: | --- | ---: | ---: | ---: |
| good-pulse-300 | good | pulse | 300 | ja | 3 % | 5 % | 15 % |
| good-pulse-300-no-evasion | good | pulse | 300 | nein | 3 % | 3 % | 0 % |
| average-pulse-300 | average | pulse | 300 | ja | 30 % | 55 % | 48 % |
| average-pulse-300-no-evasion | average | pulse | 300 | nein | 28 % | 45 % | 55 % |
| average-pulse-160 | average | pulse | 160 | ja | 13 % | 25 % | 33 % |
| good-shard-300 | good | shard | 300 | ja | 10 % | 20 % | 45 % |
| average-shard-300 | average | shard | 300 | ja | 5 % | 10 % | 8 % |
| average-pulse-shard-300 | average | pulse+shard | 300 | ja | 40 % | 48 % | 38 % |
| good-pulse-shard-300 | good | pulse+shard | 300 | ja | 13 % | 13 % | 57 % |

## Details

Schnelle Wechsel: Bot-Schüsse mit einer anderen Waffe als der vorige Schuss, weniger als 500 ms danach (Interleaving), Mittel je Duell.

| Szenario | Stufe | Proxy-Sieg | Bot-Sieg | Zeitlimit | Ø Duell | Proxy-DPS | Bot-DPS | Schnelle Wechsel |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| good-pulse-300 | casual | 98 % | 3 % | 0 % | 5.1 s | 20 | 6 | 0 |
| good-pulse-300 | normal | 95 % | 5 % | 0 % | 4.4 s | 22 | 10 | 0 |
| good-pulse-300 | strong | 85 % | 15 % | 0 % | 5.9 s | 16 | 11 | 0 |
| good-pulse-300-no-evasion | casual | 98 % | 3 % | 0 % | 5.1 s | 20 | 6 | 0 |
| good-pulse-300-no-evasion | normal | 98 % | 3 % | 0 % | 4.6 s | 22 | 10 | 0 |
| good-pulse-300-no-evasion | strong | 100 % | 0 % | 0 % | 4.6 s | 22 | 9 | 0 |
| average-pulse-300 | casual | 70 % | 30 % | 0 % | 6 s | 15 | 11 | 0.2 |
| average-pulse-300 | normal | 43 % | 55 % | 3 % | 5.2 s | 16 | 16 | 0.2 |
| average-pulse-300 | strong | 53 % | 48 % | 0 % | 4.6 s | 18 | 17 | 0.2 |
| average-pulse-300-no-evasion | casual | 70 % | 28 % | 3 % | 6.2 s | 15 | 11 | 0.2 |
| average-pulse-300-no-evasion | normal | 53 % | 45 % | 3 % | 5.2 s | 16 | 15 | 0.2 |
| average-pulse-300-no-evasion | strong | 45 % | 55 % | 0 % | 4.8 s | 16 | 18 | 0.2 |
| average-pulse-160 | casual | 88 % | 13 % | 0 % | 1.9 s | 52 | 38 | 0.4 |
| average-pulse-160 | normal | 75 % | 25 % | 0 % | 1.8 s | 52 | 48 | 0.4 |
| average-pulse-160 | strong | 65 % | 33 % | 3 % | 1.7 s | 52 | 51 | 0.5 |
| good-shard-300 | casual | 88 % | 10 % | 3 % | 5.2 s | 19 | 15 | 0 |
| good-shard-300 | normal | 80 % | 20 % | 0 % | 4.7 s | 20 | 17 | 0 |
| good-shard-300 | strong | 55 % | 45 % | 0 % | 5.2 s | 17 | 17 | 0 |
| average-shard-300 | casual | 95 % | 5 % | 0 % | 4.9 s | 20 | 13 | 0.1 |
| average-shard-300 | normal | 90 % | 10 % | 0 % | 4.6 s | 21 | 14 | 0.2 |
| average-shard-300 | strong | 90 % | 8 % | 3 % | 4.5 s | 22 | 15 | 0.1 |
| average-pulse-shard-300 | casual | 57 % | 40 % | 3 % | 5.5 s | 15 | 13 | 0.1 |
| average-pulse-shard-300 | normal | 53 % | 48 % | 0 % | 4.9 s | 17 | 16 | 0.2 |
| average-pulse-shard-300 | strong | 63 % | 38 % | 0 % | 4.6 s | 18 | 16 | 0.2 |
| good-pulse-shard-300 | casual | 88 % | 13 % | 0 % | 5 s | 19 | 13 | 0 |
| good-pulse-shard-300 | normal | 88 % | 13 % | 0 % | 4.4 s | 22 | 15 | 0 |
| good-pulse-shard-300 | strong | 40 % | 57 % | 3 % | 4.3 s | 18 | 20 | 0 |
