# Gate A: Steuerung ohne Erklärung

*Stand: 23.12.2026. Ziel: Entscheiden, ob Bewegung, Kamera und Sprung so gut funktionieren, dass Phase 3 darauf aufbauen kann (PLAN.md, Phase 2).*

## 1. Was Gate A entscheidet

**Bestanden**, wenn alle drei Testpersonen die Aufgaben 1 bis 5 ohne Hilfe schaffen und niemand Bewegung oder Kamera als störend nennt.

**Nachbessern**, wenn eine Person bei Bewegung oder Kamera hängen bleibt oder sie als störend beschreibt. Die betroffenen Werte kommen in `data/*.json`, dann wird erneut getestet.

Zahlen dienen der Einordnung, die Entscheidung trifft die Beobachtung.

## 2. Vorbereitung

1. Produktions-Build starten, nicht den Entwicklungsserver:
   ```bash
   npm run build && npm run preview
   ```
   Adresse: http://localhost:4173 (Chrome, Desktop, Netzbetrieb, Fenster groß genug).
2. Bildschirm und Tastatur so aufstellen, dass die Person bequem sitzt. Gamepad nur, wenn es vorhanden und getestet ist.
3. Die Person bekommt **nur** die Frage „Was passiert hier?“ und die Aufgaben aus Abschnitt 3, nichts weiter. Die Startanzeige mit der Tastenliste ist Teil des Spiels und wird nicht vorgelesen.
4. Beobachtende schreiben mit, ohne einzugreifen. Hilfe wird als Hilfe notiert, nicht als Erklärung.
5. Eine Person pro Durchgang. Die Reihenfolge der Aufgaben bleibt gleich, Pausen zwischen den Personen sind frei.

## 3. Aufgaben

Die Personen sehen nur die Aufgabe, nicht den Lösungsweg. Die Positionen stammen aus `src/data/level.json` und dienen der Beobachtung.

| # | Aufgabe (wörtlich sagen) | Ort im Spiel | Gelingt, wenn |
|---|---|---|---|
| 1 | „Lauf bis zur Wand im Norden und zurück.“ | Wand bei z ≈ −10 (Testwand) | Figur erreicht die Wand und kehrt um |
| 2 | „Geh die Treppe hinauf.“ | Treppe bei x = 10, z −2 bis −7,5 | Oben auf der Plattform |
| 3 | „Spring auf den niedrigen Block.“ | Block bei (4, 0,35, −6) | Oben, ohne den Sprung zu wiederholen als Hilfe |
| 4 | „Komm auf den hohen Block.“ | Block bei (4, 1, −12) | Nicht zu schaffen, aber zu sehen, dass die Figur abprallt oder stehen bleibt. Gilt als bestanden, wenn die Person die Grenze versteht. |
| 5 | „Geh durch den schmalen Gang.“ | Gang bei x ≈ 0, z ≈ −18 | Durchgegangen, ohne steckenzubleiben |
| 6 | „Schau dich um und lauf auf die rote Figur zu.“ | Testgegner bei (6, 0, 2) | Erreicht, Kamera nachgezogen |
| 7 | „Lauf schnell, dann langsam.“ | Freies Feld | Versucht Umschalt und Alt, erkennt den Unterschied |

Aufgabe 4 ist absichtlich nicht lösbar. Wer dort hängen bleibt, zeigt, dass die Grenze verständlich ist, und nicht, dass die Steuerung schlecht ist.

## 4. Beobachtungsbogen (pro Person ausfüllen)

**Nummer:** ____ **Datum:** ____ **Gerät:** ____ **Tastatur:** ____

| Aufgabe | Ohne Hilfe? (ja / nach Hinweis / nein) | Zeit bis gelungen (s) | Auffälligkeiten |
|---|---|---|---|
| 1 | | | |
| 2 | | | |
| 3 | | | |
| 4 | | | |
| 5 | | | |
| 6 | | | |
| 7 | | | |

**Fragen nach dem Test** (wörtlich, dann Antwort notieren):

1. Was hast du gemacht, um dich zu bewegen? (ohne Vorschlag)
2. Hat sich etwas gegen deinen Willen bewegt, die Kamera oder die Figur?
3. Wie fühlt sich der Sprung an, zu kurz, zu lang, zu träge, zu schnell? (1 bis 5)
4. Wie fühlt sich die Kamera an, zu schnell, zu langsam, zu nah? (1 bis 5)
5. Gab es einen Moment, in dem du nicht weiterwusstest?
6. Was würdest du als Erstes ändern?

**Antworten im Wortlaut notieren.** Keine Zusammenfassung während des Tests.

## 5. Auswertung

| Kriterium | Bestanden, wenn |
|---|---|
| Aufgaben 1 bis 3, 5 und 6 | Alle drei Personen schaffen sie ohne Hilfe |
| Aufgabe 4 | Die Grenze wird verstanden |
| Aufgabe 7 | Mindestens zwei von drei erkennen den Unterschied zwischen Gehen und Sprinten |
| Frage 2 (Unerwünschte Bewegung) | Keine Person nennt Kamera oder Bewegung als störend |
| Bildrate | Im Produktions-Build überwiegend 60 FPS, nie dauerhaft unter 45 (PERF.md) |

**Ergebnis:** ☐ bestanden ☐ nachbessern (welche Werte, welche Aufgabe) ☐ wiederholen

**Ergebnisse in:** `docs/PERF.md` (Bildrate) und hier unter Abschnitt 6.

## 6. Ergebnisse

**23.12.2026, Rückmeldung des Entwicklers (zählt nicht als eine der drei Personen, Bogen nicht ausgefüllt):** Insgesamt in Ordnung, die Animation der Figur gefällt nicht, beim Laufen sind die Schritte zu groß. Daraufhin wurde die Schrittlänge an das Tempo angepasst.

*Tests mit drei Personen stehen aus.*

## 7. Offene Frage

Die Startanzeige nennt die Tasten. Der Plan verlangt „ohne Erklärung“. Standard in diesem Dokument: Die Startanzeige zählt nicht als Erklärung, weil sie Teil des Spiels ist. Wenn du das anders willst, entfernt man die Zeile und testet erneut.
