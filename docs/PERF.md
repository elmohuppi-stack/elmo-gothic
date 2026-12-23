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
