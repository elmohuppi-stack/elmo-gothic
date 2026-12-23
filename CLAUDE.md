# Regeln für KI-Assistenten

Projekt: Elmo-Gothic, ein 3D-Action-RPG im Browser (Babylon.js, TypeScript, Vite, Havok).

## Vor jeder Aufgabe lesen
1. `docs/PLAN.md`: laufende Phase und Abnahme
2. `docs/BAU.md`: Architektur, Konventionen, Arbeitspakete
3. `docs/STORY.md` nur bei Inhaltsarbeit (Spoiler)

## Regeln
- Ein abgegrenztes Arbeitspaket zur Zeit, danach ein Commit.
- Nur Pakete und Systeme der laufenden Phase. Neue Abhängigkeiten begründen.
- `src/core` und `src/game` importieren weder Babylon noch `engine`, `view`, `ui`, `input`, `debug`.
- Spielwerte stehen in `src/data/*.json` mit Zod-Schema.
- Babylon-Schnittstellen in `node_modules` nachsehen, nicht aus dem Gedächtnis schreiben.
- Fehler zuerst nachstellen, dann beheben, wenn möglich mit Test.
- Bestehendes nicht ohne Grund umbauen, Dateien unter etwa 400 Zeilen.
- Fremd-Assets nur mit Eintrag in `docs/ASSET_LICENSES.md`.
- Ehrlich berichten, was im Browser geprüft wurde und was nicht.

## Fertig, wenn
`npm run lint`, `npm test` und `npm run build` laufen, die Konsole fehlerfrei bleibt, es im Browser ausprobiert wurde und die Dokumente stimmen.
