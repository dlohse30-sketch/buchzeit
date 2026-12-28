# BuchZeit in einen App-Store bringen (Vorbereitung, Etappe 12)

Stand: Die App ist eine PWA (Web-App) unter https://dlohse30-sketch.github.io/buchzeit/. Alles, was die Stores
technisch brauchen, ist vorbereitet; veröffentlicht ist noch nichts. **Play Store: nur auf Wunsch, eigenes Projekt.**

## Was schon fertig ist

| Was | Wo |
|---|---|
| App-Beschreibung mit fester Kennung (`id`), Kategorien, Hoch- und Querformat | `manifest.webmanifest` |
| Symbole 192 und 512 px, maskierbares Symbol (Android schneidet es rund/eckig zu) | `icons/` |
| Bildschirmfotos fürs Installieren-Fenster (Beispieldaten, keine echten Cover) | `media/info/*.jpg` |
| Kurzbefehle (langes Drücken aufs App-Symbol): Plan, Merkliste, Statistik | `manifest.webmanifest` → `shortcuts`, `src/start.ts` |
| Store-Versionsnummer als ganze Zahl: `JJJJMMTTnn` (2026.12.28.17 → 2026122817) | `version.js` → `HP_CODE` |
| Offline-Start, Update-Hinweis | `sw.js`, `version.js` |
| Datenschutzerklärung mit fester Adresse | `datenschutz.html` |

Die Prüfung `tests/store.test.mjs` stellt sicher, dass Manifest, Symbole, Bildschirmfotos und Versionsnummer stimmen.

## Google Play (Android) – Weg über TWA

Eine „Trusted Web Activity“ (TWA) ist eine kleine Android-Hülle, die die Web-App im Vollbild zeigt. Der Code bleibt
derselbe; Updates kommen weiter über GitHub Pages, ohne neue Store-Version.

1. **Eigene Domain** (z. B. `buchzeit.de`) einrichten und auf GitHub Pages zeigen lassen.
   Grund: Android prüft die Verknüpfung zwischen App und Website über die Datei
   `https://<domain>/.well-known/assetlinks.json` – sie muss im *Hauptverzeichnis* der Domain liegen. Unter
   `dlohse30-sketch.github.io/buchzeit/` geht das nicht (das Hauptverzeichnis gehört zu `dlohse30-sketch.github.io`).
2. Mit **Bubblewrap** (`npm i -g @bubblewrap/cli`, `bubblewrap init --manifest https://<domain>/manifest.webmanifest`)
   das Android-Projekt erzeugen. Paketname z. B. `de.buchzeit.app`. `versionCode` = `HP_CODE`, `versionName` = `HP_VERSION`.
3. Signaturschlüssel erzeugen (Bubblewrap fragt danach; **sicher aufbewahren**, ohne ihn keine Updates), daraus den
   SHA-256-Fingerabdruck in `assetlinks.json` eintragen und veröffentlichen.
4. Google-Play-Entwicklerkonto (einmalig 25 US-$), App anlegen, Beschreibung, Bildschirmfotos (`media/info/`),
   Datenschutz-Link, Fragebogen „Datensicherheit“ (Daten bleiben auf dem Gerät bzw. im eigenen Google Drive).
5. `.aab` hochladen, zuerst als „Interner Test“.

### Google-Anmeldung (Drive-Abgleich)

- In der Google Cloud Console beim OAuth-Client die neue Domain unter **Autorisierte JavaScript-Quellen** ergänzen.
- In der TWA läuft die Anmeldung über Chrome; Pop-ups funktionieren wie im Browser.
- Für den Store muss der OAuth-Zustimmungsbildschirm „In Produktion“ sein (sonst nur Testnutzer). Der Zugriff
  `drive.appdata` (nur der eigene App-Ordner) ist „nicht sensibel“ und braucht keine Google-Prüfung.

## Apple App Store (iPhone)

Apple nimmt reine Web-Hüllen ungern an. Möglich ist eine Hülle mit Capacitor; dafür lohnt sich vorher eigener
nativer Mehrwert (z. B. Mitteilungen). Bis dahin: auf dem iPhone über Safari → „Zum Home-Bildschirm“.
