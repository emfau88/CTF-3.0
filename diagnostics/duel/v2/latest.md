# Bot-Duell-Benchmark

- Lauf: 2026-12-10T18-29-33-506Z
- Git: 6e9d8b8bc3c7040ad910bb2f4491592460bd5d9b (dirty)
- Bot-Regeln: v2
- Map: helix-canopy-v2; 40 Duelle je Zeile und Stufe; 16 ms/Frame; max. 15.04 s je Duell
- Skript-Proxy gegen echten TdmBotController. **Kein menschlicher Spieltest**; die Werte zeigen Richtungen, keine absoluten Siegquoten echter Spieler.
- Statistische Unschärfe bei 40 Duellen: etwa ±8 Prozentpunkte.

## Bot-Siegquote

| Szenario | Proxy | Waffen | Distanz | Bot sieht Projektile | Easy | Normal | Hard |
| --- | --- | --- | ---: | --- | ---: | ---: | ---: |
| good-pulse-300 | good | pulse | 300 | ja | 0 % | 0 % | 5 % |
| good-pulse-300-no-evasion | good | pulse | 300 | nein | 0 % | 0 % | 0 % |
| average-pulse-300 | average | pulse | 300 | ja | 20 % | 28 % | 28 % |
| average-pulse-300-no-evasion | average | pulse | 300 | nein | 25 % | 23 % | 23 % |
| average-pulse-160 | average | pulse | 160 | ja | 8 % | 15 % | 23 % |
| good-shard-300 | good | shard | 300 | ja | 8 % | 23 % | 45 % |
| average-shard-300 | average | shard | 300 | ja | 5 % | 10 % | 8 % |
| average-pulse-shard-300 | average | pulse+shard | 300 | ja | 43 % | 45 % | 38 % |
| good-pulse-shard-300 | good | pulse+shard | 300 | ja | 10 % | 15 % | 60 % |

## Details

Schnelle Wechsel: Bot-Schüsse mit einer anderen Waffe als der vorige Schuss, weniger als 500 ms danach (Interleaving), Mittel je Duell.

| Szenario | Stufe | Proxy-Sieg | Bot-Sieg | Zeitlimit | Ø Duell | Proxy-DPS | Bot-DPS | Schnelle Wechsel |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| good-pulse-300 | casual | 100 % | 0 % | 0 % | 5.1 s | 20 | 4 | 0 |
| good-pulse-300 | normal | 100 % | 0 % | 0 % | 4.5 s | 22 | 5 | 0 |
| good-pulse-300 | strong | 95 % | 5 % | 0 % | 5.9 s | 17 | 6 | 0 |
| good-pulse-300-no-evasion | casual | 100 % | 0 % | 0 % | 5.1 s | 20 | 4 | 0 |
| good-pulse-300-no-evasion | normal | 100 % | 0 % | 0 % | 4.6 s | 22 | 5 | 0 |
| good-pulse-300-no-evasion | strong | 100 % | 0 % | 0 % | 4.6 s | 22 | 4 | 0 |
| average-pulse-300 | casual | 78 % | 20 % | 3 % | 6.2 s | 15 | 10 | 0.2 |
| average-pulse-300 | normal | 73 % | 28 % | 0 % | 5.6 s | 16 | 12 | 0.3 |
| average-pulse-300 | strong | 73 % | 28 % | 0 % | 5.2 s | 18 | 12 | 0.3 |
| average-pulse-300-no-evasion | casual | 73 % | 25 % | 3 % | 6.3 s | 15 | 10 | 0.2 |
| average-pulse-300-no-evasion | normal | 78 % | 23 % | 0 % | 5.7 s | 16 | 11 | 0.3 |
| average-pulse-300-no-evasion | strong | 78 % | 23 % | 0 % | 5.8 s | 16 | 12 | 0.3 |
| average-pulse-160 | casual | 93 % | 8 % | 0 % | 1.9 s | 52 | 34 | 0.4 |
| average-pulse-160 | normal | 85 % | 15 % | 0 % | 1.9 s | 52 | 39 | 0.4 |
| average-pulse-160 | strong | 78 % | 23 % | 0 % | 1.8 s | 52 | 45 | 0.5 |
| good-shard-300 | casual | 93 % | 8 % | 0 % | 5.2 s | 19 | 15 | 0 |
| good-shard-300 | normal | 78 % | 23 % | 0 % | 4.7 s | 20 | 17 | 0 |
| good-shard-300 | strong | 55 % | 45 % | 0 % | 5.2 s | 17 | 17 | 0 |
| average-shard-300 | casual | 93 % | 5 % | 3 % | 4.9 s | 20 | 13 | 0.1 |
| average-shard-300 | normal | 90 % | 10 % | 0 % | 4.5 s | 21 | 14 | 0.2 |
| average-shard-300 | strong | 90 % | 8 % | 3 % | 4.6 s | 22 | 15 | 0.1 |
| average-pulse-shard-300 | casual | 55 % | 43 % | 3 % | 5.5 s | 15 | 13 | 0.1 |
| average-pulse-shard-300 | normal | 55 % | 45 % | 0 % | 4.9 s | 17 | 16 | 0.2 |
| average-pulse-shard-300 | strong | 63 % | 38 % | 0 % | 4.7 s | 18 | 15 | 0.2 |
| good-pulse-shard-300 | casual | 88 % | 10 % | 3 % | 5.1 s | 19 | 12 | 0 |
| good-pulse-shard-300 | normal | 85 % | 15 % | 0 % | 4.4 s | 22 | 16 | 0 |
| good-pulse-shard-300 | strong | 38 % | 60 % | 3 % | 4.4 s | 18 | 20 | 0 |
