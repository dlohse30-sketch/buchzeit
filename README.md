# BuchZeit – Dein Lese- und Hörplan · Planen – Dranbleiben – Abhaken

Ein persönlicher Lese- und Hörplan als Web-App: Bücher nach Monaten planen, Stand erfassen, abhaken – mit Statistik,
Reihen, Merkliste, Wunschlisten und Monatsaufgaben.

**App öffnen:** https://dlohse30-sketch.github.io/buchzeit/ · **Infoseite:** [info.html](https://dlohse30-sketch.github.io/buchzeit/info.html)

- Läuft im Browser und lässt sich als App installieren (Chrome → ⋮ → „App installieren“); offline nutzbar.
- Daten bleiben auf dem Gerät; Sicherung als Datei oder Abgleich über das eigene Google Drive (App-Ordner).
- Screenshots aus der Hörbuch-App werden direkt auf dem Gerät gelesen (Tesseract.js in `vendor/ocr/`).

## Aufbau

| Ordner / Datei | Inhalt |
|---|---|
| `src/*.ts` | der Code (TypeScript, ES-Module, ein Modul je Thema – siehe Kopfkommentar jeder Datei) |
| `index.html`, `css/`, `fonts/`, `icons/`, `media/` | Seite, Aussehen, Bilder |
| `sw.js`, `version.js` | Offline-Speicher; **Version** und Liste der Offline-Dateien (`BZ_VERSION`, `BZ_FILES`, `BZ_CODE`) |
| `manifest.webmanifest` | App-Beschreibung (Symbol, Kurzbefehle, Bildschirmfotos) |
| `vendor/ocr/` | Texterkennung (fremder Code, unverändert) |
| `info.html`, `datenschutz.html`, `sitemap.xml` | Infoseite, Datenschutz, Angaben für Suchmaschinen |
| `tests/` | Bau-Skript und alle Prüfungen – siehe `tests/README.md` |
| `docs/store.md` | Vorbereitung für App-Stores (Play Store über TWA) |
| `types/global.d.ts` | Typen für Browser-Teile ohne eigene Typen (Google-Anmeldung, Fenster-Erweiterungen) |

Wichtige Klassen: `Book`, `Wunschliste`, `Medium` (`src/modell.ts`) · `Bibliothek` – der gespeicherte Stand
(`src/bibliothek.ts`) · `Speicher` (`src/speichern.ts`) · `Plattform` – Teilen, Kopieren, Dateien, Google
(`src/plattform.ts`) · `Fenster`, `TeilenFenster` (`src/fenster.ts`) · `Karte` – Teilen-Bilder (`src/karte.ts`) ·
`Ansicht` – ein Reiter (`src/ansicht.ts`) · `Planer` (`src/planer.ts`) und Statistik (`src/statistik.ts`) als reine
Rechen-Bausteine · `Stufen`, `Abzeichen` (`src/spiel.ts`) · `Aufgabe` (`src/aufgaben.ts`). Gemeinsame Typen: `src/typen.ts`.

## Bauen

`node tests/bau.mjs` baut `dist/` – genau das, was veröffentlicht wird:

1. alle statischen Dateien unverändert nach `dist/` (ohne `src`, `tests`, `docs`, `types`, Werkzeug-Dateien),
2. `tsc` übersetzt `src/*.ts` 1:1 nach `dist/js/*.js` – kein Bundler, gleiche Pfade wie im Browser.

`dist/` steht nicht im Repo. TypeScript ist streng eingestellt (`tsconfig.json`: `noImplicitAny`), sichtbare `any`
dürfen nicht mehr werden (`tests/typen.test.mjs`). `useDefineForClassFields: false` hält die Reihenfolge der Felder im
gespeicherten JSON wie bisher.

## Prüfen und veröffentlichen

- **Vor dem Hochladen:** `sh tests/schnell.sh` (wenige Sekunden: Formatierung, Bauen, Code, Typen, Parser, Rechnen, Store).
- **Alles:** `sh tests/run.sh` (zusätzlich alle Browser-Tests, etwa 5 Minuten).
- **Bei GitHub** (`.github/workflows/ci.yml`, bei jedem Push auf `main`): schnelle Prüfung und Browser-Tests in 3 Gruppen
  gleichzeitig → Seite bauen → auf GitHub Pages veröffentlichen, nur wenn alles grün ist (etwa 3½ Minuten).
  Einstellung: *Settings → Pages → Quelle „GitHub Actions“*.

Einrichten: `cd tests && npm ci && pip install -r requirements.txt && python -m playwright install chromium`.

## Neue Version

1. `version.js`: `BZ_VERSION` erhöhen – Format `JJJJ.MM.TT.n` (n zählt am Tag hoch); neue Dateien in `BZ_FILES`.
2. `src/neues.ts`: Eintrag oben in `NEWS`; rein technische Versionen mit `intern: true` (kein Fenster nach dem Update).
3. Bei neuen Funktionen die Anleitung (`src/anleitung.ts`) ergänzen.
4. `cd tests && npm run format`, dann `sh tests/schnell.sh`, hochladen, Lauf bei GitHub abwarten.

## Alte Namen

Bis Dezember 2026 hieß die App „Hörplan“ (Repo `hoerplan`, Schlüssel `hoerplan.*`/`hp*`). `src/aufraeumen.ts` und der
Drive-Abgleich räumen die alten Einträge beim ersten Start einmal weg; das alte Repo `hoerplan` leitet nur noch hierher weiter.
