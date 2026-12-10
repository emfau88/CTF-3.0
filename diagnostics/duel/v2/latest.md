# Bot-Duell-Benchmark

- Lauf: 2026-12-10T18-46-20-151Z
- Git: 8da1ad969c4a0073f736b6e57d41821f17670ccd (dirty)
- Bot-Regeln: v2
- Map: helix-canopy-v2; 40 Duelle je Zeile und Stufe; 16 ms/Frame; max. 15.04 s je Duell
- Skript-Proxy gegen echten TdmBotController. **Kein menschlicher Spieltest**; die Werte zeigen Richtungen, keine absoluten Siegquoten echter Spieler.
- Statistische Unschärfe bei 40 Duellen: etwa ±8 Prozentpunkte.

## Bot-Siegquote

| Szenario | Proxy | Waffen | Distanz | Bot sieht Projektile | Easy | Normal | Hard |
| --- | --- | --- | ---: | --- | ---: | ---: | ---: |
| good-pulse-300 | good | pulse | 300 | ja | 0 % | 18 % | 18 % |
| good-pulse-300-no-evasion | good | pulse | 300 | nein | 0 % | 15 % | 20 % |
| average-pulse-300 | average | pulse | 300 | ja | 50 % | 75 % | 80 % |
| average-pulse-300-no-evasion | average | pulse | 300 | nein | 50 % | 75 % | 80 % |
| average-pulse-160 | average | pulse | 160 | ja | 68 % | 88 % | 95 % |
| good-shard-300 | good | shard | 300 | ja | 20 % | 28 % | 40 % |
| average-shard-300 | average | shard | 300 | ja | 5 % | 20 % | 13 % |
| average-pulse-shard-300 | average | pulse+shard | 300 | ja | 48 % | 60 % | 63 % |
| good-pulse-shard-300 | good | pulse+shard | 300 | ja | 35 % | 57 % | 65 % |

## Details

Schnelle Wechsel: Bot-Schüsse mit einer anderen Waffe als der vorige Schuss, weniger als 500 ms danach (Interleaving), Mittel je Duell.

| Szenario | Stufe | Proxy-Sieg | Bot-Sieg | Zeitlimit | Ø Duell | Proxy-DPS | Bot-DPS | Schnelle Wechsel |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| good-pulse-300 | casual | 100 % | 0 % | 0 % | 4.3 s | 23 | 8 | 0 |
| good-pulse-300 | normal | 83 % | 18 % | 0 % | 4.9 s | 19 | 13 | 0 |
| good-pulse-300 | strong | 83 % | 18 % | 0 % | 5.3 s | 17 | 12 | 0 |
| good-pulse-300-no-evasion | casual | 100 % | 0 % | 0 % | 4.3 s | 23 | 8 | 0 |
| good-pulse-300-no-evasion | normal | 85 % | 15 % | 0 % | 4.9 s | 19 | 13 | 0 |
| good-pulse-300-no-evasion | strong | 80 % | 20 % | 0 % | 4.8 s | 18 | 14 | 0 |
| average-pulse-300 | casual | 50 % | 50 % | 0 % | 4.1 s | 20 | 19 | 0.1 |
| average-pulse-300 | normal | 25 % | 75 % | 0 % | 4.1 s | 18 | 22 | 0.1 |
| average-pulse-300 | strong | 20 % | 80 % | 0 % | 3.6 s | 18 | 26 | 0.1 |
| average-pulse-300-no-evasion | casual | 50 % | 50 % | 0 % | 4.1 s | 20 | 19 | 0.1 |
| average-pulse-300-no-evasion | normal | 25 % | 75 % | 0 % | 4.1 s | 17 | 22 | 0.1 |
| average-pulse-300-no-evasion | strong | 20 % | 80 % | 0 % | 3.8 s | 17 | 26 | 0.1 |
| average-pulse-160 | casual | 33 % | 68 % | 0 % | 3.4 s | 21 | 28 | 0.1 |
| average-pulse-160 | normal | 10 % | 88 % | 3 % | 2.5 s | 22 | 40 | 0.2 |
| average-pulse-160 | strong | 5 % | 95 % | 0 % | 2.3 s | 21 | 44 | 0.2 |
| good-shard-300 | casual | 80 % | 20 % | 0 % | 4.3 s | 22 | 18 | 0 |
| good-shard-300 | normal | 73 % | 28 % | 0 % | 4.6 s | 20 | 18 | 0 |
| good-shard-300 | strong | 60 % | 40 % | 0 % | 5.3 s | 17 | 16 | 0 |
| average-shard-300 | casual | 95 % | 5 % | 0 % | 3.8 s | 26 | 18 | 0.1 |
| average-shard-300 | normal | 75 % | 20 % | 5 % | 3.9 s | 24 | 20 | 0.1 |
| average-shard-300 | strong | 88 % | 13 % | 0 % | 4.2 s | 23 | 18 | 0.1 |
| average-pulse-shard-300 | casual | 53 % | 48 % | 0 % | 3.9 s | 22 | 21 | 0.1 |
| average-pulse-shard-300 | normal | 40 % | 60 % | 0 % | 3.8 s | 20 | 23 | 0.1 |
| average-pulse-shard-300 | strong | 38 % | 63 % | 0 % | 4 s | 18 | 22 | 0.1 |
| good-pulse-shard-300 | casual | 63 % | 35 % | 3 % | 4.1 s | 22 | 18 | 0 |
| good-pulse-shard-300 | normal | 43 % | 57 % | 0 % | 4.1 s | 17 | 21 | 0 |
| good-pulse-shard-300 | strong | 35 % | 65 % | 0 % | 4.3 s | 16 | 21 | 0 |
