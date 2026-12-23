# Stilprobe (Entscheidung E2)

*Stand: 23.12.2026. Alle vier Pakete sind heruntergeladen und in `?stilprobe` zu sehen.*

**Beobachtung:** Die Szene hat 161 Draw Calls und etwa 1,9 Mio. Dreiecke in der Hauptansicht. Das liegt über dem Budget (300 Draw Calls, 1,5 Mio. Dreiecke), ist aber bei zwei Figuren, Haus, Bäumen und Waldboden kein Endwert. Der Vergleich der Stile ist davon nicht betroffen.

Figur, Haus, Baum, Fels und Boden kommen nebeneinander in eine Szene und werden in den vier Lichtstimmungen (Taste N) beurteilt.

| Familie | Paket | Liefert | Download | Lizenz |
|---|---|---|---|---|
| A: Quaternius (vereinfacht) | [Medieval Village MegaKit, Standard](https://quaternius.itch.io/medieval-village-megakit) | Haus | ca. 153 MB | CC0 |
| A | [Stylized Nature MegaKit, Standard](https://quaternius.itch.io/stylized-nature-megakit) | Baum, Fels, Gras | ca. 99 MB | CC0 |
| A | [Modular Character Outfits, Fantasy, Standard](https://quaternius.itch.io/modular-character-outfits-fantasy) | Kleidung für die Figur | ca. 263 bis 280 MB | CC0 |
| B: Poly Haven (realistisch) | `rock_moss_set_01`, `forrest_ground_01`, `fir_sapling` (glTF, 1k) | Fels, Boden, junge Tanne | ca. 32 MB | CC0 |

Die Größen der Quaternius-Pakete stammen aus der Websuche und sind nicht selbst geprüft.

- **A** passt zur Figur und enthält Haus und Kleidung. Risiko: zu freundlich für die raue Stimmung der Vision.
- **B** wirkt rauer, hat aber kein passendes Haus und keine Kleidung. Große Bäume sind viel zu schwer (`pine_tree_01`: fast 1 GB).

Die Originale kommen nach `assets-src/download/` (nicht im Repository). Ins Spiel kommen nur die verwendeten Teile, mit Eintrag in `ASSET_LICENSES.md`.

## Mischvariante

`?stilprobe=mix`: Familie A (Haus, Bäume, Kleidung, glatter Fels von A) mit den Felsen von B und dem Waldboden von B. Die Tannen von B fehlen. Ergebnis der Sichtung am 23.12.2026: Die Felsen von B wirken deutlich rauer als die glatten Felsen von A. Das Bild passt insgesamt zusammen. Entscheidung E2 steht noch aus.
