# Bot-Duell-Benchmark

- Lauf: 2026-12-10T19-02-51-103Z
- Git: 99c278319d1db1b3de67d8b8c5f6c8fbf866ca2b (dirty)
- Bot-Regeln: v2
- Map: helix-canopy-v2; 40 Duelle je Zeile und Stufe; 16 ms/Frame; max. 15.04 s je Duell
- Skript-Proxy gegen echten TdmBotController. **Kein menschlicher Spieltest**; die Werte zeigen Richtungen, keine absoluten Siegquoten echter Spieler.
- Statistische Unschärfe bei 40 Duellen: etwa ±8 Prozentpunkte.

## Bot-Siegquote

| Szenario | Proxy | Waffen | Distanz | Bot sieht Projektile | Easy | Normal | Hard |
| --- | --- | --- | ---: | --- | ---: | ---: | ---: |
| good-pulse-300 | good | pulse | 300 | ja | 0 % | 23 % | 28 % |
| good-pulse-300-no-evasion | good | pulse | 300 | nein | 0 % | 20 % | 25 % |
| average-pulse-300 | average | pulse | 300 | ja | 48 % | 78 % | 73 % |
| average-pulse-300-no-evasion | average | pulse | 300 | nein | 48 % | 78 % | 78 % |
| average-pulse-160 | average | pulse | 160 | ja | 70 % | 88 % | 95 % |
| good-shard-300 | good | shard | 300 | ja | 20 % | 28 % | 35 % |
| average-shard-300 | average | shard | 300 | ja | 8 % | 20 % | 10 % |
| average-pulse-shard-300 | average | pulse+shard | 300 | ja | 57 % | 60 % | 60 % |
| good-pulse-shard-300 | good | pulse+shard | 300 | ja | 35 % | 63 % | 68 % |

## Details

Schnelle Wechsel: Bot-Schüsse mit einer anderen Waffe als der vorige Schuss, weniger als 500 ms danach (Interleaving), Mittel je Duell.

| Szenario | Stufe | Proxy-Sieg | Bot-Sieg | Zeitlimit | Ø Duell | Proxy-DPS | Bot-DPS | Schnelle Wechsel |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| good-pulse-300 | casual | 100 % | 0 % | 0 % | 4.3 s | 23 | 8 | 0 |
| good-pulse-300 | normal | 78 % | 23 % | 0 % | 4.9 s | 18 | 14 | 0 |
| good-pulse-300 | strong | 73 % | 28 % | 0 % | 5.3 s | 17 | 13 | 0 |
| good-pulse-300-no-evasion | casual | 100 % | 0 % | 0 % | 4.3 s | 23 | 8 | 0 |
| good-pulse-300-no-evasion | normal | 80 % | 20 % | 0 % | 4.8 s | 19 | 13 | 0 |
| good-pulse-300-no-evasion | strong | 75 % | 25 % | 0 % | 4.7 s | 18 | 14 | 0 |
| average-pulse-300 | casual | 50 % | 48 % | 3 % | 4.8 s | 17 | 17 | 0.1 |
| average-pulse-300 | normal | 23 % | 78 % | 0 % | 4.3 s | 17 | 22 | 0.2 |
| average-pulse-300 | strong | 25 % | 73 % | 3 % | 3.8 s | 18 | 25 | 0.1 |
| average-pulse-300-no-evasion | casual | 50 % | 48 % | 3 % | 4.8 s | 17 | 17 | 0.1 |
| average-pulse-300-no-evasion | normal | 23 % | 78 % | 0 % | 4.3 s | 16 | 21 | 0.2 |
| average-pulse-300-no-evasion | strong | 20 % | 78 % | 3 % | 3.9 s | 16 | 24 | 0.2 |
| average-pulse-160 | casual | 30 % | 70 % | 0 % | 3.5 s | 20 | 27 | 0.1 |
| average-pulse-160 | normal | 10 % | 88 % | 3 % | 2.5 s | 22 | 40 | 0.2 |
| average-pulse-160 | strong | 5 % | 95 % | 0 % | 2.3 s | 21 | 44 | 0.2 |
| good-shard-300 | casual | 80 % | 20 % | 0 % | 4.2 s | 22 | 19 | 0 |
| good-shard-300 | normal | 73 % | 28 % | 0 % | 4.5 s | 21 | 19 | 0 |
| good-shard-300 | strong | 65 % | 35 % | 0 % | 5.2 s | 18 | 16 | 0 |
| average-shard-300 | casual | 93 % | 8 % | 0 % | 4 s | 24 | 18 | 0.1 |
| average-shard-300 | normal | 75 % | 20 % | 5 % | 4.4 s | 22 | 18 | 0.1 |
| average-shard-300 | strong | 90 % | 10 % | 0 % | 4.3 s | 23 | 17 | 0.1 |
| average-pulse-shard-300 | casual | 43 % | 57 % | 0 % | 4.4 s | 19 | 19 | 0.1 |
| average-pulse-shard-300 | normal | 40 % | 60 % | 0 % | 3.9 s | 19 | 22 | 0.2 |
| average-pulse-shard-300 | strong | 40 % | 60 % | 0 % | 4.4 s | 16 | 19 | 0.1 |
| good-pulse-shard-300 | casual | 63 % | 35 % | 3 % | 4.1 s | 22 | 18 | 0 |
| good-pulse-shard-300 | normal | 38 % | 63 % | 0 % | 4.1 s | 17 | 22 | 0 |
| good-pulse-shard-300 | strong | 33 % | 68 % | 0 % | 4.2 s | 16 | 21 | 0 |
