// Tests der Screenshot-Auswertung ohne Browser: node tests/parser.test.mjs  (--update schreibt die Erwartungen neu)
// Die Texte in fixtures/ocr sind die Ausgabe der Texterkennung für echte Screenshots.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const P = await import(path.join(here, '..', 'dist', 'js', 'text.js'));

// Ein typischer Plan: laufendes Buch, Sammelbände (als „col:“-Einträge wie in der App)
const PLAN = [
  {
    id: 'h',
    title: 'Held aller Zeiten',
    author: 'Brandon Sanderson',
    series: 'Die Nebelgeborenen 3',
    umfang: 1800,
    stand: 400,
    status: 'run'
  },
  {
    id: 'rr1',
    title: 'Red Rising (Band 1)',
    author: 'Pierce Brown',
    narrator: 'Marco Sven Reinbold',
    umfang: 1005,
    stand: 100,
    status: 'run'
  },
  {
    id: 'rr2',
    title: 'Red Rising 2: Im Haus der Feinde',
    author: 'Pierce Brown',
    umfang: 1100,
    stand: 0,
    status: 'open'
  },
  {id: 'w1', title: 'Winnetou I', author: 'Karl May', series: 'Winnetou 1', umfang: 928, stand: 0, status: 'open'},
  {
    id: 'col:N',
    title: 'The Chronicles of Narnia Complete Audio Collection',
    author: 'C. S. Lewis',
    series: '',
    umfang: 2025,
    stand: 0,
    status: 'open'
  },
  {
    id: 'col:N',
    title: "The Magician's Nephew",
    author: 'C. S. Lewis',
    series: '',
    umfang: 236,
    stand: 236,
    status: 'open'
  },
  {
    id: 'col:N',
    title: 'The Lion, the Witch and the Wardrobe',
    author: 'C. S. Lewis',
    series: '',
    umfang: 262,
    stand: 0,
    status: 'run'
  }
];
const dir = path.join(here, 'fixtures', 'ocr'),
  expFile = path.join(here, 'fixtures', 'expected.json');
const got = {};
for (const f of fs
  .readdirSync(dir)
  .filter(f => f.endsWith('.txt'))
  .sort()) {
  const t = fs.readFileSync(path.join(dir, f), 'utf8');
  got[f] = f.startsWith('player-')
    ? P.parseStandText(t, PLAN)
    : f.startsWith('col-')
      ? P.parseColText(t)
      : P.parseBooksText(
          t,
          PLAN.filter(b => !/^col:/.test(b.id) || b.title.length > 30)
        );
}
// Feste Einzelfälle, die früher Fehler hatten
const must = [
  [
    'Player Narnia: Kapitel mit einem Titelwort',
    'player-narnia-3.txt',
    r => r.matchId === 'col:N' && r.remainingMin === 1744
  ],
  ['Player Narnia: abgeschnittenes Wort', 'player-narnia-2.txt', r => r.matchId === 'col:N' && r.remainingMin === 1983],
  ['Player Held aller Zeiten', 'player-held.txt', r => r.matchId === 'h'],
  [
    'Neuer Player ohne Buchtitel: über den Autor das laufende Buch',
    'player-redrising-neu.txt',
    r => r.matchId === 'rr1' && r.remainingMin === 848
  ],
  [
    'Detailseite Sherlock: zweizeiliger Titel, Autor ohne Einleitung',
    'detail-sherlock.txt',
    r =>
      r[0] &&
      /Definitive Collection$/.test(r[0].title) &&
      r[0].author === 'Arthur Conan Doyle' &&
      r[0].narrator === 'Stephen Fry'
  ],
  [
    'Gemini-Liste Sherlock: 9 Bücher mit Längen',
    'col-gemini-sherlock.txt',
    r => r.length === 9 && r.every(x => x.m > 200)
  ]
];
let fail = 0;
for (const [name, f, ok] of must) {
  let r = got[f];
  let pass = false;
  try {
    pass = !!ok(r);
  } catch (e) {}
  console.log((pass ? 'ok  ' : 'FAIL') + '  ' + name);
  if (!pass) {
    fail++;
    console.log('      ' + JSON.stringify(r).slice(0, 300));
  }
}
// Zusätzliche einfache Fälle
const cases = [
  [
    'Liste mit Uhrzeiten',
    P.parseColText('Winnetou I – 15:20\nWinnetou II – 14:05\nWinnetou III: 12h 30m')
      .map(x => x.t + '=' + x.m)
      .join('|'),
    'Winnetou I=920|Winnetou II=845|Winnetou III=750'
  ],
  ['Dauer 71h 57m', P.bzDur('Hörbuch · 71h 57m'), 4317],
  [
    'Spotify: Album und Hörbuch unterscheiden',
    P.parseBooksText(
      'Der Process\nAlbum • Franz Kafka\n6h 12m\nDie Verwandlung des Gregor\nHörbuch • Franz Kafka\n2h 40m\nSpotify',
      []
    ).map(x => [x.title, x.album === true ? 'Album' : x.album === false ? 'Hörbuch' : '?', x.author, x.app].join(':')),
    ['Der Process:Album:Franz Kafka:spotify', 'Die Verwandlung des Gregor:Hörbuch:Franz Kafka:spotify']
  ]
];
/* Englische und russische Oberflächen (Audible, Spotify) – nachgestellte Texte, keine echten Screenshots */
{
  const kurz = r =>
    r.map(x => [x.title, x.author, x.narrator, x.lengthMin, x.remainingMin, x.finished, x.album].join('|'));
  cases.push(
    [
      'EN Audible Bibliothek: By, h/m, Mini-Player unten',
      kurz(
        P.parseBooksText(
          '19:03 Wird vorgelesen\nListen Audiobooks Lists\n62 titles Grid Recent Select\nIm Haus der Feinde\nBy Pierce Brown\n20h 5min\nSturmklange\nBy Brandon Sanderson, Michael Siefener\n25h 40min\nRed Rising | Chapter 44\n2h 44m left\nHome Library Discover Profile',
          []
        )
      ),
      [
        'Im Haus der Feinde|Pierce Brown||1205||false|',
        'Sturmklange|Brandon Sanderson||1540||false|',
        'Red Rising||||164|false|'
      ]
    ],
    [
      'EN Audible Detailseite: BY / NARRATED BY, Audiobook · 26h 10m',
      kurz(
        P.parseBooksText(
          '19:03 Wird vorgelesen\nDer Name der Rose\nAudiobook · 26h 10m\nBY NARRATED BY\nUmberto Eco Gert Heidenreich\nView in Library',
          []
        )
      ),
      ['Der Name der Rose|Umberto Eco|Gert Heidenreich|1570||false|']
    ],
    [
      'EN Audible Wunschliste: Finished und Guthaben',
      [
        kurz(P.parseBooksText('Wish List\nDas Erbe der Elfen\nBy Andrzej Sapkowski\nFinished', [])),
        P.parseCredits('Wish List\nYou have 0 credits\nNext credit arrives on Jan 11, 2027.')
      ],
      [['Das Erbe der Elfen|Andrzej Sapkowski||||true|'], {n: 0, next: '2027-01-11'}]
    ],
    [
      'RU Spotify Albumseite: Альбом • 18 авг. 2008 г.',
      kurz(
        P.parseBooksText(
          'Oliver Twist (Originalfassung der\nlegendären Übersetzung\nCharles Dickens\nАльбом • 18 авг. 2008 г.\nKapitel 1.1 - Oliver Twist\nCharles Dickens',
          []
        )
      ),
      ['Oliver Twist|Charles Dickens||||false|true']
    ],
    [
      'RU Spotify Медиатека: Альбом « Автор, Плейлист und Исполнитель zählen nicht',
      kurz(
        P.parseBooksText(
          'Моя медиатека\nПлейлисты Альбомы Исполнители\nLieblingssongs\nПлейлист - Daniel\nOliver Twist\nАльбом « Charles Dickens\nBeyoncé\nИсполнитель\nГлавная Поиск Моя медиатека Создать',
          []
        )
      ),
      ['Oliver Twist|Charles Dickens||||false|true']
    ],
    ['RU Dauer 3 ч 9 мин', P.bzDur(P.bzUnify('Аудиокнига · 3 ч 9 мин')), 189],
    ['RU Restzeit „Осталось 4 ч 23 мин“', P.parseStandText('Осталось 4 ч 23 мин', []).remainingMin, 263],
    ['RU Titel kyrillisch erkannt', P.bzIsTitle('Мастер и Маргарита'), true],
    [
      'Audible-Player mit Verlagslogo als „Titel“: Sprecher im Bild entscheidet (Alltag 29.12.)',
      P.parseStandText(
        'Ende von 3 Kapiteln\nGelesen von\nMarco Sven Reinbold\n=)\nEHörveriac]\nKapitel 49\n= Clips & Notizen Titeldetails Horprotokoll\n11:53 49min 19s verbleibend -20:41\n1,00x B\nGeschwindigkeit Auto-Modus + Clip',
        [
          {
            id: 'rr',
            title: 'Red Rising (Band 1)',
            author: 'Pierce Brown',
            narrator: 'Marco Sven Reinbold',
            umfang: 1005,
            stand: 100,
            status: 'run'
          }
        ]
      ).matchId,
      'rr'
    ]
  );
}
/* Detailseite mit Player-Leiste: die Restzeit gehört zum Buch in der Leiste, nie einfach zum Buch der Detailseite */
{
  const B = [
    {id: 'r', title: 'Der Rhythmus des Krieges', status: 'open', umfang: 1935, stand: 0},
    {id: 's', title: 'Die Splitter der Macht', status: 'run', umfang: 1900, stand: 100}
  ];
  const D = m =>
    `Der Rhythmus des Krieges\nHörbuch · 32h 15m\nVON GESPROCHEN VON\nBrandon Sanderson Detlef Bierstedt\nAbspielen\n${m}\nStart Bibliothek Stöbern Profil`;
  const f = m => P.parseBooksText(D(m), B).map(x => [x.matchId, x.remainingMin ?? null]);
  cases.push(
    [
      'Detailseite + Player-Leiste anderes Buch',
      f('Die Splitter der Macht | Kapitel 1\n28 St. 39 M. verbleibend'),
      [
        ['r', null],
        ['s', 1719]
      ]
    ],
    [
      'Detailseite + Player-Leiste unlesbar: keine Zuordnung',
      f('iS | Kapitel 1\n28 St. 39 M. verbleibend'),
      [['r', null]]
    ],
    [
      'Detailseite + Player-Leiste gleiches Buch',
      f('Der Rhythmus des Krieges | Kapitel 3\n28 St. 39 M. verbleibend'),
      [['r', 1719]]
    ]
  );
}
/* Mehrere Screenshots auf einmal: keiner darf die anderen verdrängen (eine Detailseite war dabei) */
{
  const libs = fs
    .readdirSync(dir)
    .filter(f => f.startsWith('lib-'))
    .sort()
    .map(f => fs.readFileSync(path.join(dir, f), 'utf8'));
  const einzeln = new Set(libs.flatMap(t => P.parseBooksText(t, []).map(x => P.bzNorm(x.title))));
  const zusammen = P.parseBooksParts(libs, []).map(x => P.bzNorm(x.title));
  cases.push([
    `${libs.length} Screenshots zusammen: alle Bücher, keins doppelt`,
    [zusammen.length, new Set(zusammen).size, [...einzeln].every(t => zusammen.includes(t))],
    [einzeln.size, einzeln.size, true]
  ]);
}
for (const [name, a, b] of cases) {
  const pass = JSON.stringify(a) === JSON.stringify(b);
  console.log((pass ? 'ok  ' : 'FAIL') + '  ' + name);
  if (!pass) {
    fail++;
    console.log('      ' + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b));
  }
}
// Alle übrigen Screenshots dürfen sich nicht unbemerkt ändern
if (process.argv.includes('--update')) {
  fs.writeFileSync(expFile, JSON.stringify(got, null, 1));
  console.log('Erwartungen neu geschrieben');
} else {
  const exp = JSON.parse(fs.readFileSync(expFile, 'utf8'));
  for (const f of Object.keys(got)) {
    const pass = JSON.stringify(got[f]) === JSON.stringify(exp[f]);
    if (!pass) {
      fail++;
      console.log(
        'FAIL  unverändert: ' +
          f +
          '\n      erwartet ' +
          JSON.stringify(exp[f]).slice(0, 200) +
          '\n      erhalten ' +
          JSON.stringify(got[f]).slice(0, 200)
      );
    }
  }
  console.log(`ok    ${Object.keys(got).length} Screenshots unverändert ausgewertet`);
}
process.exit(fail ? 1 : 0);
