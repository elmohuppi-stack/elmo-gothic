# Asset-Lizenzen

Jedes Fremd-Asset steht hier, bevor es ins Projekt kommt.

| Datei in `public/assets/models/character/` | Quelle | Lizenz | Autor | Übernommen | Änderungen |
|---|---|---|---|---|---|
| `player.glb`: Kopf | [Universal Base Characters, Standard](https://quaternius.itch.io/universal-base-characters) | CC0 1.0 | Quaternius | 23.12.2026, aus `elmo-zelda`. Quelle liegt in `assets-src/character/` | Von `tools/blender/make_character.py`: nur Kopf, Augen und Brauen, Brauen braun |
| `player.glb`: Bauernkleidung mit Armen und Händen | [Modular Character Outfits - Fantasy, Standard](https://quaternius.itch.io/modular-character-outfits-fantasy) | CC0 1.0 | Quaternius | 24.12.2026, aus `assets-src/download/` | Legacy-Fassung, zweite Farbe, an das Skelett des Kopfes gehängt. Texturen auf 1024 px, JPEG |
| `player.glb`: Frisur (Scheitel) und Bart | [Universal Base Characters, Standard](https://quaternius.itch.io/universal-base-characters) | CC0 1.0 (`License_Standard.txt` im Paket) | Quaternius | 18.12.2026 geladen, liegt in `assets-src/download/` | Fassung „Rigged to Head Bone“, braun getönt, an das Skelett des Kopfes gehängt |
| `npc_foreman.glb` (Wenzel) | Dieselben Pakete wie `player.glb`, Frisur „Hair_Buzzed“ | CC0 1.0 | Quaternius | 24.12.2026, aus `assets-src/` | Von `tools/blender/make_character.py -- npc_foreman`: helle Fassung der Bauernkleidung, Haare, Bart und Brauen grau |
| `animations.glb` | [Universal Animation Library, Standard](https://quaternius.itch.io/universal-animation-library) | CC0 1.0 | Quaternius | 23.12.2026, aus `elmo-zelda` | Mit `tools/prune_animations.py` auf 10 Clips und Drehungen reduziert, dazu 6 daraus abgeleitete Kampfclips (`tools/combat_clips.py`) |

## Im Spiel verwendet

| Datei in `public/assets/textures/ground/` | Quelle | Lizenz | Autor | Übernommen | Änderungen |
|---|---|---|---|---|---|
| `forrest_ground_01_diff_512.jpg`, `forrest_ground_01_nor_512.jpg` | https://polyhaven.com/a/forrest_ground_01 | CC0 1.0 | Poly Haven | 23.12.2026, aus `assets-src/download/` | Farbtextur und OpenGL-Normalkarte, auf 512 px verkleinert, JPEG-Qualität 80 (142 KB und 172 KB statt 830 KB und 1,4 MB). Rauheitskarte nicht übernommen, der Boden hat keinen Glanz (Glanzfarbe schwarz). Gekachelt auf 4 m. |

| Teile in `public/assets/world/ausschnitt_v1.glb` | Quelle | Lizenz | Autor | Übernommen | Änderungen |
|---|---|---|---|---|---|
| Wände, Ecken, Dach, Giebel, Schornstein, Tür, Fenster, Wagen, Kisten, Zaun | [Medieval Village MegaKit, Standard](https://quaternius.itch.io/medieval-village-megakit) | CC0 1.0 | Quaternius | 23.12.2026, aus `assets-src/download/` | Von `make_ausschnitt.py` gesetzt. Texturen höchstens 1024 px, ohne Transparenz als JPEG. |
| `Pine_1` bis `Pine_5`, `DeadTree_1` und `_2`, `Bush_Common`, Gräser, `Fern_1`, Kiesel | [Stylized Nature MegaKit, Standard](https://quaternius.itch.io/stylized-nature-megakit) | CC0 1.0 | Quaternius | 23.12.2026, aus `assets-src/download/` | Texturen höchstens 512 px. Die Büsche nutzen die grüne Laubtextur der Laubbäume. |
| Felsen | Poly Haven: `rock_moss_set_01` (1k), siehe unten | CC0 1.0 | Poly Haven | 23.12.2026, aus `assets-src/download/` | Auf etwa 1 % der Dreiecke vereinfacht. Für den Höhleneingang zusätzlich in der Höhe gestreckt; Feuerstelle aus den Kieseln und eigenen Formen. |

Umgebungsgeräusche (Wind) entstehen im Browser aus Rauschen (`src/engine/ambience.ts`). Es gibt keine Audiodatei und daher keinen Lizenzbedarf.

## Sprachaufnahmen

`public/assets/audio/dialog/*.mp3`: eigene Texte, am 24.12.2026 mit Gemini-TTS (`gemini-3.1-flash-tts-preview`, Vertex AI, Stimmen „Charon“ und „Algenib“) von `tools/vertonen.mjs` erzeugt, Lautheit auf −18 LUFS, Wenzel um 15 % beschleunigt. KI-erzeugte Stimmen; die Nutzungsbedingungen von Google sind vor einer Veröffentlichung zu prüfen und die Stimmen dort als KI-erzeugt zu nennen. Der Hinweis steht seit dem 24.12.2026 im Startmenü (`ui/overlay.ts`).

## Stilprobe (nur Entwicklung, nicht ausgeliefert)

Liegen unter `assets-src/download/` (nicht versioniert) und werden nur vom Entwicklungsserver (`vite.config.ts`) und nur mit `?stilprobe` geladen. Stand 23.12.2026.

| Paket | Quelle | Lizenz | Autor | Anmerkung |
|---|---|---|---|---|
| Medieval Village MegaKit [Standard] | https://quaternius.itch.io/medieval-village-megakit | CC0 1.0 | Quaternius | Haus, Wagen, Kisten |
| Stylized Nature MegaKit [Standard] | https://quaternius.itch.io/stylized-nature-megakit | CC0 1.0 | Quaternius | Bäume, Fels, Gras |
| Modular Character Outfits - Fantasy [Standard] | https://quaternius.itch.io/modular-character-outfits-fantasy | CC0 1.0 | Quaternius | Kleidung, nur A-Pose |
| Poly Haven: rock_moss_set_01, forrest_ground_01, fir_sapling (1k) | https://polyhaven.com, Lizenz: https://polyhaven.com/license (am 23.12.2026 gelesen) | CC0 1.0 (Lizenzseite: „Our assets are all licensed as CC0“, Namensnennung nicht nötig, aber erwünscht; kommerzielle Nutzung erlaubt) | Poly Haven | Fels, Waldboden, Tanne. Nicht übernommen: Vorschaubilder, Renderings, Texte (laut Nutzungsbedingungen nicht CC0). Die FAQ war im Abruf leer. |
