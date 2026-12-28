# Tests

`sh tests/schnell.sh` – schnelle Prüfung ohne Browser (wenige Sekunden): Formatierung, Code, Typen, Parser, Rechen-Bausteine. Vor jedem Hochladen.

`sh tests/run.sh` prüft alles, auch die Browser-Tests (etwa 5 Minuten). Bei GitHub laufen die Browser-Tests in 3 Gruppen gleichzeitig (`python tests/gruppe.py 3 <Gruppe>` nennt die Dateien einer Gruppe); veröffentlicht wird nur, wenn alles grün ist.

- **rechnen.test.mjs** – Unit-Tests der Rechen-Bausteine `js/planer.js` und `js/statistik.js` (ohne Browser).

- **lint.test.mjs** – prüft, dass jedes Modul nur Namen benutzt, die es deklariert oder importiert (findet z. B. vergessene Variablen, die zufällig wie Browser-Funktionen heißen).
- **Typprüfung** – `tsc` prüft alle Module (`tsconfig.json`, Typen in `types/global.d.ts`, Feldtypen von Book und Wunschliste in `js/modell.js`). Einzeln: `cd tests && npm run typecheck`. Die Regeln werden Schritt für Schritt strenger.
- **parser.test.mjs** – Auswertung echter Screenshots (Texte in `fixtures/ocr`). Ändert sich ein Ergebnis, schlägt der Test fehl. Ist die Änderung gewollt: `node tests/parser.test.mjs --update`.
- **e2e/** – Abläufe im Browser (pytest + Playwright): Rundgang, Probemodus, Zurücksetzen, Google-Drive-Abgleich (mit Attrappe), Sammelband, Monatsaufgabe, Klickrunde.
  - **test_zeitreise.py** – stellt die Uhr vor (Dezember → Januar): Einfrieren des Vormonats, Ziehung, Rückblick, Aufgabenwahl, Frist, Pause.
  - **test_offline.py** – Service Worker: alle Dateien im Speicher, Start ohne Netz, Hinweis und Wechsel bei neuer Version.
  - **test_fehlerfaelle.py** – Drive 500/429/Drosselung, beschädigte Drive-Datei, kaputte Sicherungen, voller Gerätespeicher.
  - **test_merkliste.py** – Merkliste (zählt nirgends, Reihenfolge, Einplanen, ab Monat verschieben), Lücken füllen, Reihe pausieren/beenden, Reihen-Abstand, Spotify-Art, Audible-Pause, Monatsaufgabe.
  - **test_statistik.py** – Hörtempo-Verlauf, Wochentage, Highlights mit Bestenliste, Geschwindigkeitsverlauf.
  - **test_neues.py** – Fenster „Neu in dieser Version“ (nur nach Update, nur einmal, nur Neues) und „Was ist neu“.
  - **test_wunsch.py** – Wunschliste: markieren, Ansicht, Teilen (Bild, Text, Optionen, Reihenfolge), Geschenkt bekommen.
  - **test_cover.py** – Cover: Erkennung (künstlicher Screenshot), Import mit Cover, im Buch setzen/entfernen, Drive-Abgleich (eigene Datei), Sicherung mit Häkchen.
  - **test_hoertag.py** – „Fertig“ aus Screenshots zählt nicht als heute gehört; Tag korrigieren, Vorrang beim Drive-Abgleich.
  - **test_barrierefrei.py** – axe-core über alle Ansichten (braucht `npm install` in tests/), Fokus in Fenstern, Escape, Ansage beim Verschieben, Reiter per Pfeiltaste, Säulenwerte.

Im Browser ist für Tests und Fehlersuche alles Nötige unter `hp` erreichbar (js/testzugang.js).
Neue Screenshot-Fehler: Text der Texterkennung als neue Datei in `fixtures/ocr` ablegen und einen Fall in parser.test.mjs ergänzen.

Formatierung: Der Code wird einheitlich mit Prettier formatiert (`.prettierrc.json`). Nach Änderungen: `cd tests && npm run format`.
