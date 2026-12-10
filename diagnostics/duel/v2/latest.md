# Bot-Duell-Benchmark

- Lauf: 2026-12-10T19-04-44-402Z
- Git: 0b2da940f0126b018f805a51d14b19e18ee898f8 (dirty)
- Bot-Regeln: v2
- Map: helix-canopy-v2; 200 Duelle je Zeile und Stufe; 16 ms/Frame; max. 15.04 s je Duell
- Skript-Proxy gegen echten TdmBotController. **Kein menschlicher Spieltest**; die Werte zeigen Richtungen, keine absoluten Siegquoten echter Spieler.
- Statistische Unschärfe bei 40 Duellen: etwa ±8 Prozentpunkte.

## Bot-Siegquote

| Szenario | Proxy | Waffen | Distanz | Bot sieht Projektile | Easy | Normal | Hard |
| --- | --- | --- | ---: | --- | ---: | ---: | ---: |
| good-pulse-300 | good | pulse | 300 | ja | 3 % | 16 % | 24 % |
| good-pulse-300-no-evasion | good | pulse | 300 | nein | 3 % | 16 % | 24 % |
| average-pulse-300 | average | pulse | 300 | ja | 36 % | 68 % | 79 % |
| average-pulse-300-no-evasion | average | pulse | 300 | nein | 36 % | 68 % | 79 % |
| average-pulse-160 | average | pulse | 160 | ja | 63 % | 86 % | 89 % |
| good-shard-300 | good | shard | 300 | ja | 25 % | 33 % | 42 % |
| average-shard-300 | average | shard | 300 | ja | 4 % | 21 % | 13 % |
| average-pulse-shard-300 | average | pulse+shard | 300 | ja | 46 % | 58 % | 55 % |
| good-pulse-shard-300 | good | pulse+shard | 300 | ja | 27 % | 53 % | 60 % |

## Details

Schnelle Wechsel: Bot-Schüsse mit einer anderen Waffe als der vorige Schuss, weniger als 500 ms danach (Interleaving), Mittel je Duell.

| Szenario | Stufe | Proxy-Sieg | Bot-Sieg | Zeitlimit | Ø Duell | Proxy-DPS | Bot-DPS | Schnelle Wechsel |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| good-pulse-300 | casual | 97 % | 3 % | 0 % | 4.3 s | 23 | 7 | 0 |
| good-pulse-300 | normal | 84 % | 16 % | 0 % | 4.9 s | 19 | 13 | 0 |
| good-pulse-300 | strong | 76 % | 24 % | 0 % | 5.1 s | 18 | 13 | 0 |
| good-pulse-300-no-evasion | casual | 97 % | 3 % | 0 % | 4.3 s | 23 | 7 | 0 |
| good-pulse-300-no-evasion | normal | 85 % | 16 % | 0 % | 4.7 s | 20 | 13 | 0 |
| good-pulse-300-no-evasion | strong | 77 % | 24 % | 0 % | 4.6 s | 19 | 14 | 0 |
| average-pulse-300 | casual | 62 % | 36 % | 2 % | 4.6 s | 19 | 16 | 0.2 |
| average-pulse-300 | normal | 30 % | 68 % | 3 % | 4.4 s | 18 | 21 | 0.2 |
| average-pulse-300 | strong | 20 % | 79 % | 2 % | 4 s | 17 | 24 | 0.2 |
| average-pulse-300-no-evasion | casual | 62 % | 36 % | 2 % | 4.6 s | 19 | 16 | 0.2 |
| average-pulse-300-no-evasion | normal | 29 % | 68 % | 4 % | 4.4 s | 17 | 21 | 0.2 |
| average-pulse-300-no-evasion | strong | 19 % | 79 % | 2 % | 3.9 s | 18 | 24 | 0.3 |
| average-pulse-160 | casual | 37 % | 63 % | 1 % | 3.6 s | 21 | 26 | 0.2 |
| average-pulse-160 | normal | 14 % | 86 % | 1 % | 2.5 s | 21 | 39 | 0.2 |
| average-pulse-160 | strong | 12 % | 89 % | 0 % | 2.2 s | 22 | 44 | 0.3 |
| good-shard-300 | casual | 75 % | 25 % | 1 % | 4.4 s | 21 | 18 | 0 |
| good-shard-300 | normal | 66 % | 33 % | 2 % | 4.5 s | 20 | 19 | 0 |
| good-shard-300 | strong | 58 % | 42 % | 0 % | 4.9 s | 18 | 18 | 0 |
| average-shard-300 | casual | 95 % | 4 % | 2 % | 3.8 s | 26 | 19 | 0.1 |
| average-shard-300 | normal | 74 % | 21 % | 6 % | 4.2 s | 23 | 19 | 0.1 |
| average-shard-300 | strong | 86 % | 13 % | 2 % | 4.1 s | 24 | 18 | 0.1 |
| average-pulse-shard-300 | casual | 53 % | 46 % | 1 % | 4.2 s | 20 | 19 | 0.1 |
| average-pulse-shard-300 | normal | 41 % | 58 % | 1 % | 4.1 s | 19 | 22 | 0.2 |
| average-pulse-shard-300 | strong | 44 % | 55 % | 2 % | 4.3 s | 18 | 20 | 0.2 |
| good-pulse-shard-300 | casual | 72 % | 27 % | 2 % | 4 s | 23 | 18 | 0 |
| good-pulse-shard-300 | normal | 47 % | 53 % | 1 % | 4.1 s | 18 | 21 | 0 |
| good-pulse-shard-300 | strong | 40 % | 60 % | 0 % | 4.2 s | 17 | 21 | 0 |
