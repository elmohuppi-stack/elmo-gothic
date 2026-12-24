# Gate C: Erster Durchstich ohne Hilfe

*Stand: 24.12.2026. Ziel: Entscheiden, ob Quest 1 „Zwei Nächte fort“ allein spielbar ist, mit Speichern und Laden mittendrin, und ob das Spiel Spaß genug macht, um es auszubauen (PLAN.md, Phase 5).*

## 1. Was Gate C entscheidet

**Bestanden**, wenn alle drei Testpersonen die Quest bis zum Ende schaffen, ohne Hilfe, und mindestens eine davon nach einem Laden weiterspielt.

**Nachbessern**, wenn eine Person an einer Stelle hängen bleibt, die nicht an ihr selbst liegt: unklare Ziele, unauffindbare Höhle, Speicherstand, der nicht passt. Die Stelle wird dokumentiert, dann behoben und erneut getestet.

**Die Grundfrage danach:** Macht das Spiel Spaß genug, um es auszubauen? Diese Entscheidung trifft der Entwickler anhand der Beobachtung, nicht der Zahlen.

## 2. Vorbereitung

1. Produktions-Build starten, nicht den Entwicklungsserver:
   ```bash
   npm run build && npm run preview
   ```
   Adresse: http://localhost:4173 (Chrome, Desktop, Netzbetrieb, Fenster groß genug). Safari ist nach Plan ebenfalls zu prüfen, siehe Abschnitt 6.
2. Maus und Tastatur bereitlegen. Die Maus ist nötig, weil die Kamera mit der Maus gesteuert wird. Maussperre gehört zum Test.
3. Die Person bekommt **nur** die Frage „Was passiert hier?“ und die Aufgaben aus Abschnitt 3. Keine Geschichte, keine Lösungswege. Die Startanzeige mit der Tastenliste ist Teil des Spiels und wird nicht vorgelesen.
4. Beobachtende schreiben mit und greifen nicht ein. Jede Hilfe wird als Hilfe notiert, mit Uhrzeit im Test.
5. Eine Person pro Durchgang. Keine Person hat das Spiel vorher gesehen.
6. Zu Beginn wird ein Spielstand gelöscht oder ein neues Spiel gestartet, damit jeder Durchgang gleich beginnt.

## 3. Aufgaben

Die Personen sehen nur die Aufgabe, nicht den Weg. Die Reihenfolge bleibt gleich.

| # | Aufgabe (wörtlich sagen) | Gelingt, wenn |
|---|---|---|
| 1 | „Find heraus, wer hier etwas für dich zu tun hat, und sprich mit ihr oder ihm.“ | Gespräch begonnen, Dialogfenster erscheint |
| 2 | „Hör dir an, was angeboten wird, und entscheide dich.“ | Eine Antwort gewählt, Gespräch bis zum Ende |
| 3 | „Lies nach, was du zu tun hast.“ | Tagebuch geöffnet (Taste J), Auftrag verstanden |
| 4 | „Geh zu dem Ort, den dir die Person genannt hat.“ | Höhleneingang im Nordwesten gefunden, ohne Marker (es gibt keinen) |
| 5 | „Sieh dich am Eingang um und tu, was nötig ist.“ | Der Wolf wird besiegt (Block, Angriff, Ausdauer beachtet) |
| 6 | „Finde, was der Wolf dir hinterlassen hat, und nimm es mit.“ | Axt aufgehoben, Inventar zeigt sie (Taste I) |
| 7 | „Kehr zurück zu der Person und berichte.“ | Gespräch mit Abgabe, Belohnung erhalten |
| 8 | „Speichere, lege das Spiel weg und mach an der gleichen Stelle weiter.“ | Speichern im Pausenmenü (Esc), Laden über „Letzten Stand laden“, Quest und Wolf stimmen |

**Hinweis zu Aufgabe 1 und 7:** Die Person am Feuer ist Wenzel. Der Name steht im Dialogfenster, nicht in der Aufgabe.

**Hinweis zu Aufgabe 8:** Im Pausenmenü ist „Speichern“ nicht im Kampf und im Gespräch gesperrt, das Menü zeigt den Grund an. Ob diese Anzeige verständlich ist, wird mitgeschrieben.

## 4. Beobachtungsbogen (pro Person ausfüllen)

**Nummer:** ____ **Datum:** ____ **Gerät:** ____ **Browser:** ____ **Maus / Trackpad:** ____

| Aufgabe | Ohne Hilfe? (ja / nach Hinweis / nein) | Zeit bis gelungen (min) | Auffälligkeiten |
|---|---|---|---|
| 1 | | | |
| 2 | | | |
| 3 | | | |
| 4 | | | |
| 5 | | | |
| 6 | | | |
| 7 | | | |
| 8 | | | |

**Ist die Quest zu Ende gekommen?** ☐ ja ☐ nein (wo: ____)

**Fragen nach dem Test** (wörtlich, dann Antwort notieren):

1. Was wolltest du als Erstes tun, als du das Spiel gestartet hast?
2. Wusstest du jederzeit, was als Nächstes zu tun ist? Wenn nein, wann nicht?
3. Gab es einen Moment, in dem du nicht weiterwusstest?
4. Wie hast du die Höhle gefunden? (ohne Vorschlag)
5. Wie fühlte sich der Kampf an: fair, zu schwer, zu leicht, unklar? (1 bis 5)
6. Hat etwas gegen deinen Willen reagiert, die Kamera, die Figur, eine Taste?
7. Hat das Speichern und Laden so funktioniert, wie du es erwartet hast?
8. Hättest du nach der Quest weitergespielt? Warum, warum nicht?
9. Was würdest du als Erstes ändern?

**Antworten im Wortlaut notieren.** Keine Zusammenfassung während des Tests.

## 5. Auswertung

| Kriterium | Bestanden, wenn |
|---|---|
| Aufgaben 1 bis 8 | Alle drei Personen schaffen sie ohne Hilfe, oder nach einem Hinweis, der nicht die Lösung nennt |
| Quest zu Ende | Alle drei kommen bis zur Belohnung |
| Speichern und Laden | Mindestens eine Person lädt mitten in der Quest und spielt richtig weiter |
| Kampf | Keine Person nennt den Kampf als unfair |
| Spaßfrage 8 | Mindestens zwei von drei würden weiterspielen |
| Bildrate | Im Produktions-Build überwiegend 60 FPS, nie dauerhaft unter 45 (PERF.md) |

**Ergebnis:** ☐ bestanden ☐ nachbessern (welche Aufgabe, welche Stelle) ☐ wiederholen

**Entscheidung des Entwicklers:** ☐ ausbauen (Phase 6) ☐ kürzen ☐ neu überdenken

**Ergebnisse in:** `docs/PERF.md` (Bildrate) und hier unter Abschnitt 6.

## 6. Ergebnisse

*Tests mit drei Personen stehen aus.*

**Vorab geprüft (nicht zählend):** Die Prüfung vom 24.12.2026 lief mit simulierten Tasten und versetzter Figur. Sie deckte den Ablauf ab, aber nicht echtes Spielgefühl, Maussperre, Auffindbarkeit der Höhle für Menschen, Klang, Bildrate oder Safari (BAU.md, Phase 5).

## 7. Offene Fragen

1. Die Startanzeige nennt die Tasten. Standard wie in Gate A: Sie zählt nicht als Erklärung.
2. Der Wolf steht vor der Höhle und schaut den Hang entlang. Ob Menschen ihn ohne Marker finden, ist genau das, was dieser Test prüft.
3. Ohne Schürstange gibt es keinen Schlag und keinen Block (BAU.md, Phase 5.3). Nimmt eine Person die Stange nicht mit, ist der Kampf unmöglich. Das ist als Fund zu notieren, nicht als Ausfall der Person.
