# BuchZeit – Dein Lese- und Hörplan · Planen – Dranbleiben – Abhaken

Ein persönlicher Hörbuch-Plan als Web-App: Bücher nach Monaten planen, Hörstand erfassen, abhaken – mit Statistik, Reihen und Monats-Aufgaben.

**App öffnen:** https://dlohse30-sketch.github.io/buchzeit/

- Läuft im Browser und lässt sich als App auf dem Startbildschirm installieren (Chrome → ⋮ → „App installieren“).
- Daten bleiben auf dem Gerät; Sicherung als Datei. Abgleich über Google Drive folgt.
- Screenshots aus der Hörbuch-App werden direkt auf dem Gerät gelesen (Tesseract.js).

## Prüfen und veröffentlichen (CI)

Bei jedem Push auf `main` läuft `.github/workflows/ci.yml` auf GitHub:

1. **Tests** – Formatierung (Prettier), Code-Prüfung, Typprüfung (tsc), Screenshot-Parser und alle Browser-Tests (`sh tests/run.sh`).
2. **Seite zusammenstellen** – nur die App-Dateien (ohne Tests und Entwicklungsdateien) als Artefakt.
3. **Veröffentlichen** – auf GitHub Pages, nur wenn alle Tests grün sind.

Voraussetzung: In den Repo-Einstellungen unter *Settings → Pages* ist als Quelle „GitHub Actions“ gewählt.
Lokal prüfen wie in der CI: `cd tests && npm ci && pip install -r requirements.txt && npm run format:check && cd .. && sh tests/run.sh`.
