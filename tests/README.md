# Tests

Alle Prüfungen laufen gegen die **gebaute** App in `dist/` (`node tests/bau.mjs`: statische Dateien kopieren, `tsc` übersetzt `src/*.ts` nach `dist/js/`). Die Browser-Tests bauen selbst, bevor sie starten.

`sh tests/schnell.sh` – schnelle Prüfung ohne Browser (wenige Sekunden): Formatierung, Bauen (mit Typprüfung), Code, Parser, Rechen-Bausteine, Typ-Sperrklinke, Store-Angaben. Vor jedem Hochladen.

`sh tests/run.sh` prüft alles, auch die Browser-Tests (etwa 5 Minuten). Bei GitHub laufen die Browser-Tests in 3 Gruppen gleichzeitig (`python tests/gruppe.py 3 <Gruppe>` nennt die Dateien einer Gruppe); veröffentlicht wird nur, wenn alles grün ist.

- **bau.mjs** – baut `dist/` (kein Test, wird von allen anderen gebraucht).
- **rechnen.test.mjs** – Unit-Tests der Rechen-Bausteine `src/planer.ts` und `src/statistik.ts` (ohne Browser).
- **typen.test.mjs** – `noImplicitAny` muss an sein; die Zahl der sichtbaren `any` darf nicht wachsen (Grenze in der Datei; wird genauer typisiert, Grenze herabsetzen).
- **store.test.mjs** – Manifest vollständig, Symbole und Bildschirmfotos in der angegebenen Größe, Kurzbefehle gültig, Store-Nummer `BZ_CODE` passt zu `BZ_VERSION`.
- **gruppe.py**, **dauer.json** – verteilen die Browser-Tests bei GitHub nach gemessener Dauer auf 3 gleich lange Gruppen.

- **lint.test.mjs** – prüft (in `dist/js`), dass jedes Modul nur Namen benutzt, die es deklariert oder importiert (findet z. B. vergessene Variablen, die zufällig wie Browser-Funktionen heißen).
- **Typprüfung** – `tsc` prüft beim Bauen alle Module streng (`tsconfig.json`, gemeinsame Typen in `src/typen.ts`, Browser-Ergänzungen in `types/global.d.ts`). Einzeln: `cd tests && npm run typecheck`.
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

Im Browser ist für Tests und Fehlersuche alles Nötige unter `bz` erreichbar (src/testzugang.ts).
Neue Screenshot-Fehler: Text der Texterkennung als neue Datei in `fixtures/ocr` ablegen und einen Fall in parser.test.mjs ergänzen.

Formatierung: Der Code (`src/*.ts`, `sw.js`, `version.js`, Tests) wird einheitlich mit Prettier formatiert (`.prettierrc.json`). Nach Änderungen: `cd tests && npm run format`.
