# Messwerte

Ziele stehen in [PLAN.md](PLAN.md), Abschnitt 3.

## Phase 1, 23.12.2026 (graues Testgelände)

| Größe | Wert | Ziel |
|---|---|---|
| Draw Calls (mit Schatten) | 39–41 | ≤ 300 |
| Dreiecke (Hauptansicht, ohne Schattendurchlauf) | ca. 2.200 | ≤ 1,5 Mio. |
| Dynamische Schattenlichter | 1 | 1 |
| Download, komprimiert (HTML, Haupt-JS, CSS, WASM) | ca. 1,0 MB | ≤ 30 MB |
| Renderzeit je Bild inkl. GPU-Abschluss | Median 3,8 ms, 90 % unter 6,9 ms | unter 16,7 ms |

Renderzeit gemessen auf einem Apple M2 bei 1536 × 1152 in der eingebetteten Vorschau der Claude-App.

In der Tauri-Test-App (Debug-Build, 1650 × 1077, Startansicht) zeigte die Anzeige 60 FPS.

**Noch offen:** echte Bildrate in Chrome und Safari, direkt nach dem Start und nach 15 Minuten. Die eingebettete Vorschau drosselt die Bildsignale (angezeigt 30–45 FPS, auch ohne Rendern sehr wenige), ihre FPS-Werte sind deshalb nicht verwendbar.

## Phase 2, 23.12.2026 (mit animierter Figur)

| Größe | Wert |
|---|---|
| Draw Calls (mit Schatten) | 38–41 |
| Dreiecke (Hauptansicht) | ca. 30.000 |
| Download, komprimiert (inkl. Figur und Texturen) | ca. 7,0 MB |

Bildrate in Chrome und Safari weiterhin ungemessen.

## Phase 3, 23.12.2026 (Produktions-Build, graues Testgelände, Stand mit Himmelskuppel und Spieluhr)

| Größe | Wert | Ziel |
|---|---|---|
| Draw Calls (mit Schatten) | 42 | ≤ 300 |
| Dreiecke (Hauptansicht) | ca. 32.600 | ≤ 1,5 Mio. |
| Download, komprimiert (alle Dateien in `dist/`) | ca. 8,0 MB | ≤ 30 MB |

- Die Draw Calls sind gegenüber Phase 2 (38–41) auf 42 gestiegen. Vermutlich kommt die Himmelskuppel dazu. Das ist nicht einzeln geprüft.
- Der Download enthält auch die Testwelt (GLB und Bodentextur, zusammen ca. 0,8 MB). Sie wird nur mit `?welt=test` im Entwicklungsmodus geladen, liegt aber im Build in `public/`. Bei der Veröffentlichung ist das zu prüfen.
- Die Testwelt (`?welt=test`) gibt es nur im Entwicklungsmodus. Ihre Werte sind deshalb nicht im Produktions-Build gemessen. Im Entwicklungsmodus zeigte sie 12–13 Draw Calls und ca. 31.400 Dreiecke.
- Bildrate: nicht gemessen. Die Anzeige des Browser-Panes ist dafür nicht verlässlich (siehe Phase 1). Messung in Chrome und Safari, direkt nach dem Start und nach 15 Minuten, steht noch aus.

## Phase 3, Ausschnitt mit Tal, 23.12.2026 (Messung nach Schritt 5, Entwicklungsmodus `?welt=ausschnitt`)

| Größe | Wert | Ziel |
|---|---|---|
| Draw Calls (mit Schatten) | 55 | ≤ 300 |
| Dreiecke (Hauptansicht) | ca. 440.000 | ≤ 1,5 Mio. |
| Download ohne Welt, komprimiert (`dist/`, Produktions-Build) | ca. 7,8 MB | ≤ 30 MB |
| Welt-GLB, unkomprimiert | 14,3 MB | nur Entwicklung, wird im Produktions-Build nicht geladen |

- Die Welt-GLB enthält 18 Bilder (JPEG und PNG, je bis 1024 Pixel). Sie ist schon verkleinert, Kompression mit KTX2 ist deshalb nicht nötig. Würde die Welt später im Produktions-Build geladen, läge der Download bei grob 21 MB, also im Budget.
- Bildrate: weiterhin nicht gemessen. Die Vorschau zeigte 9 bis 41 FPS und ist dafür nicht verlässlich. Messung in Chrome und Safari steht noch aus.

## Phase 3, überarbeiteter Ausschnitt (Entwicklungsmodus `?welt=ausschnitt`, Vorschau der Claude-App, 1536 × 1152)

| Größe | Wert | Ziel |
|---|---|---|
| Draw Calls (mit Schatten) | 51 bis 88 je nach Blick | ≤ 300 |
| Dreiecke (Hauptansicht) | ca. 0,95 bis 1,38 Mio. | ≤ 1,5 Mio. einschließlich Schatten |
| Welt-GLB | 7,7 MB (vorher 14,3 MB) | im Produktions-Build nicht geladen |

- Die Anzeige zählt den Schattendurchlauf nicht mit. Beim Blick nach Norden vom Start (1,38 Mio.) liegt die Summe mit Schatten vermutlich über 1,5 Mio. Das ist nicht gemessen.
- Bildrate: in der Vorschau nicht verlässlich (15 bis 60 FPS). In Chrome mit dem neuen Stand neu messen. Die 60 FPS aus der ersten Sichtung stammen von der alten, leeren Fassung.

## Phase 3, Schattenwerfer gefiltert (Entwicklungsmodus `?welt=ausschnitt`, Vorschau der Claude-App, 1536 × 1152)

Raster über das Tal: x und z von −80 bis 80 in 20-m-Schritten, je 8 Blickrichtungen (648 Ansichten), Stimmung Tag, Kamera mit Startneigung. Die Werte enthalten den Schattendurchlauf.

| Dreiecke | ohne Filter | mit Filter | Ziel |
|---|---|---|---|
| Maximum | 1,78 Mio. | 1,42 Mio. | ≤ 1,5 Mio. |
| Median | ca. 1,02 Mio. | ca. 0,74 Mio. | – |
| Ansichten über dem Ziel | 67 | 0 | 0 |

Stand der Tabelle: 622 von 648 Ansichten, der Rest war beim Ablesen noch nicht gemessen.

- **Berichtigung:** Die Debug-Anzeige (`getActiveIndices`) zählt den Schattendurchlauf mit. Die Aussage im Abschnitt darüber ist falsch. Nachgeprüft durch Mitzählen der WebGL-Zeichenaufrufe (Summe aus Bild und Schattenkarte gleich dem Wert der Anzeige).
- Ursache: Babylon zeichnete alle Schattenwerfer des Tals in die 40 × 40 m große Schattenkarte, konstant 378.000 Dreiecke. `view/shadowCasters.ts` lässt weg, was nicht in die Karte fallen kann.
- Bildvergleich mit und ohne Filter (Stimmung Abend, stehende Ansicht, Figur ausgeblendet): an einer Stelle mit 3 Blickrichtungen pixelgleich, an 3 weiteren Stellen mit 4 Blickrichtungen ebenfalls.
- Nicht gemessen: andere Kameraneigungen, die Bereiche jenseits von ±80 m, die Bildrate.

