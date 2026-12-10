# Asset Provenance

Stand: 2026-09-30

Nach Angabe des Projekteigentuemers wurden die vorhandenen Spielassets mit
ChatGPT erzeugt. Fuer aeltere Assets liegen in diesem Repository derzeit keine
einzelnen Prompts oder Erstellungsdaten vor. Neue Assets werden ab jetzt hier
einzeln dokumentiert.

## Vorläufige Audio-Inventur und Dateiumbenennung

Am 2026-09-30 wurden die 17 bereits eingecheckten WAV-Dateien ausschließlich
nach ihrer Funktion im Spiel umbenannt. Der SHA-256-Wert jeder Datei war vor
und nach dem Umbenennen identisch: Es gab **keine** Klangbearbeitung und keine
neue Rechtefreigabe. Die ursprünglichen Namen bleiben hier zur Rückverfolgung
erhalten. Für keine der 17 Dateien liegt im Repository derzeit ein belastbarer
Einzelnachweis zu Urheber, Quelle und Nutzungsrecht vor; auch unauffällige
Dateinamen sind deshalb nicht als freigegeben anzusehen.

| Runtime-Key | Bisheriger Dateiname | Neuer Dateiname |
| --- | --- | --- |
| `step1` | `step1.wav` | `footstep-01.wav` |
| `step2` | `step2.wav` | `footstep-02.wav` |
| `step3` | `step3.wav` | `footstep-03.wav` |
| `step4` | `step4.wav` | `footstep-04.wav` |
| `step5` | `step5.wav` | `footstep-05.wav` |
| `getPowerup` | `get powerup.wav` | `pickup-powerup.wav` |
| `weaponUp` | `weapon up.wav` | `pickup-weapon.wav` |
| `playerUmf` | `player umf.wav` | `player-hurt.wav` |
| `railFire` | `doom_sniper_smg_crit.wav` | `rail-fire.wav` |
| `rocketFire` | `quake_rpg_fire.wav` | `rocket-fire.wav` |
| `healthGlass` | `syringegun_reload_glass2.wav` | `health-glass.wav` |
| `healthAir` | `syringegun_reload_air2.wav` | `health-air.wav` |
| `botBulletFire` | `pistol.wav` | `bot-bullet-fire.wav` |
| `botDeath` | `imp death 2.wav` | `bot-death.wav` |
| `railHitConfirm` | `CrowdPlay_ControllerPress.wav` | `rail-hit-confirm.wav` |
| `whipSwing` | `slap_swing.wav` | `arc-lash-swing.wav` |
| `whipHit` | `slap_hit4.wav` | `arc-lash-hit.wav` |

Die sechs lokalen, nicht eingecheckten Dateien unter `public/assets/sounds/neu/`
gehören zu separatem WIP und wurden weder umbenannt noch in den Runtime-Pfad
aufgenommen. Vor einem Release muss die Herkunft aller tatsächlich
ausgelieferten Audiodateien belegt oder die betroffenen Sounds durch
eigenständig erstellte beziehungsweise nachweisbar lizenzierte Aufnahmen
ersetzt werden. Ein neuer Name oder eine leichte Verfremdung genügt dafür nicht.

## `public/assets/league-menu-arena-v1.png`

- Erstellt: 2026-07-13
- Werkzeug: OpenAI ImageGen, eingebauter Generierungsmodus
- Abmessungen: 1672 x 941 Pixel
- Nachbearbeitung: keine; generierte PNG-Datei unveraendert in das Projekt
  uebernommen
- Einsatzzweck: Fullscreen-Hintergrund fuer Hauptmenue und League HQ

Prompt:

> Use case: stylized-concept. Asset type: fullscreen web arena game main-menu
> and league-hub background. Primary request: an original premium sci-fi
> industrial arena complex seen from an elevated wide cinematic viewpoint,
> suggesting competitive league play and a brutal fast arena below.
> Scene/backdrop: dark metallic foundry architecture, layered platforms,
> distant arena floor, subtle banners without symbols, atmospheric depth.
> Style/medium: polished game key art, grounded industrial realism with
> slightly stylized painted finish. Composition/framing: wide 16:9 landscape
> composition; strong environmental framing around the outer edges; calm
> low-detail negative space through the center and left-center for responsive
> HTML menu panels; no dominant character or focal object behind the UI.
> Lighting/mood: dramatic cool teal ambient light with restrained warm furnace
> glow and subtle red-versus-blue accent lights, competitive and prestigious
> rather than horror. Color palette: charcoal, deep teal, steel, muted rust,
> small controlled red and blue accents. Materials/textures: worn metal,
> concrete, light haze, restrained sparks, believable arena construction.
> Constraints: background art only; no text; no letters; no numbers; no logos;
> no emblems; no watermark; no recognizable copyrighted game design; no
> characters; no weapons; no UI panels; no fake interface elements. Avoid:
> clutter in the center, neon cyberpunk excess, bright saturated colors,
> fantasy castles, photoreal people, illegible signage.

## Neue Charakter-Spritesheets

Die Spritesheets `briarhorn-spritesheet-6x4.png`,
`ax9-mantis-spritesheet-6x4.png`, `null-courier-spritesheet-6x4.png`,
`aegis-vanguard-spritesheet-6x4.png`, `xeno-runner-spritesheet-6x4.png` und
`volt-hound-spritesheet-6x4.png`, `mirejaw-spritesheet-6x4.png`,
`scrapwing-spritesheet-6x4.png` und `prism-bastion-spritesheet-6x4.png` wurden
am 2026-07-13 mit dem eingebauten OpenAI-ImageGen-Modus erzeugt. Layout,
Nachbearbeitung und vollstaendige Prompt-Spezifikationen stehen in
`CHARACTER_ASSET_BATCH_2026-07-13.md`.

## League Branding

Die sechs Teamembleme unter `public/assets/league/teams/` und das zentrale
`public/assets/league/arena-league-emblem.png` wurden am 2026-07-13 mit dem
eingebauten OpenAI-ImageGen-Modus erzeugt. Alle Prompts, Abmessungen und
Nachbearbeitungsschritte stehen in
`LEAGUE_BRANDING_ASSET_BATCH_2026-07-13.md`.

## P1-C Banner-Pilotassets

Die folgenden Pilotassets wurden am 2026-07-14 mit dem eingebauten
OpenAI-ImageGen-Modus erzeugt und nicht aus externen Spielen uebernommen:

- `public/assets/core-relay-mast-pilot.png` (512x512 RGBA),
- `public/assets/core-relay-cloth-pilot-spritesheet-6x2.png`
  (1536x512 RGBA, 6x2 Zellen mit 256x256).

Referenzbilder waren ausschliesslich die bereits im Projekt vorhandenen
`core-relay-banner.png`.

Promptset:

> Core Relay Mast: Remove only the hanging white-and-gold cloth from the
> existing premium Core Relay banner. Reconstruct the hidden dark metal mast,
> gold brackets and cyan energy core. Keep the original top-down rendering,
> proportions and palette. Single centered sprite on a perfectly flat solid
> #ff00ff chroma-key background. No cloth, shadow, particles, text or watermark.

> Core Relay Cloth: Create exactly twelve cloth-only animation frames in a
> regular 6-column by 2-row grid, matching the existing white fabric, gold
> edging and centered cyan relay emblem. Row 1 trails left; row 2 trails right.
> Each row moves from calm through a restrained flutter and back. Identical
> scale and attachment anchor in every cell, flat #ff00ff background, no mast,
> shadows, labels, separators, particles or alternate designs.

Nachbearbeitung:

1. Chroma-Key-Entfernung mit dem offiziellen Imagegen-Helfer
   `remove_chroma_key.py`, Border-Autokey, Soft Matte und Despill.
2. Exakte Rasterung mit `scripts/normalize-generated-spritesheet.py`.
3. Mast mit `scripts/optimize-transparent-asset.py` auf 512x512 normalisiert.
4. Beide finalen PNGs wurden visuell und automatisiert auf Raster, RGBA-Typ und
   vollstaendige Zellen geprueft.

### Verworfener AX-9-Versuch

Ein AX-9-Special-Idle wurde ebenfalls mit ImageGen erzeugt und technisch
erprobt. Die menschliche Live-Abnahme am 2026-07-14 bewertete die Animation als
unklar und eher buggy. Das PNG wird nicht geladen, nicht staged und nicht als
Produktasset committed; ein Rollout auf weitere Charaktere findet nicht statt.
Die lokale untracked Quelle sowie Chroma-/Alpha-Zwischenquellen unter
`tmp/imagegen/` bleiben geschuetztes Arbeitsmaterial und keine Runtime-Dateien.

## P1 UI-Portraets

Am 2026-07-14 wurden fuer alle neun Fighter eigenstaendige 512x512-RGBA-
Roster-Portraets mit dem eingebauten OpenAI-ImageGen-Modus erzeugt. Als
Identitaetsreferenzen dienten ausschliesslich die vorhandenen Gameplay-
Spritesheets dieses Projekts. Vollstaendige Prompt-Spezifikation,
figurenspezifische Leitplanken, Dateiliste und Nachbearbeitung stehen in
`CHARACTER_UI_PORTRAIT_BATCH_2026-07-14.md`.

## Foundry Circuit Premium-Rebuild

Das integrierte Foundry-Masterbild
`public/assets/foundry-circuit/arena-master-v2.png` und die bitidentische
Quick-Play-Vorschau
`public/assets/map-previews/flow-circuit-v2-overview.png` wurden am 2026-07-18
mit dem eingebauten OpenAI-ImageGen-Modus erzeugt. Das Bild wurde nach der
menschlichen Abnahme unveraendert aus
`docs/concepts/foundry-circuit-rebuild-target-v2.png` uebernommen. Prompt,
Edit-Ziel und technische Leitplanken stehen in
`docs/concepts/foundry-circuit-rebuild-target-v2-prompt.md`.

## Temple of the Drowned Sun: Spiegelkorrektur der roten Seite

Am 2026-12-11 wurden `public/assets/jungle-temple/arena-master-v2.png` und
`public/assets/map-previews/drowned-sun-temple-v2-overview.png` lokal
nachbearbeitet, ohne neue Bildgenerierung:

- Die Kollision der Karte ist spiegelsymmetrisch, das Bild war es auf der
  roten (östlichen) Seite nicht. Sechs Deckungsinseln lagen dort 30–50 px
  neben ihrer Kollision und hatten teils eine andere Form.
- Für jede dieser Inseln wurde der gespiegelte Ausschnitt der blauen Seite
  samt 20 px Bodenrand mit weich auslaufender Maske eingesetzt (Pillow,
  horizontal gespiegelt, keine Skalierung des Masters).
- Bildgröße, Farbtyp (RGB) und alle übrigen Pixel bleiben unverändert. Der
  vorherige Stand ist über die Git-Historie wiederherstellbar.

## Arena-Twilight-Menüassets

Die folgenden Assets wurden am 2026-08-24 mit dem eingebauten
OpenAI-ImageGen-Modus eigens für das neue responsive Menü erzeugt:

- `public/assets/ui/menu/arena-twilight-desktop-v1.webp`
  (1672 × 941, RGB): textfreier weiter Blick in ein hochwertiges orbitales
  Arena-Foyer mit Glas, Vegetation, kühlen Cyan-Akzenten, ruhigen Flächen für
  HTML-Menüs und zurückhaltendem Morgenlicht; keine Personen, Waffen, Logos,
  Schrift, UI-Panels oder Wasserzeichen.
- `public/assets/ui/menu/arena-twilight-mobile-v1.webp`
  (853 × 1844, RGB): hochformatige Companion-Komposition derselben
  Arena-Twilight-Umgebung mit klarer vertikaler Tiefenführung, ruhiger Mitte
  und abgedunkelten Randzonen für lesbare Mobile-Menüs; keine Schrift, Logos,
  Figuren, Waffen, UI oder Wasserzeichen.
- `public/assets/ui/menu/league-tier-proving-v1.png`
  (512 × 512, RGBA): symmetrisches silbernes Einstiegs-Ligaabzeichen mit
  cyanfarbenem Energiekern, transparenter Hintergrund, kein Text.
- `public/assets/ui/menu/league-tier-contender-v1.png`
  (512 × 512, RGBA): komplexeres platin-/tealfarbenes Ligaabzeichen als klarer
  visueller Aufstieg vom Proving-Tier, transparenter Hintergrund, kein Text.
- `public/assets/ui/menu/league-tier-apex-v1.png`
  (512 × 512, RGBA): prestigeträchtiges gold-/schwarzes Meisterschaftsabzeichen
  mit geometrischem Arena-Kern, transparenter Hintergrund, kein Text.

Prompt-Leitplanken für alle fünf Generierungen: originelles Premium-Sci-Fi-
Sportdesign, klare symmetrische Formsprache, lesbare Silhouette auch in kleiner
UI-Darstellung, keine geschützten Marken oder wiedererkennbaren Fremddesigns.
Die Hintergründe wurden ohne inhaltliche Retusche als WebP-Runtimefassung
übernommen; die Abzeichen wurden als transparente PNGs übernommen.
