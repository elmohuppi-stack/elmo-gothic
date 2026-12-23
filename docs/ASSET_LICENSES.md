# Asset-Lizenzen

Jedes Fremd-Asset steht hier, bevor es ins Projekt kommt.

| Datei in `public/assets/models/character/` | Quelle | Lizenz | Autor | Übernommen | Änderungen |
|---|---|---|---|---|---|
| `Superhero_Male_FullBody.gltf`, `.bin`, `T_*.png` | [Universal Base Characters, Standard](https://quaternius.itch.io/universal-base-characters) | CC0 1.0 | Quaternius | 23.12.2026, aus `elmo-zelda` | Texturen auf 1024 px verkleinert, Kleidung wird im Spiel eingefärbt |
| `animations.glb` | [Universal Animation Library, Standard](https://quaternius.itch.io/universal-animation-library) | CC0 1.0 | Quaternius | 23.12.2026, aus `elmo-zelda` | Mit `tools/prune_animations.py` auf 6 Clips und Drehungen reduziert |

## Im Spiel verwendet

| Datei in `public/assets/textures/ground/` | Quelle | Lizenz | Autor | Übernommen | Änderungen |
|---|---|---|---|---|---|
| `forrest_ground_01_diff_512.jpg`, `forrest_ground_01_nor_512.jpg` | https://polyhaven.com/a/forrest_ground_01 | CC0 1.0 | Poly Haven | 23.12.2026, aus `assets-src/download/` | Farbtextur und OpenGL-Normalkarte, auf 512 px verkleinert, JPEG-Qualität 80 (142 KB und 172 KB statt 830 KB und 1,4 MB). Rauheitskarte nicht übernommen, der Boden hat keinen Glanz (Glanzfarbe schwarz). Gekachelt auf 4 m. |

| `ausschnitt_v1.glb` (Teile daraus) | Medieval Village MegaKit [Standard]: `Wall_Plaster_Straight`, `Wall_UnevenBrick_Door_Round`, `Window_Wide_Round1` (https://quaternius.itch.io/medieval-village-megakit) | CC0 1.0 | Quaternius | 23.12.2026, aus `assets-src/download/` | Die Teile werden von `tools/blender/make_ausschnitt.py` gesetzt. Texturen auf 1024 px verkleinert. |
| `ausschnitt_v1.glb` (Teile daraus) | Poly Haven: `fir_sapling`, `rock_moss_set_01` (1k), siehe oben | CC0 1.0 | Poly Haven | 23.12.2026, aus `assets-src/download/` | Vereinfacht (Tannen auf 2 %, Felsen auf 1 % der Dreiecke), Texturen auf 1024 px verkleinert. |

Umgebungsgeräusche (Wind) entstehen im Browser aus Rauschen (`src/engine/ambience.ts`). Es gibt keine Audiodatei und daher keinen Lizenzbedarf.

## Stilprobe (nur Entwicklung, nicht ausgeliefert)

Liegen unter `assets-src/download/` (nicht versioniert) und werden nur vom Entwicklungsserver (`vite.config.ts`) und nur mit `?stilprobe` geladen. Stand 23.12.2026.

| Paket | Quelle | Lizenz | Autor | Anmerkung |
|---|---|---|---|---|
| Medieval Village MegaKit [Standard] | https://quaternius.itch.io/medieval-village-megakit | CC0 1.0 | Quaternius | Haus, Wagen, Kisten |
| Stylized Nature MegaKit [Standard] | https://quaternius.itch.io/stylized-nature-megakit | CC0 1.0 | Quaternius | Bäume, Fels, Gras |
| Modular Character Outfits - Fantasy [Standard] | https://quaternius.itch.io/modular-character-outfits-fantasy | CC0 1.0 | Quaternius | Kleidung, nur A-Pose |
| Poly Haven: rock_moss_set_01, forrest_ground_01, fir_sapling (1k) | https://polyhaven.com, Lizenz: https://polyhaven.com/license (am 23.12.2026 gelesen) | CC0 1.0 (Lizenzseite: „Our assets are all licensed as CC0“, Namensnennung nicht nötig, aber erwünscht; kommerzielle Nutzung erlaubt) | Poly Haven | Fels, Waldboden, Tanne. Nicht übernommen: Vorschaubilder, Renderings, Texte (laut Nutzungsbedingungen nicht CC0). Die FAQ war im Abruf leer. |
