/* BuchZeit – anleitung: alle Erklärtexte an einer Stelle.
   Die Anleitung (Mehr → Hilfe → Anleitung) und die Spielregeln (Erfolge, Aufgabenwahl) lesen beide von hier.
   Zahlen stehen nicht im Text, sondern als {Platzhalter}: Die App setzt die Werte ein, mit denen sie auch rechnet. */
import {anschliessen} from './anschluss.js';
import {render} from './anschluss.js';
import {MENUE} from './speeddial.js';
import {setStatSub} from './statistikansicht.js';
import {V} from './zustand.js';
import {$} from './grundlagen.js';
import {closeSheet2} from './fenster.js';

import {setTab} from './reiter.js';
import {JCAP, JODDS, QC, qValName} from './aufgaben.js';
import {sprache, t} from './sprache.js';
import type {Sprache} from './sprache.js';
import {de} from './lang/de.js';
import {GUIDE_EN, RULES_EN} from './lang/anleitung.en.js';
import {GUIDE_RU, RULES_RU} from './lang/anleitung.ru.js';

/* Anleitung und Spielregeln je Sprache: eigene Datei (lang/anleitung.xx.ts); fehlt eine Sprache, gilt Deutsch */
type GuideText = {t: string; k: string; s: string[]; tip?: string[]};
type RuleText = {t: string; p: string[]};
const TEXTE: Partial<Record<Sprache, {guide: GuideText[]; rules: RuleText[]}>> = {
  en: {guide: GUIDE_EN, rules: RULES_EN},
  ru: {guide: GUIDE_RU, rules: RULES_RU}
};
/** Anleitung in der gewählten Sprache (Links und Spielregel-Hinweis bleiben aus der deutschen Fassung) */
export const guideLoc = () => {
  const L = TEXTE[sprache()];
  return GUIDE.map((g, i) => ({...g, ...((L && L.guide[i]) || {})}));
};
export const rulesLoc = () => {
  const L = TEXTE[sprache()];
  return RULES.map((r, i) => ({...r, ...((L && L.rules[i]) || {})}));
};

/* Werte für die Platzhalter – kommen aus den Regeln in 14-aufgaben */
export function guideVars() {
  const p = (x: number) => '+' + Math.round((x - 1) * 100) + ' %';
  return {
    wahl: QC.wahl,
    f1: p(QC.F[0]),
    f2: p(QC.F[1]),
    f3: p(QC.F[2]),
    gar: QC.gar,
    rr: QC.rr,
    capb: JCAP.b,
    caps: JCAP.s,
    capg: JCAP.g,
    leicht: `3–${QC.mid - 1}`,
    mittel: `${QC.mid}–${QC.hard - 1}`,
    schwer: `${QC.hard}–9`,
    odds: guideOdds()
  };
}
export function guideOdds() {
  const pc = (x: number) => Math.round(x * 100) + ' %',
    zeile = (v: string) => {
      const o = (JODDS as any)[v];
      return `<tr><td>${qValName(v)}</td><td>${pc(o.b)}</td><td>${pc(o.s)}</td><td>${pc(o.g)}</td><td>${pc(1 - Math.pow(1 - o.g, QC.rr + 1))}</td></tr>`;
    };
  return `<table class="qtab"><tr><th></th><th>${t('jn.b')}</th><th>${t('jn.s')}</th><th>${t('jn.g')}</th><th>${t('ag.goldNeu', {n: QC.rr})}</th></tr>${['leicht', 'mittel', 'schwer'].map(zeile).join('')}</table>`;
}
export function gfill(s: string, V: any) {
  return String(s).replace(/\{(\w+)\}/g, (m, k) => (k in V ? V[k] : m));
}

/* ---------- Spielregeln ---------- */
export const RULES = [
  {
    t: 'Monats-Aufgaben',
    p: [
      'Drei Aufgaben pro Monat: zwei legt die App fest, die dritte wählst du aus drei Karten (normal, schwer, extrem). Du hast {wahl} Tage Zeit, sonst nimmt die App „normal“. Erledigte Aufgaben bleiben erledigt. Zum Monatsende wird das Ergebnis eingefroren: Spätere Änderungen an Büchern wirken sich nicht mehr auf Aufgaben, Ziehung und Joker aus. Bücher auf der Merkliste zählen nicht – auch nicht, wenn du eins mitten im Monat einplanst: Die Aufgabe „Monatsplan schaffen“ bleibt bei den Büchern, die zu Monatsbeginn geplant waren.'
    ]
  },
  {
    t: 'Stufen und Monatswert',
    p: [
      'Ziele richten sich nach deinem Schnitt der letzten 90 Tage: normal {f1}, schwer {f2}, extrem {f3}. Punkte: normal 1, schwer 2, extrem 3. Die Summe der drei Aufgaben ergibt den Monatswert: {leicht} leicht, {mittel} mittel, {schwer} schwer.'
    ]
  },
  {
    t: 'Joker-Ziehung',
    p: [
      'Jeder Monat, den du ohne Joker meisterst, bringt eine Ziehung. Die Chancen hängen vom Monatswert ab:',
      '{odds}',
      'Jede Ziehung steht für den Monat fest – Neuladen ändert nichts.'
    ]
  },
  {
    t: 'Lager und Aufwertung',
    p: [
      'Du kannst höchstens {capb} Bronze, {caps} Silber und {capg} Gold besitzen. Ist die gezogene Art voll, wird sie zur nächsthöheren. Ist auch Gold voll, verfällt die Ziehung.',
      '<span class="meta">Beispiel: {capb} Bronze im Lager, du ziehst Bronze → du bekommst Silber.</span>'
    ]
  },
  {
    t: 'Neu ziehen',
    p: [
      'Solange das Ziehungsfenster offen ist, kannst du mit einem Bronze-Joker neu ziehen, bis zu {rr}-mal. Das letzte Ergebnis gilt, auch wenn es schlechter ist. Schließt du das Fenster, steht das Ergebnis fest.'
    ]
  },
  {
    t: 'Gold-Garantie',
    p: [
      'Zählt schwere Monate, die du ohne Joker geschafft hast und deren erste Ziehung kein Gold war. Nach {gar} solchen Monaten ist im nächsten schweren Monat Gold garantiert. Sobald du Gold ziehst – auch per Neu-Ziehen –, beginnt der Zähler von vorn.'
    ]
  },
  {
    t: 'Joker einsetzen',
    p: [
      '<b>Bronze</b> tauscht eine offene Aufgabe (nicht den Monatsplan) gegen eine gleich schwere oder schwerere – oder wiederholt eine Ziehung. <b>Silber</b> rettet einen Monat, in dem genau eine Aufgabe fehlt. <b>Gold</b> rettet einen ganzen Monat. Über Rettungen entscheidest du bis Ende des Folgemonats. Ein geretteter Monat hält die Serie, bringt aber keine Ziehung.'
    ]
  },
  {
    t: 'Pause',
    p: [
      'In Mehr → Erinnerungen & Extras → Erfolge kannst du die Erfolge pausieren. Pausierte Monate zählen nicht: keine Aufgaben, keine Ziehung, die Serie wächst nicht und reißt nicht, Joker und Gold-Garantie bleiben erhalten. Pause und Fortsetzen gelten ab dem nächsten Monat, in den ersten {wahl} Tagen eines Monats auch für den laufenden.'
    ]
  }
];
export function rulesBody() {
  const V = guideVars();
  return rulesLoc()
    .map(
      r =>
        `<details><summary>${r.t}</summary>${r.p
          .map(x => {
            const h = gfill(x, V);
            return h.startsWith('<table') ? h : `<p>${h}</p>`;
          })
          .join('')}</details>`
    )
    .join('');
}

/* ---------- Anleitung ---------- */
export const GUIDE = [
  {
    t: 'Erste Schritte',
    k: 'Einrichten oder erst mit Beispieldaten umsehen.',
    go: {tab: 'set', open: 'Ausprobieren'},
    s: [
      'Auf der leeren Startseite „Jetzt einrichten“ tippen. Nach dem Willkommen fragt die Einrichtung auf einer Seite, ob du hörst, liest oder beides, wo du hörst (das Audible-Guthaben freiwillig) und wie viel pro Tag. Dann trägst du dein erstes Buch ein (beim Lesen mit Seiten) und entscheidest, ob du mit Google Drive sichern willst.',
      'Bücher per Screenshot holen oder direkt in der Einrichtung eintippen. Eine Vorschau zeigt, wie „Umplanen“ sie auf die Monate verteilt.',
      'Nach der Einrichtung zeigt eine Tour einmal die wichtigsten Stellen. Öffnest du danach einen Bereich zum ersten Mal oder kommt eine neue Funktion dazu, erklärt eine kurze Tour in ein bis drei Schritten, wie er geht. In den Fenstern „Buch hinzufügen“, Buch, Stand, Umplanen und Import steht die ersten Male „💡 Zeig mir, wie es geht“ für eine kurze Tour im Fenster. Unter Mehr → Hilfe → Touren startest du die große Tour, schaltest die kurzen Touren aus oder setzt alle Touren zurück – das zeigt auch der letzte Schritt der großen Tour.',
      'Jeder Schritt lässt sich überspringen, die Sicherung auch auf „Später“ legen. Oben im Plan zeigt „Erste Schritte“, was noch fehlt (Buch eintragen, Stand eintragen, abhaken, sichern) – mit „Ausblenden“ verschwindet die Karte. Beim ersten Besuch von Listen, Statistik, Reihen und Erfolge erklärt ein kurzer Hinweis, was dort passiert.'
    ],
    tip: [
      'Schon auf einem anderen Gerät? In der Einrichtung „Mit Google Drive verbinden“ tippen – dein Plan kommt dann von dort.',
      'Zum Umsehen ohne eigene Daten: Mehr → Hilfe → Ausprobieren. Dein Plan bleibt dabei unberührt.',
      'Nach jedem Update zeigt die App, was neu ist. Nachlesen: Mehr → Hilfe → Anleitung → „Was ist neu?“ (rein technische Änderungen stehen dort zusammengeklappt). Updates kommen von selbst; sofort prüfen: Mehr ganz unten → „Nach Updates suchen“. Die Versionsnummer lautet Jahr.Monat.Tag.Nummer.',
      'Als App auf dem Startbildschirm startet BuchZeit schneller und läuft auch offline: Mehr → Hilfe → Als App auf den Startbildschirm. Symbol gedrückt halten: Kurzbefehle zu Plan, Merkliste und Statistik.'
    ]
  },
  {
    t: 'Einfach oder alle Funktionen',
    k: 'Mit dem Wichtigsten starten, mehr jederzeit zuschalten.',
    go: {tab: 'set', el: '#uibox'},
    s: [
      'Neu eingerichtet startet BuchZeit „Einfach“: Plan, Merkliste 🔖 und Statistik. Wer schon Bücher hatte, sieht weiter alle Funktionen.',
      'Umschalten: Mehr → Für dich → Ansicht → „Einfach“, „Benutzerdefiniert“ oder „Alle Funktionen“. Bei „Benutzerdefiniert“ schaltest du neun Gruppen einzeln dazu: Reihen, Erfolge und Spiel, Wünsche und Geschenke, ausführliche Statistik, Abos und Guthaben, Buch-Details, Entdecken, Profi-Planung, Erinnerungen.',
      'Einfach heißt: Im Buch stehen Titel, Autor, Länge, Monat, Status und Bewertung; der Rest liegt unter „Mehr“. Die Statistik zeigt Überblick und Highlights, „Mehr Auswertungen“ den Rest. Seltene Einstellungen liegen unter „Weitere Einstellungen“.'
    ],
    tip: [
      'Reihen, Erfolge, Feiern, Wünsche und Geschenke gibt es nur bei „Alle Funktionen“ – „Einfach“ zeigt nur Plan, Merkliste und Statistik.',
      'Nach 10 Büchern oder einem Monat fragt die App einmal, ob du mehr sehen möchtest.',
      'Ausprobieren mit Beispieldaten zeigt immer alle Funktionen. Danach ist deine Ansicht wieder wie vorher.'
    ]
  },
  {
    t: 'Bücher erfassen',
    k: 'Per Screenshot, als eingefügter Text, getippt oder aus Excel.',
    go: {tab: 'plan', el: '#sd-buch'},
    s: [
      'In Audible Screenshots der Bibliothek, des Merkzettels oder einer Buchseite machen.',
      'Unten rechts ☰ → „Buch hinzufügen“ und dann „Aus Audible übernehmen“ tippen und die Bilder wählen – die Texterkennung läuft auf deinem Gerät.',
      'In der Vorschau prüfen, was übernommen wird, und bestätigen.',
      '☰ unten rechts gibt es in jedem Bereich: „Stand aktualisieren“, „Buch hinzufügen“ und was zum Bereich passt (im Plan „Umplanen“, in den Listen „Zufallsbuch“). Bei „Buch hinzufügen“ wählst du zuerst, wohin das Buch soll – in einen Monat oder auf die Merkliste.',
      '☰ → „Buch hinzufügen“ → „Buch suchen oder ISBN scannen“: den Strichcode hinten auf dem Buch scannen (oder fotografieren) bzw. ISBN, Titel oder Autor eintippen. Beim Treffer „Lesen“ oder „Hörbuch“ wählen und mit einem Tippen in den Monat, auf die Merkliste oder eine Wunschliste legen.'
    ],
    tip: [
      'Spotify-Screenshots erkennt die App bisher nur experimentell – nicht immer verlässlich. Verlässlich geht der Spotify-Datenexport unter Mehr → Bücher holen.',
      '„Alle Bücher“ im Tab Listen zeigt alles auf einmal, mit Suche und „Filter“ (Status, Jahr, Genre, Liste …). „Fehlende Angaben“ findet Bücher ohne Länge, Genre, Cover oder Bewertung; „Cover suchen“ holt das Bild aus freien Katalogen.',
      'Comic-Hefte haben oft einen UPC-Code statt einer ISBN. Dann sucht die App nach dem Titel weiter und zeigt „Bei Metron ansehen“ und „Bei Comic Geeks ansehen“. Findet sie nichts, Titel und Heftnummer eintippen (z. B. „Batman 125“).',
      'KI-Hilfe (freiwillig, ab 18 Jahren, mit deinem eigenen Gemini-Schlüssel): Mehr → Einstellungen → „KI-Hilfe“ (gleich nach „Daten & Sicherung“). Danach steht im Fenster „Buch suchen“ „🤖 Entwurf aus Bild“ mit „📷 Kamera“ oder „🖼️ Bild/Screenshot“: Cover, Buchrücken oder Klappentext – die KI füllt das Buchformular vor, du prüfst und speicherst selbst. Ohne Schlüssel funktioniert alles wie bisher.',
      'Die Buchsuche fragt Open Library bzw. Google Books – nur mit der ISBN oder deinem Suchwort. Das Kamerabild bleibt auf dem Gerät.',
      'Mehrere Screenshots auf einmal sind kein Problem: Jeder wird einzeln ausgewertet, auch wenn Listen und Detailseiten gemischt sind.',
      'Klappt die Erkennung nicht: in Mehr → Bücher holen „Text einfügen“ nutzen, etwa mit Text aus Google Lens.',
      'Cover: Beim Screenshot einer Detailseite schneidet die App das Cover aus (in der Vorschau „Ausschnitt anpassen“). Im Buch geht es auch nachträglich mit „Cover aus Screenshot“. Cover werden über Google Drive abgeglichen; in die Sicherung nur mit „Mit Covern“. Eine reine Cover-Datei lädst du über „Sicherung laden“ – sie ergänzt nur fehlende Cover.',
      'Bücher bearbeiten: auf ein Buch tippen. Das Wichtigste steht oben, alles Weitere in vier Gruppen zum Aufklappen. Dort gibt es auch Reihe, Genre, Sprecher, Bewertung (zweimal auf denselben Stern tippen: halber Stern), Eindrücke zum Antippen (auch eigene Wörter wie „schnell“ oder „episch“), Gedanken mit einer Leitfrage, „Meine Listen“ (ein Buch kann in mehreren Listen liegen), Lieblingszitate (abtippen oder Buchseite fotografieren, als Zitat-Karte teilen), Notiz, „Englische Ausgabe“ und unter „Ausgabe“ ISBN, Plattform bzw. Einband und Besonderheiten.',
      'Spotify-Bücher: im Buch „Hörbuch+“, „Album“ oder „Gekauft“ wählen. Nur Hörbuch+ zählt ins monatliche Kontingent. Steht auf dem Screenshot „Album“, wählt der Import das schon vor.',
      'Viele Bücher auf einmal ändern: Mehr → Daten & Sicherung → Ausgeben → als Tabelle, in Excel bearbeiten und mit Mehr → Bücher holen → „Tabelle laden“ zurückholen.'
    ]
  },
  {
    t: 'Hörstand aktualisieren',
    k: 'Wie weit du bist – per Screenshot vom Player oder von Hand.',
    go: {tab: 'plan', el: '#sd-stand'},
    s: [
      'Unten rechts ☰ → „Stand aktualisieren“ tippen (wer hört und liest: oben im Fenster „🎧 Hören“ wählen).',
      'Einen Screenshot vom Player oder der Detailseite wählen: Die App liest die Restzeit, ordnet das Buch zu und zeigt „vorher → nachher“. Eingetragen wird erst mit „Übernehmen“.',
      'Oder den Fortschritt im Buch selbst eintragen.'
    ],
    tip: [
      'Aus Audible- und Spotify-Screenshots liest die App auch Kapitel und Minuten im Track. Passt etwas nicht zum Buch, steht ein Hinweis dabei. Kann sie ein Bild nicht lesen und hast du die KI-Hilfe eingerichtet, gibt es „Mit KI lesen“ – nur auf Tipp.',
      'Unter „Kapitel, Track und Merkhilfe“ hältst du fest, wo du gerade bist. Steht dort eine reine Zahl, gibt es „+1 Kapitel“; mit der Gesamtzahl schätzt die App die Restzeit („~ ca.“). In den Hörkalender kommt eine Schätzung nur, wenn du sie übernimmst.',
      'Aus dem Hörstand entsteht dein Hörkalender. Einen Tag vergessen? Im Hörstand-Fenster bei „Gehört am“ den Tag wählen, bis zu 60 Tage zurück.',
      'Auf einer Detailseite gehört die Restzeit in der Player-Leiste unten nur zu dem Buch, das in der Leiste steht. Ist der Titel dort nicht lesbar, fragt die Vorschau, zu welchem laufenden Buch sie gehört – oder zu keinem.',
      'Ein fertiges Buch wird automatisch abgehakt. Steht auf einem Screenshot nur „Fertig“, ändert das den Hörkalender nicht. Über „Nochmal hören“ im Buch hörst du es ein zweites Mal.'
    ]
  },
  {
    t: 'Bücher zum Lesen',
    k: 'Neben Hörbüchern auch gedruckte Bücher und E-Books – mit Seiten statt Stunden.',
    go: {tab: 'plan', el: '#sd-buch'},
    s: [
      'Beim Anlegen oben „📖 Lesen“ wählen. Statt der Länge in Stunden trägst du die Seitenzahl ein, statt Sprecher den Übersetzer.',
      'Bei E-Books „E-Book“ ankreuzen; wer im Reader nur Prozent sieht, wählt „Stand in Prozent eintragen“ – die App rechnet in Seiten um.',
      'Weitergelesen? ☰ → „Stand aktualisieren“ tippen (bei beidem „📖 Lesen“ wählen) und „bis Seite …“, „+ … Seiten“ oder beim E-Book „bis … %“ eintragen. Die Seiten landen im Lesetagebuch.'
    ],
    tip: [
      'Bezug fürs Lesen: Gekauft, Kindle Unlimited, Abo, Bücherei, Geliehen oder Andere. Die Plattform (Kindle, Tolino …) steht beim E-Book unter „Ausgabe“; im Plan filtert „Kindle Unlimited“ deine KU-Bücher.',
      'Hörbücher und Bücher zum Lesen werden nie zusammengezählt: Minuten bleiben Minuten, Seiten bleiben Seiten.',
      'Im Plan zeigt der Monat unter den Hör-Zahlen eine eigene Zeile „📖 Lesen“. „Umplanen“ verteilt beide Spuren, jede mit ihrem Tempo – das Lesetempo misst die App aus dem Lesetagebuch (anfangs der eingestellte Wert). Über dem Plan stellst du unter „Filter“ Format, Status, Liste und Quelle ein, auch mehreres zugleich.',
      'Bei laufenden Büchern steht „fertig ca. …“ – geschätzt aus deinem Hör- bzw. Lesetempo.',
      'Statistik: Oben zwischen „Hören“, „Lesen“ und „Beides“ wechseln (mit Hören und Lesen startet sie auf „Beides“, deine Wahl wird gemerkt). „Beides“ rechnet Seiten über dein Lesetempo (Lese-Timer, sonst ca. 30 Seiten pro Stunde) in Lesezeit um: Hörzeit + Lesezeit = BuchZeit – mit Buchkalender und gestapelten Monats-Säulen. Erfolge: eigene Lese-Stufen nach gelesenen Seiten und Abzeichen in der Gruppe „Lesen“ (Seiten, Bücher, Tage in Folge). Unter Erfolge → Übersicht setzt du dir ein Jahresziel in Büchern (Challenge) oder startest eine Stapel-Quest mit eigenen, noch nicht begonnenen Büchern. In der Statistik gibt es beim Monat eine Monats-Collage.',
      'Monatsaufgaben für Hören, Lesen oder beides: Mehr → Erinnerungen & Extras → Erfolge → „Monatsaufgaben für“. Eine Änderung gilt ab dem nächsten Monat. Lese-Aufgaben sind z. B. ein Seitenziel, Lesetage oder ein Buch zu Ende lesen.',
      'Lese-Timer: In „Heute gelesen“ auf „⏱ Lese-Timer starten“ tippen. Unten läuft die Zeit mit; „Stopp“ fragt nach der Seite. Aus deinen Sitzungen misst die App dein Lesetempo in Seiten pro Stunde.',
      'Erinnerungen: Mehr → Erinnerungen & Extras → Erinnerungen einschalten – für Leihfrist, Spotify vor der Erneuerung, Audible-Guthaben und neue Bände gefolgter Reihen. Auf Android als installierte App auch bei geschlossener App, sonst beim Öffnen.',
      'Bücherei oder geliehen: Unter „Mehr“ erscheint „Rückgabe am“. „📅 In den Kalender“ speichert eine Kalender-Datei mit Erinnerung 2 Tage vorher. „Umplanen“ nimmt Leihbücher nach vorn, und im Plan steht ab 3 Tagen vorher ein Hinweis.',
      '„Habe ich das schon?“: Ab drei Buchstaben in der Suche zeigt ein Kasten, ob du den Titel schon gehört oder gelesen hast, ob er im Plan steht oder auf einer Liste.',
      'Reihen-Merker: Eine Notiz bei Band 1 („Wer war wer?“) erscheint oben, wenn du Band 2 öffnest.'
    ]
  },
  {
    t: 'Planen und Umplanen',
    k: 'Monate, Tempo, Pensum pro Tag und Vorsprung oder Rückstand.',
    go: {tab: 'plan', el: '#sd-umplanen'},
    s: [
      'Im blauen Kopf siehst du, wie viel in diesem Monat noch zu hören ist und wie viel das pro Tag bedeutet. ▾ klappt mehr auf; die Wahl gilt für alle Bereiche.',
      '☰ → „Umplanen“ verteilt offene Bücher ab heute neu – nach gemessenem Tempo, einem eigenen Wert pro Tag oder einem Zieldatum.',
      'Erst die Vorschau ansehen, dann übernehmen.'
    ],
    tip: [
      'Bücher mit „Fest in diesem Monat“ bleiben beim Umplanen, wo sie sind.',
      'In der Vorschau kannst du einen Abstand zwischen Bänden einer Reihe verlangen (1 oder 2 andere Bücher dazwischen) und Lücken aus der Merkliste füllen lassen.',
      'Mit ⋮⋮ ziehst du ein Buch an eine andere Stelle; mit ‹ › im aufgeklappten Kopf blätterst du durch die Monate.',
      '„AUD ✓“ bzw. „SPO ✓“ heißt: Das Buch ist schon vorhanden. Links steht das Cover (ausschaltbar unter Mehr → Erinnerungen & Extras → Darstellung).',
      'Ein Sammelband mit mehreren Büchern? Beim Import „Sammelband – aufteilen“ anhaken oder im Buch „Aufteilen“ tippen. Die Liste der Bücher mit Längen kannst du per Screenshot oder als Text übernehmen (z. B. von einer Webseite). Jedes Buch wird einzeln geplant, die Restzeit aus Audible verteilt die App automatisch.',
      'Hörgeschwindigkeit, Audible-Guthaben (auch eine Abo-Pause), Spotify-Stunden und den Tag, an dem sie sich erneuern, stellst du unter Mehr → Für dich bzw. Mehr → Abos ein.',
      '↶ oben macht die letzte Änderung rückgängig.'
    ]
  },
  {
    t: 'Merkliste',
    k: 'Bücher für irgendwann – ohne festen Monat.',
    go: {tab: 'wish'},
    s: [
      'Im Reiter 📋 Listen sammelst du in der 🔖 Merkliste Bücher, die du irgendwann hören möchtest.',
      'Die Reihenfolge änderst du mit ⋮⋮: Oben steht, was du am liebsten als Nächstes hörst.',
      '„Einplanen …“ holt ein Buch in einen Monat; im Buch selbst gibt es „Auf die Merkliste“. Unentschlossen? „🎲 Zufallsbuch“ würfelt ein offenes Buch aus.'
    ],
    tip: [
      'Suchen: Das Feld über der Liste findet Titel, Autor, Sprecher, Reihe und Genre – unter 📋 Listen in Merkliste, Wünschen und Bekommen (dort auch, von wem). Der Suchbegriff bleibt beim Wechseln stehen.',
      'Filter der Merkliste: Alle, 🎁 Wunsch, Gekauft, Noch nicht gekauft. Beim Suchen oder Filtern zeigt die Nummer weiter den echten Platz; Verschieben geht dann nicht.',
      'Findet die Suche im Plan nur etwas auf der Merkliste, steht oben „… Treffer auf der Merkliste ›“ – antippen springt dorthin.',
      'Merkliste-Bücher zählen nicht im Plan, in der Statistik, bei Guthaben und Kontingent und nicht bei den Erfolgen. In den Reihen zählen sie mit.',
      'Beim Import: unter „Neue Bücher einplanen“ „🔖 auf die Merkliste“ wählen.',
      'Viele Bücher auf einmal: unten in der Merkliste „Bücher aus dem Plan hierher verschieben“ – etwa alles ab einem bestimmten Monat.',
      'Beim Umplanen füllt „Lücken aus der Merkliste füllen“ freie Zeit ab 3 Stunden mit dem obersten passenden Buch.',
      'Zum Ausdrucken oder für Excel: Mehr → Daten & Sicherung → Ausgeben → „Merkliste“. Die Liste ist nach Reihen geordnet.'
    ]
  },
  {
    t: 'Wunschliste und Geschenke',
    k: 'Hörbuch-Wünsche sammeln, an die Familie schicken und sehen, wer dir was geschenkt hat.',
    go: {tab: 'wish', wm: 'gift'},
    s: [
      'Im Buch „🎁 Auf meiner Wunschliste“ anhaken – das geht bei jedem Buch, das du noch nicht hast, im Plan oder auf der Merkliste.',
      'Unter 📋 Listen → „🎁 Wünsche“ siehst du alle Wünsche.',
      '„Wunschliste teilen“: Beim ersten Mal fragt die App „Für wen ist die Liste?“. Jede Liste ist für eine Person oder Runde – auf ihr steht nur, was du einhakst. Die Reihenfolge änderst du mit ↑ ↓, „Teilen“ öffnet z. B. WhatsApp.',
      'Nach dem Teilen fragt die App „Liste verschickt?“. Mit „Ja“ merkt sie sich das Datum. Steht ein Buch schon auf einer verschickten Liste, zeigt sie ⚠ und fragt vor dem Teilen „Herausnehmen“ oder „Trotzdem teilen“ – so wird nichts doppelt geschenkt.',
      'Bekommen? Im Buch „🎁 Geschenkt bekommen“ tippen und auf Wunsch eintragen, von wem und wann. Das Buch gilt dann als vorhanden.',
      'Unter 📋 Listen → „💝 Bekommen“ siehst du alle Geschenke nach Personen, mit „Filter“ auch nach Jahr oder nur von einer Person. Ein Dankeschön als Bild und Text zum Teilen gibt es unter „💬 Danke“.',
      'Geschenktes Buch fertig gehört? Nach dem Abhaken fragt die App „Wie war’s?“. „Nachricht schreiben“ öffnet ein Bild mit Cover und Sternen und einen Text, den du noch ändern kannst – „Mir hat besonders gefallen“ kommt aus deinem Gedanken zum Buch.'
    ],
    tip: [
      'Im Danke-Fenster wählst du, wofür du dich bedankst: „Noch ohne Danke“, ein bestimmter Geschenktag oder einzelne Bücher per Häkchen. Die Anrede merkt sich die App je Person.',
      'Nach dem Teilen fragt die App „Danke gesagt?“ – mit „Ja“ merkt sie sich die Bücher, und beim nächsten Danke sind sie nicht mehr vorgewählt. Im Buch lässt sich „bedankt“ auch von Hand setzen oder zurücknehmen.',
      'Unter 📋 Listen → „💬 Danke“ siehst du je Person zuerst, wo noch ein Danke fehlt, dann „Wie war’s?“ mit den offenen Rückmeldungen, darunter zugeklappt das Erledigte. Im Fenster „Rückmeldung“ ist das gerade gehörte Buch gewählt; weitere nimmst du per Häkchen dazu. „Sterne zeigen“ nimmt die Sterne aus Bild und Text. Danach merkt sich die App das Datum. Die Erinnerung lässt sich unter Mehr → Erinnerungen & Extras → Darstellung abschalten.',
      'Beim Eintragen schlägt die App schon verwendete Namen vor; „christina“ wird so automatisch zu „Christina“. Name oder Datum später ändern: im Buch auf „ändern“ neben dem Geschenk tippen.',
      'Im Plan findet die Suche auch, wer dir ein Buch geschenkt hat. In der Tabelle (Mehr → Daten & Sicherung → Ausgeben) stehen die Spalten „Geschenk von“ und „Geschenkt am“.',
      '„Deine Listen“ zeigt alle Wunschlisten mit der Zahl der Wünsche, wann sie verschickt wurden und ob Bücher doppelt sind – antippen öffnet die Liste zum Ansehen und Teilen.',
      'Fehlen bei einem Wunsch Sprecher·in oder Länge, zeigt die App das beim Teilen an; antippen öffnet das Buch zum Ergänzen.',
      'Im Text stehen Sprecher·in, Länge und ein Suchlink zu Audible bzw. Spotify – so findet man genau deine Ausgabe. Der Hinweis „Bitte genau diese Ausgabe“ lässt sich abschalten.',
      'Die Reihenfolge fürs Teilen merkt sich die App; „Automatisch ordnen“ stellt die Grundordnung wieder her (erst Merkliste, dann nach Monat).',
      'Weitere Listen: beim Teilen oben „＋ Neue Liste …“ wählen. Neue Wünsche kommen auf keine Liste – im Teilen-Fenster stehen sie unter „Neu – noch auf keiner Liste“, „alle einhaken“ übernimmt sie auf einen Schlag.',
      'Zum Ausdrucken oder als Tabelle: Mehr → Daten & Sicherung → Ausgeben → „🎁 Wünsche“ und „Alle Wünsche“ oder eine Liste wählen – in ihrer Reihenfolge, auf Wunsch mit Covern.'
    ]
  },
  {
    t: 'Statistik und Hörkalender',
    k: 'Überblick, Verlauf, Verteilung und deine Hörtage.',
    go: {tab: 'stats'},
    s: [
      'Im Tab Statistik zwischen Überblick, Verlauf und Verteilung wechseln.',
      'Den Zeitraum wählen: Monat, Quartal, Jahr, Gesamt oder eigener Zeitraum.',
      'Im Hörkalender auf einen Tag tippen, um zu sehen, wie viel du gehört hast. Stimmt der Wert nicht, tippe auf „Korrigieren“ (letzte 60 Tage).',
      'Unter Verlauf auf eine Säule tippen: Dann stehen geplante und gehörte Stunden darunter, mit „Im Plan zeigen“ springst du zum Monat.',
      'Unter Verlauf zeigt „Hörtempo“ deine Buchstunden pro Tag über die letzten 12 Monate; unter Verteilung siehst du, an welchen Wochentagen du am meisten hörst.',
      'Unter Highlights stehen deine Bücher mit 4 und 5 Sternen samt deinen Gedanken – für ein Jahr auch als Bestenliste zum Teilen.',
      'Unter 🏅 Tiers ordnest du fertige Bücher, Sprecher, Autoren oder Reihen in eigene Tier-Listen ein – je Kriterium eine Liste (Gesamt, Spannung, Ende, Figuren, Sprecher, Cover, Reihen oder frei). Antippen und Reihe wählen oder ziehen; „Gesamt“ startet aus deinen Sternen. Unter „Bearbeiten“ benennst du die Reihen um (2 bis 7) und wählst Zeitraum (Monat, Jahr, letzte 12 Monate oder eigener), Reihe, Genre, Autor oder Tag; „Als Bild teilen“ macht ein Bild daraus. Im Buch-Fenster siehst du die Plätze eines Buchs, nach dem Abhaken bietet die Meldung „Einordnen“ an.'
    ],
    tip: [
      'Zum Monatsanfang gibt es einen Rückblick auf den Vormonat – auch als Bild zum Teilen.',
      '„Mit vorherigem Zeitraum vergleichen“ zeigt, ob du mehr oder weniger gehört hast.',
      'Ausgaben: Trägst du im Buch unter „Mehr“ einen Preis ein oder unter Mehr → Abos die Abo-Kosten, zeigt der Überblick „💶 Ausgaben“ für den Zeitraum – mit Durchschnitt pro fertigem Buch. Abos zählen nur bis zum aktuellen Monat, pausierte Audible-Monate nicht.',
      '„＋ Weitere Ausgaben“ (im Ausgaben-Kasten und unter Mehr → Abos): Nachkauf-Guthaben, Audible-Direktkäufe und andere Käufe mit Betrag und Datum eintragen. Gehört ein Kauf zu einem Buch, das schon einen Preis hat, zählt er nur einmal.',
      '„🛒 Gekauft“ bei einem Buch auf der Merkliste oder im Buch-Fenster: Audible mit Guthaben, Audible mit Geld oder woanders, mit Preis, Datum und Händler. Das Buch ist danach vorhanden, ↶ nimmt alles zurück. „Auswertung“ im Ausgaben-Kasten zeigt die Ausgaben je Monat, die Kosten pro gehörter Stunde und was ein Guthaben im Schnitt kostet.',
      'Der blaue Kasten rechnet mit deinem Tempo der letzten 14 oder 30 Tage. Gibt es dafür zu wenig Daten, nennt er keinen Termin.',
      '„🖼️ Als Bild teilen“ macht aus Monatsplan, Rückblicken und Statistik ein Bild als Story oder Quadrat, auf Wunsch mit QR-Code zur App. Notizen und eigene Listen sind nur mit Häkchen dabei. Im Plan steht der Knopf unter „Details“.'
    ]
  },
  {
    t: 'Reihen',
    k: 'Fortschritt jeder Reihe, gefiltert nach laufend, geplant, pausiert oder abgeschlossen.',
    go: {tab: 'series'},
    s: [
      'Beim Buch die Reihe mit Band eintragen, etwa „Tintenwelt 3“.',
      'Im Tab Reihen siehst du, wie weit du in jeder Reihe bist.',
      'Mit den Filtern Laufend, Geplant, Pausiert und Abgeschlossen behältst du den Überblick.'
    ],
    tip: [
      'Fehlt ein Band in deinem Plan, steht bei der Reihe „fehlt im Plan“. Bände auf der Merkliste gelten nicht als fehlend.',
      'Keine Lust mehr auf eine Reihe? In der Reihe „Pausieren“ oder „Beenden“ tippen – dann gibt es keine Hinweise mehr. Noch eingeplante Bände kannst du dabei auf die Merkliste schieben.',
      'Reihe folgen: In der Reihe „🔔 Folgen → Merkliste“ oder „→ Wunschliste“ wählen. Ein angekündigter Band (im Buch „Erscheint am“) kommt am Erscheinungstag von selbst dorthin. „＋ Nächster Band angekündigt“ legt ihn mit Reihe und Bandnummer an.',
      'Oben im Tab Reihen steht „Bald erscheint“ – mit 📅 für deinen Kalender. „📆 Alle anzeigen“ öffnet den Erscheinungskalender: alle kommenden Termine aus Plan, Merkliste und gefolgten Reihen nach Monaten, dazu, wo das Buch im Plan steht. Comic-Hefte aus League of Comic Geeks bringen ihr Erscheinungsdatum gleich mit.',
      'Nächsten Band suchen: In der Reihe auf „🔎 Band … im Katalog suchen“ tippen. BuchZeit fragt Google Books, Open Library und die Deutsche Nationalbibliothek – nur auf deinen Tipp, ohne KI. Passende Bände legst du auf die Merkliste oder eine Wunschliste; kommt der Band erst noch, steht er gleich unter „Bald erscheint“. Wann du zuletzt geprüft hast, merkt sich nur dieses Gerät.'
    ]
  },
  {
    t: 'Erfolge',
    k: 'Monats-Aufgaben, Joker, Abzeichen und Stufen.',
    go: {tab: 'ach'},
    rules: true,
    s: [
      'Zu Monatsbeginn wählst du deine dritte Aufgabe – je schwerer, desto bessere Joker-Chancen.',
      'Schaffst du alle drei Aufgaben, ziehst du einen Joker.',
      'Abzeichen und Stufen kommen mit jedem gehörten Buch von selbst.'
    ],
    tip: [
      'ⓘ an den Monats-Aufgaben zeigt die Spielregeln mit deinem persönlichen Stand.',
      'Keine Lust auf Aufgaben? In Mehr → Erinnerungen & Extras → Erfolge pausieren oder ganz ausschalten.'
    ]
  },
  {
    t: 'Ausgeben, Drucken und Excel',
    k: 'Plan, Merkliste und Wünsche als Liste oder Tabelle.',
    go: {tab: 'set', open: 'Ausgeben'},
    s: [
      'Mehr → Daten & Sicherung → Ausgeben: oben wählen, was ausgegeben wird – Plan, Merkliste, 🎁 Wünsche (bei mehreren Listen darunter die Liste) oder Alles.',
      '„Als Liste (Druck)“ speichert eine Seite zum Ausdrucken: im Browser öffnen, dann drucken oder als PDF speichern. Mit „Mit Covern“ stehen kleine Cover dabei.',
      '„Als Tabelle (Excel)“ speichert eine CSV-Datei. Die Spalte „Bereich“ sagt, ob ein Buch im Plan, auf der Merkliste oder auf einer Wunschliste steht; „Liste“ nennt die Wunschliste.',
      'In Excel bearbeiten, als CSV speichern und mit „Tabelle laden“ zurückholen.',
      'Umzug aus einer anderen App: In Goodreads, StoryGraph oder League of Comic Geeks die Bibliothek als CSV exportieren und hier mit „Tabelle laden“ öffnen. Die App erkennt das Format, zeigt „schon vorhanden · neu · geändert“ und übernimmt erst nach „Übernehmen“.'
    ],
    tip: [
      'Aus anderen Apps: Gelesene Bücher kommen in den Monat, in dem du sie beendet hast, „will ich lesen“ auf die Merkliste, Comic-Hefte mit späterem Erscheinungsdatum in den Erscheinungsmonat. Bei Büchern, die schon da sind, füllt die App nur leere Felder, setzt den Status nach vorn und übernimmt die Bewertung.',
      'Für Bücher zum Lesen hat die Tabelle eigene Spalten: Medium, Format, Übersetzer, Rückgabe, Seiten und „Bei Seite“. Die Spalte „Genre“ kommt in der gewählten Sprache und wird in jeder Sprache erkannt.',
      'Beim Laden zählt die Spalte „Bereich“: „Merkliste“ legt ein Buch auf die Merkliste, „Plan“ mit Jahr und Monat plant es ein.',
      'Bei „Wunsch“-Zeilen übernimmt die App Reihenfolge und Auswahl der genannten Wunschliste. Wünsche ohne Zeile sind in dieser Liste danach nicht mehr dabei; ein neuer Listenname legt eine neue Liste an, ein neuer Titel einen neuen Wunsch auf der Merkliste.',
      'Bei „Alles“ steht ein Buch, das auch ein Wunsch ist, zweimal in der Tabelle: einmal bei Plan bzw. Merkliste, einmal bei Wunsch.',
      'Ältere Tabellen ohne Spalte „Bereich“ lassen sich weiter laden. Tabellen auf Deutsch, Englisch und Russisch lassen sich alle laden.'
    ]
  },
  {
    t: 'Daten und Geräte',
    k: 'Auf dem Gerät, in deinem Google Drive, als Sicherung.',
    go: {tab: 'set', open: 'Speichern'},
    s: [
      'Ohne alles Weitere bleiben deine Daten nur auf diesem Gerät.',
      'Für Handy und Computer: Mehr → Daten & Sicherung → Speichern → „Mit Google Drive verbinden“, auf jedem Gerät einmal.',
      'Ab und zu Mehr → Daten & Sicherung → Sicherung → „Sicherung speichern“.',
      'Google gibt der App die Anmeldung nur für etwa eine Stunde. Danach fragt die App nicht von selbst nach, sondern sammelt deine Änderungen auf dem Gerät. Abgleichen: Mehr → Daten & Sicherung → Speichern → „Bei Google anmelden“ bzw. „Jetzt abgleichen“.',
      'Nach 48 Stunden oder 20 Änderungen ohne Sicherung erinnert ein Hinweis unten: „Jetzt abgleichen“ (mit Drive) oder „Sicherung speichern“. Ein Drive-Abgleich zählt als Sicherung. „Später“ erinnert erst nach 24 Stunden wieder.'
    ],
    tip: [
      'Die App sieht in deinem Drive nur ihren eigenen, versteckten Ordner. Ist Drive kurz gestört, versucht sie es später selbst noch einmal.',
      'Cover werden über Google Drive mit abgeglichen. In die Sicherung kommen sie nur mit dem Häkchen „Mit Covern“; eine reine Cover-Datei lädst du über „Sicherung laden“.',
      'Neu anfangen: Mehr → ganz unten „Zurücksetzen“ (Erfolge, Plan oder alles).',
      'Einstellungen finden: Mehr ist in sechs Bereiche geordnet (Für dich, Bücher holen, Daten & Sicherung, Abos, Erinnerungen & Extras, Hilfe); jeder zeigt eingeklappt den aktuellen Stand. Das Suchfeld oben, z. B. „Spotify“ oder „Backup“, öffnet direkt die passende Stelle.',
      'Plan, Merkliste oder Wünsche zum Ausdrucken oder für Excel: Mehr → Daten & Sicherung → Ausgeben.',
      'Hell oder dunkel und die Schriftgröße (90 bis 130 %): Mehr → oben → Darstellung. Die Wahl gilt nur auf diesem Gerät und steht nicht in der Sicherung. Bilder zum Teilen sehen immer gleich aus.',
      'Sprache: Mehr → ganz oben → Deutsch, English oder Русский. Beim ersten Start nimmt die App die Sprache deines Browsers. Tabellen aus „Ausgeben“ lassen sich in jeder dieser Sprachen wieder laden.'
    ]
  }
];
export function guideHTML() {
  const V = guideVars();
  return guideLoc()
    .map(
      (g, i: number) => `<details class="gd"><summary><b>${g.t}</b><span class="meta">${g.k}</span></summary>
    <span class="lbl">${t('ag.so')}</span><ol class="howto">${g.s.map((x: string) => `<li>${gfill(x, V)}</li>`).join('')}</ol>
    ${g.tip && g.tip.length ? `<span class="lbl">${t('ag.tipps')}</span><ul class="gtip">${g.tip.map((x: string) => `<li>${gfill(x, V)}</li>`).join('')}</ul>` : ''}
    ${g.rules ? `<details class="qrules"><summary>${t('ag.regeln')}</summary>${rulesBody()}</details>` : ''}
    <div class="acts"><button class="btn" data-ggo="${i}">${t('ag.zeigen')}</button></div></details>`
    )
    .join('');
}
export function renderGuide() {
  const b = $('#guide');
  if (b && b.dataset.ok !== sprache()) {
    b.innerHTML = guideHTML();
    b.dataset.ok = sprache();
  }
}
/* „Zeigen“: an die passende Stelle springen und sie kurz hervorheben */
export function guideGo(go: any) {
  V.tab = go.tab;
  if (go.wm) V.wmode = go.wm;
  if (go.ssub) setStatSub(go.ssub);
  setTab();
  render();
  setTimeout(() => {
    let el = null;
    if (go.open) {
      /* go.open nennt die deutsche Überschrift; in anderen Sprachen über ihren Schlüssel (data-i18n) finden */
      el = [...document.querySelectorAll('#vset details.setd')].find(d => {
        const st = d.querySelector('.st') as HTMLElement | null;
        if (!st) return false;
        const k = st.dataset.i18n as keyof typeof de | undefined;
        return st.textContent.trim() === go.open || (!!k && de[k] === go.open);
      });
      if (el) el.open = true;
    } else if (go.el) {
      if (go.el.startsWith('#sd-')) MENUE.oeffnen(); /* Ziel liegt im ☰ */
      el = $(go.el);
    }
    /* .38: Einstellungen liegen in Bereichen – die umgebenden Bereiche mit aufklappen */
    for (
      let p = el && el.parentElement && el.parentElement.closest('details');
      p;
      p = p.parentElement && p.parentElement.closest('details')
    )
      (p as HTMLDetailsElement).open = true;
    if (!el || el.classList.contains('hide')) {
      window.scrollTo({
        top: document.querySelector('nav.tabs').offsetTop,
        behavior: 'smooth'
      });
      if (!el) return;
    }
    if (!el.closest('#menul')) el.scrollIntoView({block: 'center', behavior: 'smooth'});
    el.classList.remove('gflash');
    void el.offsetWidth;
    el.classList.add('gflash');
    setTimeout(() => el.classList.remove('gflash'), 2200);
  }, 60);
}

export function init() {
  document.addEventListener('click', e => {
    const tg = e.target.closest('[data-ggo]');
    if (tg) {
      const g = GUIDE[+tg.dataset.ggo];
      if (g) {
        closeSheet2();
        guideGo(g.go);
      }
      return;
    }
    if (e.target.closest('[data-guide]')) {
      e.preventDefault();
      closeSheet2();
      guideGo({tab: 'set', open: 'Anleitung'});
    }
  });
  document.addEventListener(
    'toggle',
    e => {
      if (e.target.id === 'setguide' && e.target.open) renderGuide();
    },
    true
  );
}
anschliessen({rulesBody});
