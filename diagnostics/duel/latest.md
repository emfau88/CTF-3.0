# Bot-Duell-Benchmark

- Lauf: 2026-12-10T18-25-39-276Z
- Git: be0b02ab4de1f21502bb2a462a2a2485ed64a51e (dirty)
- Bot-Regeln: legacy
- Map: helix-canopy-v2; 40 Duelle je Zeile und Stufe; 16 ms/Frame; max. 15.04 s je Duell
- Skript-Proxy gegen echten TdmBotController. **Kein menschlicher Spieltest**; die Werte zeigen Richtungen, keine absoluten Siegquoten echter Spieler.
- Statistische Unschärfe bei 40 Duellen: etwa ±8 Prozentpunkte.

## Bot-Siegquote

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
| average-pulse-300 | casual | 57 % | 40 % | 3 % | 5.7 s | 15 | 14 | 0.9 |
| average-pulse-300 | normal | 43 % | 55 % | 3 % | 5.9 s | 14 | 14 | 0.9 |
| average-pulse-300 | strong | 48 % | 50 % | 3 % | 5.6 s | 15 | 15 | 0.9 |
| average-pulse-300-no-evasion | casual | 60 % | 35 % | 5 % | 6.3 s | 14 | 11 | 0.8 |
| average-pulse-300-no-evasion | normal | 65 % | 33 % | 3 % | 5.7 s | 16 | 13 | 1 |
| average-pulse-300-no-evasion | strong | 63 % | 38 % | 0 % | 5.7 s | 15 | 13 | 1 |
| average-pulse-160 | casual | 53 % | 48 % | 0 % | 2.2 s | 42 | 40 | 1.5 |
| average-pulse-160 | normal | 38 % | 60 % | 3 % | 2.1 s | 42 | 44 | 1.5 |
| average-pulse-160 | strong | 30 % | 68 % | 3 % | 2 s | 41 | 47 | 1.4 |
| good-shard-300 | casual | 75 % | 20 % | 5 % | 6.1 s | 15 | 13 | 0 |
| good-shard-300 | normal | 57 % | 40 % | 3 % | 5.6 s | 16 | 15 | 0 |
| good-shard-300 | strong | 45 % | 55 % | 0 % | 5.5 s | 16 | 16 | 0 |
| average-shard-300 | casual | 70 % | 25 % | 5 % | 5.3 s | 18 | 15 | 1.1 |
| average-shard-300 | normal | 83 % | 15 % | 3 % | 4.5 s | 22 | 17 | 1 |
| average-shard-300 | strong | 80 % | 18 % | 3 % | 4.5 s | 21 | 17 | 1 |
| average-pulse-shard-300 | casual | 23 % | 75 % | 3 % | 4.5 s | 13 | 20 | 22.5 |
| average-pulse-shard-300 | normal | 18 % | 83 % | 0 % | 4.9 s | 11 | 19 | 24.8 |
| average-pulse-shard-300 | strong | 23 % | 78 % | 0 % | 4.6 s | 12 | 20 | 24.3 |
| good-pulse-shard-300 | casual | 33 % | 68 % | 0 % | 5.1 s | 14 | 18 | 30.1 |
| good-pulse-shard-300 | normal | 33 % | 68 % | 0 % | 4.8 s | 15 | 20 | 31 |
| good-pulse-shard-300 | strong | 18 % | 80 % | 3 % | 4.9 s | 14 | 20 | 32.3 |
