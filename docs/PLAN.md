# Plan: Prüfung, Phasen und Gates

*Stand: 23.12.2026. Das Warum steht in [VISION.md](VISION.md), die Geschichte in [STORY.md](STORY.md), die technische Umsetzung in [BAU.md](BAU.md).*

## 1. Ergebnis der Prüfung

Der Ausgangsplan ist eine gute Grundlage. Besonders stark sind die Trennung von Spiellogik und Darstellung, die handgebaute kleine Welt, die Prioritäten P0 bis P2 und der bescheidene erste Meilenstein. Die folgenden Punkte wurden geändert oder ergänzt.

### Wichtige Änderungen

| # | Befund im Ausgangsplan | Änderung |
|---|---|---|
| 1 | Der erste Meilenstein (NPC, Aufgabe, Kampf, Gegenstand, Rückkehr) ist keiner Phase zugeordnet. Seine Teile liegen in den Phasen 4, 5 und 6 und wären erst danach spielbar. | Eigene Phase 5 „Erster Durchstich“ mit der jeweils kleinsten Fassung aller nötigen Systeme. |
| 2 | Die Umgebung (Phase 2) wird vor Figur und Animationen (Phase 3) ausgearbeitet. Ändern sich danach Tempo, Sprung oder Kamera, passen Wege und Abstände nicht mehr. | Zuerst Steuerung und Figur, dann der Look. |
| 3 | Händler, Quests und Belohnungen (Phase 5) brauchen Gegenstände, die erst in Phase 6 entstehen. | Inventar und Charakter kommen vor dem bewohnten Lager. |
| 4 | Speichern kommt erst in Phase 7. Nachträglich müssten alle Systeme umgebaut werden. | Stabile IDs und speicherbarer Zustand ab Phase 1, einfaches Speichern ab Phase 5. |
| 5 | Die Asset-Quellen passen nicht sicher zum Stilziel. Kenney und viele Quaternius-Pakete sind bunt und vereinfacht, gewünscht sind realistische Proportionen und raue Texturen. | Stilprobe vor der Weltgestaltung (Phase 3), mit Gate. |
| 6 | Die Abnahme „läuft stabil“ ist nicht messbar. | Zahlenbudgets und fester Messablauf, siehe Abschnitt 3. |
| 7 | Tauri kommt erst ganz am Ende. Auf macOS nutzt es WKWebView, und dafür gibt es einen WebKit-Fehlerbericht, dass die Maussperre (Pointer Lock) nicht funktioniert. Die Maussteuerung hängt daran. | Kurzer Tauri-Test direkt nach Phase 1, bevor viel darauf aufbaut. |

### Kleinere Punkte

- **Fraktionen** sind in der Vision ein Kernprinzip, in den Prioritäten aber P2. Aufgelöst: Vision ja, erster Spielausschnitt nein.
- **Geschichte und Schauplatz** fehlten. Sie stehen jetzt in [STORY.md](STORY.md).
- **Mixamo** darf laut Adobe-Community-FAQ in Spielen verwendet werden, die Rohdateien dürfen aber nicht weitergegeben werden. Im Browser lassen sich geladene Dateien leicht speichern. CC0-Animationen haben deshalb Vorrang.
- **Ein bis zwei Stunden Spielzeit** passen nicht zu drei einfachen Quests. Sie sind jetzt Langfristziel und kein Abnahmekriterium.
- **Ein Commit pro Phase** ist zu grob. Neu: ein Commit pro Arbeitspaket.
- **Strg als Spieltaste** ist auf dem Mac ungünstig, weil Strg und Klick als Rechtsklick gilt. Rechtsklick allein ist auf dem Trackpad unbequem, Blocken bekommt daher auch eine Taste.
- **`core/` und `engine/`** überschneiden sich im Ordnervorschlag. Die Grenze ist in [BAU.md](BAU.md) festgelegt.

## 2. Grundregeln

1. **Erst grau, dann schön.** Mechaniken entstehen mit einfachen Formen.
2. **Immer spielbar.** Jede Phase endet mit einem lauffähigen Stand.
3. **Gates sind echte Entscheidungen:** weitergehen, nachbessern oder kürzen.
4. **Kleinste Fassung zuerst.** Ausgebaut wird ein System erst, wenn der Durchstich funktioniert.
5. **Keine Welterweiterung vor Gate C.**
6. **Neue Ideen** kommen auf eine Liste und nicht in die laufende Phase.

## 3. Messbare Qualitätsziele

Referenz ist ein MacBook Air M2 mit 8 GB Arbeitsspeicher. Die Werte sind Startwerte und werden an Gate B überprüft.

| Größe | Ziel |
|---|---|
| Bildrate | 60 FPS angestrebt, nie dauerhaft unter 45 |
| Draw Calls | höchstens 300 |
| Sichtbare Dreiecke | höchstens 1,5 Mio., einschließlich Schatten |
| Lichter mit Echtzeitschatten | 1 |
| Erster Download | höchstens 30 MB |
| Browser | Chrome und Safari in aktueller Version |

**Messablauf:** fester Startpunkt und feste Strecke, Produktions-Build, Netzbetrieb. Einmal direkt nach dem Start und einmal **nach 15 Minuten**, denn das MacBook Air hat keinen Lüfter und drosselt bei Wärme. Werte kommen nach `docs/PERF.md`.

## 4. Phasenübersicht

Der Umfang ist relativ gemeint (S bis XL). Stundenangaben fehlen bewusst: Nach Phase 2 gibt es eigene Erfahrungswerte, dann wird geschätzt.

| # | Phase | Ergebnis | Umfang | Gate | Im Ausgangsplan |
|---|---|---|---|---|---|
| 1 | Technischer Grundprototyp | Figur läuft durch graues Testgelände | M | | 1 |
| 2 | Figur und Spielgefühl | Animierte Figur, ausgereifte Kamera | M | **A** | 3 |
| 3 | Look des Tals | Ein kleiner Ausschnitt in Zielqualität | L | **B** | 2 |
| 4 | Kampf | Ein vollständiger, fairer Kampf | L | | 4 |
| 5 | Erster Durchstich | Die erste kleine Geschichte ist spielbar | M | **C** | Abschnitt 11 |
| 6 | Inventar und Charakter | Ausrüstung, Lernpunkte, Lehrer | L | | 6 |
| 7 | Bewohntes Lager | 5 bis 8 NPCs mit Tagesablauf, 3 Quests | XL | | 5 |
| 8 | Spielausschnitt | Runder, speicherbarer RPG-Ausschnitt | L | **D** | 7 |
| 9 | Erweiterung | Weitere Kapitel, Gebiete, Fraktionen | offen | | 8 |
| 10 | Veröffentlichung | macOS-App, optional Browser-Version | M | **E** | 9 |

## 5. Phasen im Detail

### Phase 1: Technischer Grundprototyp

Projekt mit TypeScript, Vite und Babylon.js, graues Testgelände mit Hang, Stufe, Wand und Engstelle, Bewegung, Mauskamera, Kollision, ein Licht mit Schatten, Debug-Anzeige und ein unbeweglicher Testgegner.

**Abnahme**
- Startet lokal mit einem Befehl in Chrome und Safari.
- Gehen, Sprinten und Springen sind bei 60 und 120 Hz gleich schnell und gleich hoch.
- Kein Durchfallen, kein Hängenbleiben am Testparcours, Kamera geht nicht durch Wände.
- Erste Messwerte stehen in `docs/PERF.md`.
- **Tauri-Test:** Dieselbe Szene läuft in einem Wegwerf-Projekt, Maussperre und WebGL 2 sind geprüft, das Ergebnis ist notiert. Scheitert die Maussperre, wird jetzt entschieden: Umweg im Tauri-Fenster, andere Desktop-Hülle oder nur Browser.

### Phase 2: Figur und Spielgefühl – Gate A

Figur mit Skelett, Animationen für Stehen, Gehen, Laufen, Sprinten und Springen, weiche Übergänge, Feinschliff an Beschleunigung, Sprung und Kamera, Gamepad.

**Abnahme:** keine sichtbaren Sprünge zwischen Animationen, Füße rutschen nicht auffällig.

**Gate A:** Drei Personen probieren die Steuerung ohne Erklärung. Bewegung und Kamera werden nicht als störend genannt. Vorher beginnt Phase 3 nicht.

### Phase 3: Look des Tals – Gate B

1. **Stilprobe:** Figur, Haus, Baum, Fels und Boden aus den Kandidatenpaketen nebeneinander in einer Szene, mit Zielbeleuchtung und Nebel. Entscheidung für eine Asset-Familie.
2. **Ausschnitt** von etwa 80 × 80 m in Zielqualität: Wegstück, Waldrand, ein Gebäude, Bach.
3. **Restliches Tal** als grobe Form, damit Wege und Sichtlinien geprüft werden können.
4. Spieluhr und Tageslicht, zunächst mit festen Stimmungen für Morgen, Tag, Abend und Nacht.
5. Umgebungsgeräusche.

**Gate B:** Die Stimmung trifft die Vision, die Assets wirken wie aus einem Guss und die Budgets sind eingehalten. Andernfalls wird der Stil angepasst, solange nur ein kleiner Ausschnitt betroffen ist.

**Stand 23.12.2026:** Gate B ist nach dem Urteil des Entwicklers bestanden. Die Bildrate in Chrome und Safari ist noch ungemessen und wird nachgetragen ([PERF.md](PERF.md)).

### Phase 4: Kampf

Leichter und schwerer Angriff, Blocken, Ausweichen, Ausdauer, Treffererkennung, Trefferreaktion, Tod und Neustart. Ein Tier als Gegner: wahrnehmen, drohen, annähern, angreifen, erholen, zurückkehren.

**Abnahme**
- Ein Schlag trifft jedes Ziel höchstens einmal und nie durch Wände.
- Angriffe des Gegners sind vorher erkennbar.
- Reines Dauerklicken verliert in der Regel, überlegtes Spiel gewinnt in der Regel.

**Stand 24.12.2026:** Alle drei Punkte sind mit Tests und nachgestellten Spielweisen erfüllt ([BAU.md](BAU.md), Phase 4). Nach dem ersten Urteil des Entwicklers (fünf Niederlagen, Blocken unzuverlässig) wurden Block, Zielhilfe und Eingabe überarbeitet und Spezialattacken ergänzt. **Am 24.12.2026 vom Entwickler abgenommen.**

### Phase 5: Erster Durchstich – Gate C

Quest 1 „Zwei Nächte fort“ aus [STORY.md](STORY.md) mit minimalen Systemen: ein ansprechbarer NPC, ein kurzer Dialog mit Auswahl, eine Quest, ein aufhebbarer Gegenstand, der Gegner vor der Höhle, eine Rückkehr mit veränderter Reaktion, Tagebucheintrag statt Marker, ein Speicherstand.

**Stand 24.12.2026:** Gebaut, Quest 1 ist spielbar ([BAU.md](BAU.md), Phase 5). Gate C ist offen.

**Gate C:** Drei fremde Personen spielen den Ablauf ohne Hilfe durch, auch mit Speichern und Laden mittendrin. Testbogen: [GATE_C.md](GATE_C.md). Danach folgt die wichtigste Entscheidung des Projekts: Macht das Spaß genug, um es auszubauen?

### Phase 6: Inventar und Charakter

Inventar, Ausrüstungsplätze, sichtbare Waffen und Rüstungen, Verbrauchsgegenstände, Lebenspunkte, Ausdauer, Stärke, Geschick, Erfahrung, Lernpunkte, ein Lehrer.

**Abnahme:** Ein Gegner, der mit Startwerten deutlich zu stark ist, wird nach Training und besserer Ausrüstung besiegbar. Alle Werte überstehen Speichern und Laden.

### Phase 7: Bewohntes Lager

Navigation, Tagesabläufe mit Arbeit, Essen und Schlaf, 5 bis 8 NPCs mit Namen und Haltung zum Spieler, Dialogbedingungen, ein Händler, mindestens drei spielbare Quests, davon eine mit zwei Lösungen. Figuren und Quests 1 bis 3 stehen in [STORY.md](STORY.md).

**Abnahme:** Ein voller Spieltag läuft im Zeitraffer ohne steckengebliebene NPCs. Beim Laden zu beliebiger Uhrzeit stehen alle am richtigen Ort.

### Phase 8: Spielausschnitt – Gate D

Abschlussquest „Was dahinter ruft“, Quests verbinden, Oberfläche und Einstellungen vervollständigen, mehrere Speicherstände, Musik und Geräusche, Balancing, Fehlerbehebung.

**Gate D:** Durchspielbar ohne blockierende Fehler. Testende können mehrere zusammenhängende Aufgaben lösen und wollen wissen, wie es weitergeht.

### Phase 9: Erweiterung

Erst nach Gate D, in eigenen kleinen Planungen. Grundlage sind die Kapitel 2 bis 5 aus [STORY.md](STORY.md). Empfohlener erster Schritt ist Kapitel 2 mit dem Beitritt zu Kronwacht oder Freibund, zunächst über kleine Außenposten am Rand des Köhlergrunds. Das bringt mehr Tiefe, ohne dass Festung und Halde schon gebaut sein müssen. Danach weitere Gebiete, Gegner, Waffen, Handwerk, Dungeons, Vertonung. Statt klassischer Magie sieht die Geschichte Geräte der Alten vor.

### Phase 10: Veröffentlichung – Gate E

Endgültiger Name, Optimierung, Desktop-App, Signierung und Notarisierung, Credits und Lizenzen, optional öffentliche Browser-Version.

**Gate E:** Auf einem fremden Mac installiert und gespielt, Namens- und Lizenzprüfung abgeschlossen.

## 6. Risiken

| Risiko | Wirkung | Gegenmaßnahme |
|---|---|---|
| Inhalte kosten mehr als Technik (Welt, Dialoge, Balancing) | hoch | Kleines Tal, Gates, Kürzungsliste |
| Uneinheitlicher Grafikstil | hoch | Stilprobe, eine Asset-Familie, Stiltabelle in der Vision |
| Fehlende Kampfanimationen. Das kostenlose Quaternius-Paket aus `elmo-zelda` enthält nur einen Schwertangriff und keine Blockanimation. | erledigt | Seit 24.12.2026: fehlende Clips leitet `tools/combat_clips.py` aus dem Paket ab, Mixamo wird dafür nicht gebraucht |
| Maussperre in der Desktop-App | niedrig | In Phase 1 getestet: Browser-Sperre scheitert, Umweg über Tauri funktioniert (BAU.md) |
| Leistung und Wärme beim MacBook Air | mittel | Budgets, Messung nach 15 Minuten |
| NPC-Tagesabläufe werden zu komplex | mittel | Feste Tagespläne, einfache Zustände |
| Mehrere ähnliche Spielprojekte gleichzeitig | mittel | Reine Logik und Erfahrungen aus `elmo-zelda` und `elmo-odyssey` prüfen, bevor neu gebaut wird. Darstellungscode ist wegen Three.js nicht direkt übertragbar. |

## 7. Wenn es zu viel wird: in dieser Reihenfolge kürzen

1. Gamepad nach Gate D verschieben.
2. Fünf statt acht NPCs.
3. Tagesablauf nur mit Arbeit und Schlaf.
4. Höhle nur als Eingang, die alte Tür liegt dann direkt dahinter.
5. Händler durch einfachen Tausch ersetzen.
6. Nur eine Waffenart.

**Nicht kürzen:** Steuerung und Kamera, Fairness im Kampf, Speichern, einheitlicher Stil.

## 8. Offene Entscheidungen

| # | Frage | Empfehlung | Spätestens |
|---|---|---|---|
| E1 | Gelten die Anpassungen in [STORY.md](STORY.md), Abschnitt 11? | **Ja, entschieden am 24.12.2026** (auch S1 in der Story) | vor Phase 5 |
| E2 | Welche Asset-Familie? | **Entschieden mit Gate B (23.12.2026): Mischung.** Haus, Bäume, Kleidung aus Familie A, Felsen und Waldboden aus B (`?stilprobe=mix`). | in Phase 3 |
| E3 | Sind Mixamo-Animationen erlaubt? | Nur als Notlösung, nie im öffentlichen Repository | vor Phase 4 |
| E4 | Gibt es eine Zielsperre im Kampf? | Ja, weich und abschaltbar | in Phase 4 |
| E5 | Sind besiegte Menschen tot oder nur am Boden? | Am Boden. Das gibt Niederlagen Folgen, ohne Quests zu zerstören. | vor Phase 7 |
| E6 | Wie heißt das Spiel? | Eigener Name ohne „Gothic“, Kandidat: „Taubstein“ | vor jeder Veröffentlichung |

Der Start mit Phase 1 hängt von keiner dieser Entscheidungen ab.

## 9. Quellen der Prüfung

- [WebKit-Fehlerbericht 244648: Pointer Lock in WKWebView](https://bugs.webkit.org/show_bug.cgi?id=244648) (aus dem Jahr 2022, heutiger Stand offen)
- [Mixamo-FAQ in der Adobe-Community](https://community.adobe.com/t5/mixamo-discussions/mixamo-faq-licensing-royalties-ownership-eula-and-tos/td-p/13234775) (nur über Suchauszüge geprüft, vor Verwendung im Original lesen)
- [Quaternius: Universal Animation Library](https://quaternius.com/packs/universalanimationlibrary.html)
- [Babylon.js-Forum: Navigation Plugin V2](https://forum.babylonjs.com/t/navigation-plugin-v2-is-here/60751)
