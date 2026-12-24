# Bau: Architektur und Arbeitspakete

*Stand: 23.12.2026. Ziele und Abnahme der Phasen stehen in [PLAN.md](PLAN.md). Weicht die Umsetzung von diesem Dokument ab, wird es im selben Commit angepasst.*

## 1. Technik

Versionen am 23.12.2026 in der npm-Registry geprüft, vor dem Anlegen kurz bestätigen.

| Bereich | Wahl | Version | Hinweis |
|---|---|---|---|
| 3D-Engine | `@babylonjs/core`, `@babylonjs/loaders` | 9.40.0 | Gezielt aus Unterpfaden importieren, sonst wächst der Build |
| Physik | `@babylonjs/havok` | 1.3.14 | WASM, rund 4 MB unkomprimiertes Paket |
| Sprache | TypeScript, `strict` | **6.0.3** | Nicht 7.x: `typescript-eslint` 8.77 verlangt eine Version unter 6.1 |
| Build | Vite | 8.4.5 | Braucht Node ab 22.12 (oder 20.19) |
| Tests | Vitest | 5.1.2 | Für die Spiellogik |
| Browsertest | Playwright | 1.66.1 | Ab Phase 5, ein kurzer Starttest |
| Datenprüfung | Zod | 4.6.7 | Ab dem ersten Datenformat |
| Navigation | `@babylonjs/addons`, `@recast-navigation/core` | 9.40.0 / 0.44.0 | Erst Phase 7 |
| Oberfläche | HTML und CSS | – | Kein Framework, kein Babylon GUI |
| Modelle | Blender, GLB | – | Bereits installiert |
| Desktop | Tauri | 2.13.1 | Nur Test nach Phase 1, sonst Phase 10 |

Pakete kommen erst dazu, wenn ihre Phase beginnt.

## 2. Architekturentscheidungen

| ID | Entscheidung | Grund | Wann überdenken |
|---|---|---|---|
| A1 | WebGL 2, kein WebGPU | Zuverlässig in allen Zielbrowsern | Wenn die Budgets trotz Optimierung nicht reichen |
| A2 | Spiellogik kennt Babylon.js nicht | Testbar ohne Browser, Regeln bleiben übersichtlich | – |
| A3 | Simulation im festen Takt von 60 Hz | Gleiches Verhalten bei 60 und 120 Hz | – |
| A4 | Spielerbewegung mit `PhysicsCharacterController` | In Babylon.js enthalten. In Phase 1 am Testparcours bestätigt, mit den Ergänzungen aus Abschnitt 4 | Wenn gebaute Welten neue Hängenbleiber zeigen |
| A5 | Nahkampftreffer über eigene Formabfragen im Trefferfenster | Zuverlässiger als Physik-Zusammenstöße | – |
| A6 | Einfache Klassen und typisierte Ereignisse, kein ECS | Wenige Dutzend Figuren, geringere Komplexität | Bei gemessenem Bedarf |
| A7 | Inhalte als JSON in `src/data/` | Texte getrennt vom Code, Änderungen sofort sichtbar. Weicht vom Vorschlag `public/data/` ab. | Wenn Daten zu groß für den Build werden |
| A8 | Welt in Blender, Marker mit IDs | Höhlen und Überhänge gehen mit Höhenkarten nicht | Wenn der Arbeitsablauf in Phase 3 zu umständlich ist |
| A9 | Spielstände in IndexedDB, Export als Datei | Browser können lokale Daten löschen | In der Desktop-App: Dateien |
| A10 | Rechtshändiges Koordinatensystem | Entspricht glTF, vermeidet gespiegelte Wurzelknoten | In Phase 1 ohne Probleme. Beim ersten glTF-Import prüfen |

**Tauri-Test (Paket 1.9, 23.12.2026, macOS 27.3, Tauri 2.12.7, wry 0.57.4):** Die Szene läuft in der App mit WebGL 2, Havok und 60 FPS. Die Maussperre **funktioniert nicht**: `requestPointerLock` ist vorhanden, jeder Klick endet aber in `pointerlockerror`. 

**Entscheidung: Tauri bleibt, mit Umweg.** Die App hält die Maus selbst fest (`set_cursor_grab` und `set_cursor_visible` auf dem Fenster). Im Test drehte sich die Kamera des unveränderten Spiels, Esc gab die Maus frei und erneutes Festhalten ging. Für Phase 10:
- Die Maussperre kommt hinter eine kleine Schnittstelle in `input/` mit zwei Umsetzungen, Browser und Tauri.
- Esc und der Verlust des Fensterfokus müssen die App selbst freigeben, das übernimmt kein Browser.
- Doppelte Anforderungen beim selben Klick abfangen.
- Noch zu prüfen: Vollbild, zweiter Bildschirm und der Release-Build.

## 3. Projektstruktur

Ordner entstehen erst, wenn sie gebraucht werden.

```text
elmo-gothic/
├── assets-src/          Blender-Dateien und Originale, nicht ausgeliefert
├── public/assets/       models/ textures/ animations/ audio/
├── src/
│   ├── main.ts          Start, verbindet die Teile
│   ├── core/            Takt, Ereignisse, Spieluhr, Zufall      (ohne Babylon)
│   ├── game/            Regeln und Zustand                      (ohne Babylon)
│   │   ├── combat/  character/  inventory/
│   │   ├── dialogue/  quest/  npc/  factions/
│   │   └── savegame/
│   ├── engine/          Babylon: Szene, Laden, Physik, Audio, Navigation
│   ├── view/            Babylon: Spieler, Kamera, Figuren, Welt, Licht
│   ├── input/           Tastatur, Maus, Gamepad → Aktionen
│   ├── ui/              HTML-Oberfläche
│   ├── debug/           Anzeige, Regler, Testbefehle
│   └── data/            JSON-Inhalte und Zod-Schemas
├── tests/
└── docs/
```

**Abhängigkeitsregel:** `core` und `game` importieren weder `@babylonjs/*` noch `view`, `engine` oder `ui`. Eine ESLint-Regel prüft das ab Paket 1.1. Braucht die Logik etwas aus der Welt, etwa „Ist die Sicht frei?“, bekommt sie es über eine kleine Schnittstelle.

## 4. Spieltakt

Das Spiel steuert die Schritte selbst (`core/FixedStepLoop.ts`). Die Szene rechnet keine Physik von sich aus (`scene.physicsEnabled = false`), jeder Schritt ruft die Physik-Engine direkt auf. So ist der Restanteil für die Interpolation bekannt und dieselbe Simulation läuft auch in Tests ohne Browser.

```text
je festem Schritt (1/60 s):
    Eingabe übernehmen
    Spieler → (später NPCs, Kampf, Interaktion, Quests)
    Physik-Schritt

je Bild:
    Position und Blickrichtung zwischen den letzten zwei Zuständen interpolieren
    Kamera, Schattenbereich, Oberfläche
```

Regeln:
- Keine Spielregeln im Bildtakt.
- Bei verstecktem Tab oder verlorener Maussperre pausiert die Simulation. Lange Pausen werden nicht nachgerechnet.

### Character Controller: zwei Ergänzungen

`engine/CharacterMotor.ts` gleicht zwei Schwächen des `PhysicsCharacterController` aus (Babylon 9.40.0):

1. **Stufen.** Das eingebaute Stufensteigen greift bei runder Kapsel und 20-cm-Stufen nicht, weil die Kante als zu steiler Hang zählt. Ein Strahl knapp vor den Füßen erkennt flache Stufen bis `maxStepHeight` und hebt die Figur sanft an. Für das Gefälle zählt die Fläche unter den Füßen, nicht der schräge Kontakt an der Kante, sonst wird die Figur hochgeschleudert. Die angezeigte Höhe wird am Boden zusätzlich geglättet (`stepSmoothing`).
2. **Schweben.** Nach Sprüngen bleibt die Figur sonst 10 cm über dem Boden stehen. Auf ebenem Boden wird die Lücke geschlossen.

Beides ist durch `tests/character.test.ts` abgesichert.

## 5. Konventionen

- **Maße:** 1 Einheit = 1 Meter, +Y zeigt nach oben. Figur etwa 1,8 m.
- **IDs:** Alles Speicherbare hat eine feste, sprechende ID, zum Beispiel `npc_koehler_01`. IDs werden nie umbenannt oder wiederverwendet.
- **Sprache:** Code und IDs ohne Umlaute, Bezeichner im Code englisch. Texte auf Deutsch in Datendateien.
- **Werte:** Schaden, Tempo, Reichweiten und Zeiten stehen in `src/data/`.
- **Dateien:** eine Aufgabe pro Datei, Richtwert höchstens 400 Zeilen.
- **Asset-Adressen:** immer über `assetUrl` (`engine/assetUrl.ts`). Sie hängt eine Version aus dem Inhalt von `public/assets` an, sonst hält ein Browser nach einem Deploy alte Dateien.
- **Assets:** `kategorie_name_variante.glb`. Kein Import ohne Eintrag in `docs/ASSET_LICENSES.md` mit Quelle, Lizenz, Autor und Datum.

### Steuerung (Startbelegung)

Der Code kennt nur Aktionen, Tasten werden über `event.code` zugeordnet. So stimmen die Positionen auch auf anderen Tastaturen. Die Übersicht im Spiel steht in `data/controls.json` und zeigt nur, was schon gebaut ist. Menü und Tastenhilfe liegen in `ui/`.

| Aktion | Tastatur und Maus | Hinweis |
|---|---|---|
| Vor, zurück | W, S oder Pfeil hoch, runter | |
| Kamera | Maus, Pfeil links, rechts (A, D ohne Waffe) | Mit gezogener Waffe gehen A und D seitwärts, am Stick ist das immer so |
| Sprinten | Umschalt links | |
| Gehen | Alt | Ohne Taste läuft die Figur |
| Springen | Leertaste | Ohne gezogene Waffe |
| Ausweichen | Leertaste und Richtung | Mit gezogener Waffe, ohne Richtung nach hinten. Kostet Ausdauer |
| Waffe ziehen, wegstecken | 1 | Schlagen und Blocken ziehen sie von selbst |
| Leichter, schwerer Angriff | F oder linke Maustaste, kurz, lang | Direkt nach einem abgewehrten Treffer: Konter |
| Ausfallstoß | C | Springt vor, Gegner taumelt |
| Wirbelschlag | R | Trifft rundum, Gegner taumelt |
| Blocken | Q oder rechte Maustaste | Verbraucht Ausdauer je Schadenspunkt. Im letzten Moment: Parade |
| Interagieren | E | |
| Inventar, Tagebuch | I, J | |
| Menü | Esc | Esc löst zuerst die Maussperre. Das Menü reagiert deshalb auf `pointerlockchange`. |
| Tastenhilfe | H | Im Spiel als Liste oben rechts, im Menü als Ansicht „Steuerung“ |

## 6. Datenformate (Entwurf)

Jede Datei wird beim Laden mit Zod geprüft. Ein Test prüft zusätzlich alle Verweise zwischen Dateien.

```jsonc
// src/data/quests/missing_burner.json
{
  "id": "quest_missing_burner",
  "title": "Zwei Nächte fort",
  "steps": [
    { "id": "search", "journal": "Ich soll am Weg zur Höhle suchen.",
      "completeWhen": { "type": "hasItem", "item": "item_burner_axe" } },
    { "id": "report", "journal": "Die Axt gehört ihm. Ich sollte zurückgehen.",
      "completeWhen": { "type": "flag", "flag": "burner_axe_reported" } }
  ],
  "rewards": { "xp": 50, "items": [{ "id": "item_bread", "count": 2 }] }
}
```

```jsonc
// src/data/dialogues/foreman.json
{
  "id": "dialogue_foreman",
  "nodes": {
    "start": {
      "text": "Du schon wieder. Was gefunden?",
      "options": [
        { "text": "Seine Axt lag vor der Höhle.",
          "conditions": [{ "type": "hasItem", "item": "item_burner_axe" }],
          "effects": [{ "type": "setFlag", "flag": "burner_axe_reported" }],
          "next": "thanks" },
        { "text": "Noch nicht.", "next": null }
      ]
    },
    "thanks": { "text": "Dann lebt er vielleicht noch. Setz dich ans Feuer.", "options": [] }
  }
}
```

```jsonc
// Spielstand
{
  "schemaVersion": 1,
  "worldTimeMinutes": 1130,
  "player": { "position": [12.4, 3.1, -40.2], "yaw": 1.57, "hp": 34, "stats": {}, "inventory": [] },
  "npcs": { "npc_foreman": { "alive": true, "attitude": 5 } },
  "quests": { "quest_missing_burner": { "state": "active", "step": "search" } },
  "flags": ["met_foreman"],
  "removedWorldObjects": ["pickup_axe_01"]
}
```

Bedingungen und Wirkungen sind für Dialoge und Quests **dieselben** Bausteine. Gespeichert wird nur der Zustand, nie eine Babylon-Instanz oder ein Text. Der Aufenthaltsort der NPCs ergibt sich beim Laden aus Uhrzeit und Tagesplan.

## 7. Arbeitspakete Phase 1 (erste Session: 1.1 bis 1.8)

| # | Paket | Fertig, wenn … |
|---|---|---|
| 1.1 | Git, Vite, TypeScript, ESLint, Vitest, `.gitignore`, `CLAUDE.md` und `AGENTS.md` mit den Regeln aus Abschnitt 11 | Start, Build, Lint und ein Test laufen; die Abhängigkeitsregel schlägt bei einem Verstoß an |
| 1.2 | Babylon-Szene, Licht, Schatten, Debug-Anzeige | FPS, Draw Calls und Dreiecke sind sichtbar, Größenänderung funktioniert |
| 1.3 | Havok und fester Takt | Ein Testkörper verhält sich bei 60 und 120 Hz gleich, Interpolation ruckelt nicht |
| 1.4 | Testparcours und Spielerkapsel: Hänge, Stufen, Wand, Engstelle | Gehen, Sprinten, Springen ohne Durchfallen oder Hängenbleiben; A4 und A10 sind bestätigt oder ersetzt |
| 1.5 | Aktionen, Maussperre, Pause | Klick startet, Esc und Tabwechsel pausieren, keine Taste bleibt hängen |
| 1.6 | Verfolgerkamera mit Kollision | Keine Sicht durch Wände, ruhige Bewegung bei Sprüngen und an Kanten |
| 1.7 | Testgegner als stehender Platzhalter | Sichtbar und fest, hat eine ID |
| 1.8 | Prüfung und README | In Chrome und Safari gespielt, Messwerte notiert, README stimmt |
| 1.9 | Tauri-Test in einem Wegwerf-Projekt | Maussperre, WebGL 2 und Havok geprüft, Ergebnis steht hier in Abschnitt 2 |

## 8. Bauschritte der weiteren Phasen

Die Pakete werden zu Beginn jeder Phase verfeinert.

**Phase 2: Figur**
1. Figur und Skelett laden. Startkandidat ist die CC0-Figur von Quaternius samt Animationspaket, beides liegt geprüft in `elmo-zelda`.
2. Zustandsautomat für Animationen mit Überblendung. Der Spielzustand bestimmt die Animation, nie umgekehrt.
3. Abspieltempo an die Laufgeschwindigkeit koppeln.
4. Kurze Eingabetoleranz an Kanten und vor der Landung, Regler für alle Werte.
5. Gamepad über dieselben Aktionen.

Stand Phase 2 (23.12.2026):
- `game/animation.ts` wählt den Clip und die Überblendgewichte, `view/CharacterView.ts` spielt sie nur ab.
- `tools/prune_animations.py` übernimmt nur Knochendrehungen und die Beckenbewegung, damit die Figur ihre Proportionen behält.
- Die Laufclips machen sehr lange Schritte (Joggen 5,8 m, Sprint 6,3 m je Zyklus aus zwei Schritten). `blendGait` mischt deshalb den Gehclip dazu, bis Schrittlänge = Tempo × Zyklusdauer gilt. Kleinere `runCycle`-Werte ergeben kürzere, schnellere Schritte.
- Gehen, Laufen und Sprinten laufen im Gleichtakt (`syncAllAnimationsWith`). `AnimationGroup.getLength()` enthält das aktuelle Abspieltempo und muss damit zurückgerechnet werden.
- Einen eigenen Absprung-Clip gibt es nicht: `Jump_Start` beginnt mit einem Ausholen, der Sprung aber sofort.
- Die Figur ist seit dem 24.12.2026 `player.glb`: Kopf der Basisfigur plus braune Bauernkleidung (Modular Character Outfits), erzeugt von `tools/blender/make_character.py` aus `assets-src/`. Zur Basisfigur passt nur die Fassung im Ordner `Legacy` des Kleidungspakets, die neue hat eine andere Ruhehaltung. `tools/prune_animations.py` bekommt als Zielfigur `assets-src/character/Superhero_Male_FullBody.gltf`.
- Frisur und Bart (Scheitel, nach dem Urteil des Entwicklers) stecken fest in `player.glb`. Das Mesh `hair` zählt nicht zur Körpergröße.

**Phase 3: Look**

Begonnen am 23.12.2026 auf Wunsch des Entwicklers, obwohl Gate A noch offen ist. Fallen die Tests durch, werden Tempo, Sprung oder Kamera nachgebessert, bevor Wege und Abstände im Tal festgelegt werden. Stand: vier Lichtstimmungen mit Nebel (`data/moods.json`). Die Stilprobe läuft mit `?stilprobe` (`debug/stilprobe.ts`) und ist nach E2 zu löschen. Kandidaten in [STILPROBE.md](STILPROBE.md).

1. Stilprobe, Entscheidung E2, `ASSET_LICENSES.md`.
2. Weg von Blender ins Spiel: Export per Skript, Marker als leere Objekte mit ID, einfache Kollisionsformen getrennt vom sichtbaren Modell.
   - Stand 23.12.2026: Erster Durchstich mit einer kleinen Testszene (Boden, Haus, Fels). `tools/blender/make_test_block.py` erzeugt `assets-src/world/test_block.blend` (Sammlungen Sicht, Kollision, Marker). `tools/blender/export_world.py` schreibt `public/assets/world/test_block.glb` und `src/data/world/test_block.json`. Koordinaten: Blender (x, y, z) wird zu Spiel (x, z, −y), Quaderlänge (dx, dz, dy).
   - Im Spiel mit `?welt=test` (nur Entwicklung). Geprüft: Startmarker liegt bei (0, 0, 10), die Figur läuft an der Hauswand bei z = 0,4 an. Das deckt sich mit Sicht und Kollision.
   - Die Testszene enthält nur eigene Formen, daher kein Eintrag in `ASSET_LICENSES.md`.
   - Ausschnitt v1 (`?welt=ausschnitt`), überarbeitet nach der ersten Sichtung des Entwicklers („leer und flach“): 240 × 240 m Tal. Der Boden ist ein Höhenfeld mit Eckfarben (Wiese, Waldboden, Weg, Ufer) und gekachelter Waldbodentextur, flach am Haus und am Weg, mit Hängen an den Talrändern. Bach als Furt im Bachbett. Haus mit Ziegeldach, Giebeln, Tür, Fenster, Wagen, Kisten und Zaun aus dem MegaKit. Kiefern, Büsche, Gras und Kiesel aus dem Stylized Nature MegaKit (Familie A nach E2), Felsen von Poly Haven. Die kahlen Poly-Haven-Setzlinge sind entfallen.
     - Erzeugt von `tools/blender/make_ausschnitt.py` und den Modulen `ausschnitt_*.py`. Die `.blend`-Datei ist nicht im Repository.
     - Kollision: Das Gelände nutzt sein eigenes Mesh (`terrain` in der Welt-JSON, Objekteigenschaft `gelaende`), alles andere Quader. Ferne Bäume jenseits von 70 m haben keine Kollision.
     - Namensanfänge steuern das Spiel: `gras_` und `stein_` werden Thin Instances (`engine/vegetation.ts`), `baum_mittel` und `baum_fern` werfen keine Schatten (`engine/world.ts`).
     - Behobene Fehler der ersten Fassung: Wandteile und Bäume waren nie gedreht (importierte Objekte verwenden Quaternionen), die Bodentextur war nicht gekachelt (Maß ohne Knotenskalierung). Helle Bänder an den Hängen: Meshes mit Eckfarben wurden wegen des Alphakanals als durchsichtig gezeichnet, `loadWorld` schaltet das ab (Test in `tests/terrain.test.ts`).
     - Entwicklung: `?ort=x,y,z` und `?blick=Grad` setzen Startpunkt und Blickrichtung.
3. Bodenmaterial, Nebel, Himmel, Tageslicht aus der Spieluhr.
   - Stand 23.12.2026: Himmel als Kuppel mit Farbverlauf (`view/skyDome.ts`). Oben die Himmelsfarbe der Stimmung (`skyColor` in `data/moods.json`), am Horizont die Nebelfarbe, damit keine Kante entsteht. Die Kuppel nutzt einen eigenen Shader ohne Licht, weil das Standardmaterial die Eckfarben ohne Licht nicht übernimmt.
   - Bodenmaterial (23.12.2026): Die Testwelt bekommt die Waldbodentextur aus Poly Haven (512 px, Farbe, auf 4 m gekachelt, `engine/world.ts` → `applyGroundTexture`). Das folgt der vorläufigen Mischung E2 und ist bis Gate B revidierbar. Lizenz geprüft (CC0), Eintrag in `ASSET_LICENSES.md`. Normalkarte (OpenGL) dazu, im Spiel geprüft. Rauheitskarte fehlt, der Boden hat keinen Glanz.
   - Umgebungsgeräusche (23.12.2026): Wind aus gefiltertem Rauschen, mit langsamen Böen. Die Stärke hängt an der Stimmung (`data/ambience.json`). Das Audio startet beim ersten Klick, Pause hält es an. Ohne Audiodateien, daher ohne Lizenzeintrag. Vögel und andere Geräusche mit Samples fehlen noch und brauchen eine geprüfte Quelle. Nicht gehört: nur im Browser geprüft, ob die Anwendung ohne Fehler läuft.
4. Vegetation als Instanzen in Zellen, mit Detailstufen.
   - Stand 23.12.2026 (Messung im Entwicklungsmodus, `?welt=ausschnitt`): Der glTF-Loader legt die 24 Tannen bereits als Instanzen an (`createInstances`, je Quellmesh ein Zeichenaufruf). Thin Instances brachten keine Verringerung der Draw Calls (50 vorher und nachher), deshalb wurden sie nicht übernommen. 97 % der Dreiecke stammen von den Tannen (ca. 208.000 von 213.000 Dreiecken der Quelldaten). Die Dreiecksgesamtzahl im Debug-Fenster liegt bei 431.000 und damit unter dem Ziel von 1,5 Mio. Zellen und Detailstufen (LOD) werden erst gebaut, wenn eine Messung in Chrome oder Safari zeigt, dass die Bildrate fehlt. Die Vorschau zeigt Bildraten, die nicht verlässlich sind (siehe [PERF.md](PERF.md)).
   - Schritt 4 (23.12.2026): Spieluhr als reine Logik in `core/GameClock.ts` (1 Spielminute je Sekunde, Start in `data/clock.json`). Der Zeitplan ordnet jeder Uhrzeit eine Stimmung zu, vor 5:00 gilt die letzte. Im Spiel läuft die Uhr nur bei Simulation. Entwicklung: `?zeit=21:30` setzt die Startzeit, `?mood=abend` fixiert die Stimmung. Tasten N schaltet weiter manuell um, bis die nächste Stimmung im Plan beginnt.
5. Texturen und Modelle komprimieren, Budgets messen.
   - Stand 23.12.2026: Das Dreiecksbudget war an Hängen überschritten (bis 1,78 Mio.). Die Schattenkarte bekommt jetzt nur Werfer, die hineinfallen können (`view/shadowCasters.ts`), danach höchstens 1,42 Mio. (Messung in [PERF.md](PERF.md)). Zellen und Detailstufen sind dafür nicht nötig.
   - Stand 23.12.2026: Budgets gemessen, siehe [PERF.md](PERF.md). Kompression mit KTX2 ist zurückgestellt, weil der Download ohne Welt bei 7,8 MB liegt und die Welt grob 21 MB im Produktions-Build ergäbe, beides im Budget. Entscheidung, falls die Welt ausgeliefert wird.

**Phase 4: Kampf**

Gate B ist seit dem 23.12.2026 bestanden. Die Kampfanimationen sind seit dem 24.12.2026 ohne Mixamo gelöst (unten).

| # | Paket | Fertig, wenn … |
|---|---|---|
| 4.1 | Angriffsablauf aus Ausholen, Treffen und Erholen als Logik, Zeiten aus `data/combat.json`, gemerkter Eingabewunsch, je Schlag ein Treffer pro Ziel | Tests laufen, gleiche Dauer bei 60 und 120 Hz |
| 4.2 | Angriff im Spiel: Waffe ziehen (1), linke Maustaste kurz und lang, Formabfrage im Trefferfenster, Testziel mit Lebenspunkten | Ein Schlag trifft das Ziel einmal und nie durch Wände; der Ablauf ist auch ohne fertige Animation erkennbar |
| 4.3 | Ausdauer, Block mit Winkel, Ausweichen, Trefferreaktion | Regeln mit Tests, im Spiel spürbar |
| 4.4 | Tier als Zustandsautomat: wahrnehmen, drohen, annähern, angreifen, erholen, zurückkehren. Direkte Annäherung mit Hindernisprüfung genügt | Angriffe sind vorher erkennbar |
| 4.5 | Tod und Neustart ohne Sackgassen | Abnahme der Phase in [PLAN.md](PLAN.md) |

Stand 23.12.2026: 4.1 ist gebaut (`game/combat/attack.ts`), noch nicht an die Eingabe angeschlossen. Die Werte in `combat.json` sind ungetestete Startwerte.

4.3 ist gebaut (24.12.2026): Ausdauer (`game/combat/stamina.ts`) kostet Schläge, Blocken und Ausweichen und erholt sich nach einer Pause, nicht während man blockt. Block (`fighter.ts`, `receiveHit`) wirkt nur von vorn, im Winkel `blockHalfAngle`, und nur mit Ausdauer; ist sie leer, bricht er und die Figur wird zurückgestoßen. Ausweichen (`control.ts`) ist ein kurzer, fester Schritt mit Schutz am Anfang (`dodge.safe`). Trefferreaktion ist ein kurzer Rückstoß (`stagger`), bei null Lebenspunkten ist der Versuch verloren (4.5). Die Bewegung in Kampfhaltung (`movement.ts`, `stance`) geht seitwärts und rückwärts, ohne sich zu drehen. Dafür gibt es keine eigenen Clips: Die Beine laufen rückwärts, der Körper dreht höchstens 60° in die Gehrichtung (`strideOf` in `animation.ts`). Tests in `tests/defense.test.ts`. Im Browser geprüft: Seitwärtsgehen mit 2,8 m/s ohne Drehung, Block hält die Ausdauer, Ausweichen kostet 24 Ausdauer.

4.4 ist gebaut (24.12.2026): Der Taubwolf (`src/game/beast.ts`) ist ein Zustandsautomat aus ruhen, drohen, jagen, ausholen, zuschlagen, erholen, zurückkehren, verlieren und heimgehen, dazu liegen und aufstehen. Er sieht nur nach vorn (`sightCone`), bemerkt den Spieler aber auch ganz nah (`senseRange`). Rennen erweitert die Sicht (`movingSight`). Das Ausholen ist die Vorwarnung: Der Wolf duckt sich und glüht rot, über ihm steht ein „!“. Der Schlag trifft nur, wenn der Spieler im Kegel vor ihm steht und die Sicht frei ist. Ein Ausweichen aus der Reichweite genügt. Werte in `src/data/beast.json`, Startplatz am Weg bei (-2, 14). Im Browser geprüft: Ablauf rest → warn → chase → windup → strike → recover; Treffer ohne Verteidigung 100 → 88; Block auf den Schlag 100, Ausdauer −17; Ausweichen ohne Treffer, Ausdauer −24; Tier mit 5 Lebenspunkten fällt und steht nach der Liegezeit mit 60 wieder auf. Tests in `tests/beast.test.ts`. Modell und Abstand der Körper sind seit dem 24.12.2026 gelöst (unten, „Lesbarkeit und Wucht“). Das Testziel `enemy_dummy_01` fehlt in der Welt Ausschnitt, dort gibt es seit der Welt nur den Wolf.

4.2 ist gebaut. Das Schwert (`view/WeaponView.ts`, einfache Quader) hängt an `hand_r` und bewegt sich nur mit der Hand. `combat.ts` verbindet Regeln, Eingabe, Sichtprüfung (`engine/sight.ts`) und Darstellung. Reichweite und Winkel stehen in `combat.json`. Ein kurzer Klick löst beim Loslassen aus, der schwere Schlag nach 0,25 s Halten. Während eines Schlags steht die Figur und dreht sich beim Ausholen in Blickrichtung der Kamera. Das Testziel gibt es nur im grauen Parcours, am Gamepad gibt es noch keinen Angriff. Maus-Eingaben laufen über Pointer-Ereignisse, weil Babylon die Maus-Folgeereignisse unterdrückt.

4.5 ist gebaut (24.12.2026): Bei null Lebenspunkten fällt die Figur und bleibt liegen (`FighterState.fallen`), das Bild wird dunkel (`ui/defeatScreen.ts`). Nach `retryDelay` startet ein Klick oder die Leertaste einen neuen Versuch, frühere Tastendrücke zählen nicht. Die Maus bleibt dabei gesperrt. Der Neustart (`restart` in `main.ts`) setzt Figur, Kamera, Tier und Testziele auf den Anfang; die Spieluhr läuft weiter. Gegen Sackgassen: Das Tier lässt von einer besiegten Figur ab, der Startpunkt liegt außerhalb seiner Sicht (Test), und im Pausenmenü gibt es jederzeit „Von vorn beginnen“, auch für festsitzende Figuren. Die Lebenspunkte stehen in einer eigenen Leiste. Tests in `tests/defense.test.ts`. Im Browser geprüft: Niederlage mit und ohne Waffe, im Sprung und bei gedrückter Taste, Pause währenddessen, Neustart per Klick, Leertaste und Menü. Offen: Prüfung mit echter Maussperre und am Gamepad. Mit dem Speichern in Phase 5 tritt der letzte Spielstand an die Stelle des Startpunkts.

Abnahme Phase 4 (24.12.2026): Mit den alten Werten gewann reines Dauerklicken in jeder geprüften Lage. Geändert: Wolf 110 statt 60 Lebenspunkte, Biss 20 statt 12, Erholung 1,5 statt 0,9 s (`beast.json`); Ausdauerpause 0,4 statt 0,7 s, Block kostet 0,8 statt 1,4 je Schadenspunkt (`combat.json`). Die längere Erholung gibt Raum für zwei leichte Schläge, die billigere Abwehr hält überlegtes Spiel durch. `tests/duel.ts` spielt den Zweikampf auf freiem Boden aus den echten Regeln nach, `tests/duel.test.ts` verlangt: Dauerklicken und gehaltene Taste verlieren, Blocken oder Ausweichen mit Schlägen in den Lücken gewinnt, jeweils in mindestens 90 % der Lagen. Wer Werte ändert, sieht dort, ob das noch gilt. Die Spielweisen sind Programme, die den Rhythmus des Wolfs kennen; ob sich der Kampf für Menschen fair anfühlt, ist noch nicht beurteilt. Ein Sieg dauert für sie 35 bis 50 s. Im Spiel geprüft: Klick-Programm verliert, abwehrendes Programm gewinnt nach 40 s ohne Schaden, durch die Hauswand trifft weder Figur noch Wolf.

Kampfanimationen (24.12.2026):
- `Sword_Attack` (leichter Schlag), `Hit_Chest`, `Hit_Head` und `Death01` stammen unverändert aus der Quaternius-Bibliothek. Schwerer Schlag, Block, Ausweichen, Bereitschaft und Schwerthaltung im Gehen leitet `tools/combat_clips.py` daraus ab: Beine und Becken aus der Bibliothek, Brust und Schwertarm aus Schlüsselbildern.
- Neu erzeugen: `python3 tools/prune_animations.py UAL1_Standard.glb assets-src/character/Superhero_Male_FullBody.gltf public/assets/models/character/animations.glb`. Die Quelle liegt in `elmo-zelda`.
- `game/combat/pose.ts` bestimmt aus dem Kampfzustand Clip, Zeitpunkt und Anteil je Körperteil. Die Clips laufen nicht selbst, deshalb liegt der sichtbare Hieb genau im Trefferfenster. Die Zeitpunkte stehen in `animation.json` unter `combat`.
- Schlag, Ausweichen und Treffer bewegen den ganzen Körper. Im Gehen führt nur der Schwertarm, beim Block der Oberkörper eine eigene Haltung. Beim Seitwärtsgehen dreht sich die Wirbelsäule gegen die Beine, damit die Brust zum Gegner zeigt.
- Tests in `tests/combatPose.test.ts`. Offen: eigener Clip zum Ziehen der Waffe, Schwert am Gürtel, wenn es weggesteckt ist.

Lesbarkeit und Wucht (24.12.2026, nach dem Urteil des Entwicklers „rudimentär, Gegner nicht zu erkennen“). Vorbild ist das Duell aus `elmo-odyssey`; dort läuft Three.js, übernommen sind daher die Verfahren, nicht der Code. Werte in `data/feedback.json`.
- **Anzeige** (`ui/combatHud.ts`): Leben und Ausdauer als Leisten unten links, über dem Wolf Name, Lebensleiste und beim Ausholen ein „!“. Kostet ein Treffer Leben, blitzt der Bildrand rot. Die Textzeile zeigt nur noch Meldungen wie „Geblockt“.
- **Wolf** (`view/BeastView.ts`, Häute aus `view/loft.ts`, keine Fremd-Assets): eigener Körper mit Gelenken statt zweier Quader. `game/beastPose.ts` bestimmt die Haltung aus dem Zustand: drohen, ducken, springen, beißen, hecheln, laufen, umfallen, nach Treffern zurückfedern. Der Biss liegt genau auf dem Schaden (Test in `tests/beastPose.test.ts`).
- **Treffer**: kurzer Stillstand der Simulation (`stop`), Kamera-Ruck (`view/CameraShake.ts`, aus bei reduzierter Bewegung), Splitter mit Ring (`view/hitSparks.ts`), Klingenschweif im Trefferfenster (`view/swingTrail.ts`).
- **Rückhand**: Leichte Schläge ohne Pause wechseln mit dem Clip `Sword_Backhand` ab (`AttackState.backhand`). Zeiten und Schaden sind gleich.
- **Kamera**: Im Kampf rückt sie um `combatShoulder` nach rechts, sonst verdeckt die Figur den Wolf.
- **Abstand**: Der Wolf weicht zurück, wenn die Figur näher als `bodyGap` kommt (`keepGap`).
- Geprüft im Browser mit einer Bild für Bild angetriebenen Spielschleife, weil das Vorschaufenster gedrosselt war: Sieg mit Blocken, Niederlage mit Dauerklicken, Neustart. Offen: Bildrate, Spielgefühl in Echtzeit und mit echter Maussperre. Nicht übernommen: Kampfstellung mit Zielsperre (E4), Konter, Haltungsleiste, Geräusche.

Treffer und Geräusche (24.12.2026, nach dem Urteil des Entwicklers „Gegner nimmt keinen Schaden, keine Kampfgeräusche“):
- **Ursache:** Der Wolf hält beim Beißen bis 1,9 m Abstand, das Schwert reichte 1,8 m. Wer stehen blieb, traf nie. Die nachgestellten Spielweisen liefen immer auf 1,6 m heran und haben es verdeckt.
- **Trefferfläche:** `hurtRadius` 0,9 m in `beast.json`, passend zum langen Körper. Test „wer stehen bleibt … trifft das Tier auch“ in `tests/duel.test.ts`.
- **Weiches Zielen** (`game/combat/aim.ts`, erste Fassung zu E4): Beim Ausholen dreht sich die Figur zum nahen Wolf, wenn er höchstens `aimCone` Grad neben der Kamerarichtung steht (0 = aus). Ohne Schalter im Menü.
- **Schwerer Schlag** 21 statt 25 Schaden: Mit erreichbarem Ziel gewann gehaltene Taste in 44 % der Lagen.
- **Geräusche** (`engine/combatSounds.ts`, `data/sounds.json`): Schlag, Ausweichen, Treffer, Block, Verletzung, Sturz, Knurren, Fauchen, Zuschnappen, Jaulen. Aus Rauschen und Tönen wie in `elmo-odyssey`, keine Dateien, daher kein Lizenzeintrag. „Ton: aus“ schaltet sie mit ab. Nicht angehört.

Kampf überarbeitet (24.12.2026, nach dem Urteil des Entwicklers „bei 5 Versuchen kein Mal gewonnen, Blocken klappt nicht gut“). Wo Angaben weiter oben abweichen, gilt dieser Abschnitt.
- **Nachgestellt:** Die Spielweise `novice` in `tests/duel.ts` kennt den Rhythmus nicht, reagiert spät und achtet nicht auf Ausdauer. Sie verlor mit den alten Werten alle 60 Kämpfe, auch wenn sie auf jedes Warnzeichen blockte. Die früheren Spielweisen waren zu gut und haben das verdeckt. Jetzt verlangt ein Test mindestens 70 % Siege, auch bei schiefer Kamera.
- **Ursachen:** Ein Schlag (0,75 s) ließ keinen Block zu, der Biss kam nach 0,6 s. Bewegung und Zielhilfe drehten die Figur beim Ausholen gegeneinander. Der Block schützte nur in Kamerarichtung. Eine zweite Maustaste meldet der Browser als `pointermove`, Block bei gedrückter linker Taste ging verloren oder blieb hängen (`input/mouse.ts`).
- **Blocken:** Bricht Ausholen und Erholen ab, nicht den Hieb. Die Figur dreht sich zum nahen Gegner (`faceTarget` in `control.ts`, `face` in `movement.ts`). Ausdauer erholt sich dabei langsam (`blockRegen`), Kosten 0,45 je Schadenspunkt. Reicht sie nicht, wird ein Teil abgefangen.
- **Parade und Konter:** Ein Block, der höchstens `parryTime` alt ist, kostet nichts und lässt den Wolf taumeln (Zustand `stunned`). `parryRest` verhindert Dauerparaden durch Hämmern. Nach jeder Abwehr ist der nächste Schlag für `counterTime` ein Konter.
- **Spezialattacken:** Ausfallstoß (`thrust`) und Wirbelschlag (`spin`) mit eigenen Clips, teuer in der Ausdauer. Beide lassen den Wolf taumeln, danach steht er `stunGuard` lang fest. Reichweite, Winkel und Vorwärtsschritt stehen je Schlag in `combat.json`.
- **Wolf:** holt 0,7 statt 0,6 s aus. Lebenspunkte und Biss sind unverändert. Dauerklicken, gehaltene Taste und das Wiederholen einer Spezialattacke verlieren weiter in mindestens 90 % der Lagen.
- **Geprüft im Browser**, Bild für Bild angetrieben und mit simulierten Tasten: vier Kämpfe mit Block gewonnen (12 bis 20 s, 51 bis 100 Leben übrig), Dauerklicken verloren, alle neuen Animationen als Bildfolge. Offen: Spielgefühl in Echtzeit, echte Maussperre, Klang der neuen Geräusche. Am Gamepad gibt es weiterhin keinen Kampf.

Selbstheilung (24.12.2026, Wunsch des Entwicklers, statt eines Tranks): Nach `heal.delay` (5 s) ohne Schaden kommen `heal.regen` (3) Lebenspunkte je Sekunde zurück, auch mit weggesteckter Waffe, nicht nach einer Niederlage (`fighter.ts`, Werte in `combat.json`). Im laufenden Kampf greift sie kaum, weil der Wolf öfter zubeißt. Der Wolf selbst heilt nicht. Mit Tests und im Browser geprüft.

**Phase 5: Durchstich**

| # | Paket | Fertig, wenn … |
|---|---|---|
| 5.1 | Gemeinsame Bedingungen und Wirkungen, darauf Dialog, Quest, Gegenstände, Spielstandformat | Der Ablauf von Quest 1 läuft als Test, Verweise zwischen Dateien sind geprüft |
| 5.2 | Höhleneingang und Feuerstelle in der Welt, Marker, der Wolf zieht zur Höhle | Die Höhle ist zu Fuß erreichbar und vom Lager aus auffindbar |
| 5.3 | Wenzel, Ansprechen, Dialogfenster, Aufheben, Tagebuch, Schürstange | Quest 1 ist ohne Testbefehle spielbar |
| 5.4 | Speichern und Laden in IndexedDB | Laden mitten in der Quest setzt Figur, Quest, Gegenstände und Wolf richtig |
| 5.5 | Stille an der Höhle: Vögel und Wind verstummen | Sichtbares und hörbares Zeichen |

Stand 5.1 (24.12.2026): Logik in `game/story/` und `game/savegame/`, Inhalte in `data/quests/`, `data/dialogues/`, `data/items.json`, `data/places.json`. Tagebuchtexte werden aus dem Queststand abgeleitet und nicht gespeichert. Tests in `tests/story.test.ts`.

Stand 5.2 (24.12.2026): Höhleneingang am Hang im Nordwesten, Feuerstelle vor dem Haus und ein ausgetretener Pfad dazwischen (`tools/blender/ausschnitt_orte.py`, `ausschnitt_hoehle.py`). Die Plätze werden nachträglich freigeräumt, der übrige Wald bleibt wie zuvor. Grauer Staub am Boden ist das sichtbare Zeichen der Stille. Der Wolf steht vor der Höhle und schaut am Hang entlang: Vom Dorf aus sieht er einen kommen, von Nordosten her liegt die Axt in seinem Rücken. Ein Test läuft mit Havok den Weg vom Start zur Höhle.

Stand 5.3 (24.12.2026): `src/story.ts` verbindet Ansprechen (E), Gespräch (Ziffern 1 bis 4, E für „Weiter“), Aufheben, Tagebuch (J) und Inventar (I). Alle Gesprächssätze sind vertont (Wunsch des Entwicklers, Verfahren aus `expedition-22`): `npm run vertonen` erzeugt mit Gemini-TTS die MP3 unter `public/assets/audio/dialog/`, Stimmen in `data/voices.json`. Gespielt wird erst die gewählte Antwort, dann die Erwiderung (`engine/speech.ts`); „Ton: aus“ schaltet auch die Stimmen ab. Wer einen Satz ändert, vertont neu, sonst schlägt `tests/voice.test.ts` an. Nach dem Spielen: Wenzel um 15 % beschleunigt (`tempo` in `voices.json`), im Menü Regler für Stimmen, Kampf, Vögel und Wind (`sound.ts`, gespeichert im Browser); der Wind ist ab Werk aus, weil er störte. Gezielt wird mit der Kamerarichtung (Reichweite und Winkel in `places.json`). Wenzel hat eine eigene Figur mit demselben Skelett (`npc_foreman.glb`: grau, helles Hemd), nach dem Urteil des Entwicklers, dass er dem Spieler glich. Weitere Bewohner kommen als Einträge in `CHARACTERS` in `tools/blender/make_character.py` dazu. Im Gespräch steht die Figur still. Ohne Schürstange gibt es weder Schlag noch Block; sie ersetzt das Schwert, die Kampfwerte sind dieselben. Ein erschlagener Wolf bleibt liegen und steht nicht wieder auf. Am Gamepad gibt es noch kein Ansprechen.

Stand 5.4 (24.12.2026): Ein Speicherstand in IndexedDB (`src/session.ts`, `engine/saveStore.ts`). Selbst gespeichert wird nach jeder Änderung der Geschichte und wenn der Wolf stirbt, von Hand im Pausenmenü; nicht im Kampf, im Gespräch oder in der Luft, dann wird nachgeholt. Gespeichert werden Uhrzeit, Ort, Blickrichtung, Lebenspunkte, ob der Wolf lebt, und der Stand der Geschichte, nicht Ausdauer oder die Verletzung eines lebenden Wolfs. Nach einer Niederlage geht es beim letzten Stand weiter. Ein unlesbarer Stand wird gemeldet. Der Export als Datei (A9) fehlt noch.

Stand 5.5 (24.12.2026): Vogelrufe als kurze Töne (`engine/ambience.ts`, `data/ambience.json`), nachts keine. Zur Höhle hin werden Vögel und Wind leiser und sind ab 14 m stumm (`places.json`, `game/story/silence.ts`), dazu die Meldung „Die Vögel sind verstummt.“ und der graue Staub. Kampfgeräusche bleiben hörbar. Nicht angehört.

Nachtrag 5.2 (24.12.2026, Wunsch des Entwicklers): Die Höhle ist ein Stück begehbar. Der Boden im Gang ist eben und wird nach innen dunkel (`gallery` in `ausschnitt_gelaende.py`), Seiten und Decke sind schwarze Flächen, nach etwa 2 m steht die alte Tür ohne Funktion. Alles Dahinter bleibt Phase 8. Ein Test läuft mit Havok hinein.

**Atmosphäre 5.6, belebte Natur** (Wunsch des Entwicklers nach dem Vergleich mit `elmo-skyrim`, 24.12.2026): Gras und Laub schwanken im Vertex-Shader (`view/windSway.ts`, Ausschlag je Material in `data/nature.json`), Wolken ziehen, tagsüber kreisen Vögel und fliegen Schmetterlinge an den Büschen, der Schornstein raucht. Ohne Spielwirkung; im Menü steht alles still, die Schatten schwanken nicht mit.

Prüfung Phase 5 (24.12.2026), im Entwicklungsmodus mit simulierten Tasten und versetzter Figur: Auftrag annehmen, Axt hinter dem Rücken des Wolfs aufheben, Tagebuch, Abgabe, Belohnung, Inventar, Laden nach Neuladen mit totem Wolf, „Neues Spiel“, Niederlage und Fortsetzen beim letzten Stand. Der Produktions-Build startet ohne Konsolenfehler. Draw Calls 133 bis 152, bis 1,17 Mio. Dreiecke (Hauptansicht). **Offen:** ein Durchlauf von Hand in Echtzeit mit Maussperre, Laufwege und Auffindbarkeit der Höhle für Menschen, Klang, Bildrate, Safari, der Playwright-Starttest (braucht einen Browser-Download) und Gate C.

**Phase 6: Inventar und Charakter**
1. Gegenstände, Stapel, Ausrüstungsplätze als getestete Logik.
2. Eine einzige Stelle berechnet abgeleitete Werte wie Schaden und Schutz.
3. Waffe und Rüstung sichtbar an der Figur.
4. Erfahrung, Lernpunkte, Lehrer als Dialogwirkung.

**Phase 7: Lager**
1. Navigationsnetz aus der Welt, wenn möglich vorab berechnet.
2. Tagesplan als Daten: Uhrzeit, Ort, Tätigkeit.
3. Entfernte NPCs nur vereinfacht berechnen.
4. Rückfall, wenn ein NPC feststeckt. Zeitraffer-Test über einen Tag.

**Phase 8: Abschluss des Ausschnitts:** Menüs, Einstellungen, mehrere Speicherstände, Musik, Balancing, verständliche Fehlermeldungen bei Ladefehlern und beschädigten Ständen.

## 9. Tests

| Ebene | Was |
|---|---|
| Vitest | Kampfregeln, Quests, Dialogbedingungen, Inventar, Speichern, Tagesplan, Datenverweise |
| Playwright | Spiel startet ohne Konsolenfehler, später Laden eines Spielstands |
| Debug-Befehle | Teleport, Uhrzeit setzen, Gegenstand geben, Questschritt setzen |
| Menschen | Steuerung, Fairness, Stimmung, Verständlichkeit an den Gates |

Ein grüner Test ersetzt nie das Ausprobieren im Browser.

## 10. Leistungsregeln

1. Wiederkehrende Objekte als Instanzen, Materialien gemeinsam nutzen.
2. Unbewegtes einfrieren (`freezeWorldMatrix`, `material.freeze`).
3. Ein Licht mit Schatten und begrenzter Reichweite. Fackeln leuchten ohne Schatten.
4. Auflösung begrenzen: Das Retina-Display liefert sonst sehr viele Pixel. Einstellbare Renderauflösung ab Phase 1.
5. Im Takt keine neuen Vektoren anlegen, Babylon-Methoden mit `ToRef` nutzen.
6. Erst messen, dann optimieren.

## 11. Regeln für die Arbeit mit KI

1. Vor größeren Änderungen Architektur und betroffene Dateien lesen.
2. Ein abgegrenztes Arbeitspaket zur Zeit, danach ein Commit.
3. Nur Pakete und Systeme der laufenden Phase. Neue Abhängigkeiten werden begründet.
4. Bestehendes nicht ohne Grund umbauen.
5. Fehler zuerst nachstellen, dann beheben, wenn möglich mit Test.
6. Babylon-Schnittstellen in der installierten Version nachsehen, nicht aus dem Gedächtnis schreiben.
7. Ehrlich berichten, was im Browser geprüft wurde und was nicht.
8. Nie mit zwei KI-Werkzeugen gleichzeitig an denselben Dateien arbeiten.

| Rolle | Aufgabe |
|---|---|
| Entwickler | Anforderungen, Entscheidungen, Spieltests, Urteil über Grafik und Spielgefühl |
| Claude Code, Codex | Umsetzung, Tests, Fehlerbehebung, Dokumentation |
| ChatGPT | Sparringspartner für Konzept, Quests, Dialoge und Balancing |

**Fertig ist ein Paket, wenn** sein Kriterium erfüllt ist, Lint, Tests und Build laufen, die Konsole fehlerfrei bleibt, es im Browser ausprobiert wurde und die Dokumente stimmen.
