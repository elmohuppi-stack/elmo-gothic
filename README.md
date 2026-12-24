# Elmo-Gothic

Ein eigenständiges 3D-Action-Rollenspiel im Browser, inspiriert von der Atmosphäre klassischer PC-Rollenspiele wie Gothic 1. Du wirst auf einer Insel ausgesetzt, die es offiziell nicht gibt, beginnst als Niemand in einem rauen Waldtal, findest dich ohne Questmarker zurecht und verdienst dir jede Stärke.

> **Status (24.12.2026):** Phase 5 ist gebaut: Die erste kleine Geschichte ist spielbar, mit Speichern und Laden. Offen ist Gate C (drei Personen spielen sie ohne Hilfe durch), außerdem Gate A, ein Test mit echtem Gamepad sowie Safari und die Bildrate.

*Elmo-Gothic ist ein interner Arbeitstitel und wird vor einer Veröffentlichung ersetzt.*

## Eckdaten

| | |
|---|---|
| Genre | 3D-Action-Rollenspiel, Third Person, ein Spieler |
| Plattform | Desktop-Browser auf macOS, später eigene App |
| Technik | Babylon.js, TypeScript, Vite, Havok Physics |
| Referenzgerät | MacBook Air M2, 8 GB |
| Stil | Modernisiertes Retro-3D, rau und zurückhaltend |

## Dokumente

| Dokument | Beantwortet |
|---|---|
| [docs/VISION.md](docs/VISION.md) | **Warum und was:** Spielidee, Säulen, Look, Welt, Grenzen |
| [docs/STORY.md](docs/STORY.md) | **Die Geschichte (Spoiler):** Insel Arken, Figuren, Quests, Enden |
| [docs/PLAN.md](docs/PLAN.md) | **Wann:** Prüfergebnis, Phasen, Gates, Risiken, offene Entscheidungen |
| [docs/BAU.md](docs/BAU.md) | **Wie:** Architektur, Datenformate, Arbeitspakete, Regeln für die KI |

## Phasen

| # | Phase | Gate |
|---|---|---|
| 1 | Technischer Grundprototyp ✅ | |
| 2 | Figur und Spielgefühl (gebaut, Gate A offen) | A |
| 3 | Look des Tals (Gate B bestanden) | B |
| 4 | Kampf ✅ | |
| 5 | Erster Durchstich (gebaut, Gate C offen) | C |
| 6 | Inventar und Charakter | |
| 7 | Bewohntes Lager | |
| 8 | Spielausschnitt | D |
| 9 | Erweiterung | |
| 10 | Veröffentlichung | E |

## Der erste Meilenstein

Im Waldtal starten, das Lager finden, einen Bewohner ansprechen, eine Aufgabe annehmen, einen gefährlichen Gegner besiegen, ein Fundstück mitnehmen und ins Lager zurückkehren. Erst wenn das funktioniert, wächst die Welt.

## Entwicklung

Voraussetzungen: Node.js ab 22.12, aktuelles Chrome oder Safari, Blender ab Phase 3.

```bash
npm install
```

```bash
npm run dev
```

Dann http://localhost:5173 öffnen und in die Szene klicken.

```bash
npm test
```

```bash
npm run lint
```

```bash
npm run build
```

### Steuerung

| Taste | Funktion |
|---|---|
| W A S D oder Pfeiltasten | Laufen |
| Umschalt | Sprinten |
| Alt (Option) | Gehen |
| Leertaste | Springen |
| Maus | Kamera |
| E | Ansprechen, aufheben, im Gespräch weiter |
| 1 bis 4 | Im Gespräch: Antwort wählen |
| J, I | Tagebuch, Inventar |
| 1 | Waffe ziehen oder wegstecken (Schlagen und Blocken ziehen sie von selbst) |
| F oder Linksklick | Leichter Angriff, gehalten schwerer |
| C | Ausfallstoß |
| R | Wirbelschlag |
| Q oder Rechtsklick | Blocken, im letzten Moment Parade, ein Schlag direkt danach ist ein Konter |
| Leertaste | Ausweichen, mit Richtungstaste (mit gezogener Waffe) |
| Klick, F oder Leertaste | Nach einer Niederlage neu versuchen |
| Esc | Pause und Menü mit Steuerungsübersicht, Speichern, Laden, „Neues Spiel“ |
| H | Tastenhilfe ein und aus |
| T | Werteregler (zum Anklicken erst Esc drücken) |
| N | Nächste Lichtstimmung: Morgen, Tag, Abend, Nacht |
| F3 oder ^ (Taste links oben) | Debug-Anzeige |

**Gamepad:** linker Stick laufen (halb ausgelenkt langsamer), rechter Stick Kamera, A springen, rechter Trigger oder Stickdruck sprinten, Start Pause.

Die Adresse mit `?res=1` senkt die Renderauflösung. Im Entwicklungsmodus startet `?nolock` ohne Maussperre.

### Testparcours

Vom Start aus: links drei Rampen (20°, 40°, 65°, die steile ist nicht begehbar), rechts Stufen und der Testgegner, geradeaus Wand, Engstelle und zwei Blöcke.

## Rechtliches

Alle Inhalte sind eigenständig oder stammen aus Quellen mit geprüfter Lizenz. Fremde Assets werden vor dem Import in `docs/ASSET_LICENSES.md` eingetragen. Aus anderen Spielen wird nichts übernommen.
