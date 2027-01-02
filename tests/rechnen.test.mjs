// Unit-Tests der Rechen-Bausteine ohne Browser (Etappe 10): node tests/rechnen.test.mjs
import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const js = f => import(path.join(here, '..', 'dist', 'js', f));
const {Planer, PlanRechner, LeihfristZuerst, FILL_MIN, nachMedium} = await js('planer.js');
const ST = await js('statistik.js');
const W = await js('werte.js');
const PR = await js('profil.js');
const EV = await js('ereignisse.js');
const TS = await js('tempostrategie.js');
const VS = await js('vorschau.js');
const RE = await js('reihe.js');

let n = 0,
  fail = 0;
const test = (name, f) => {
  n++;
  try {
    f();
  } catch (e) {
    fail++;
    console.log('FAIL ', name, '\n     ', e.message);
  }
};

/* Regeln wie in der App: Rest = umfang − stand, Reihe/Band aus „Name 3“ */
const regeln = {
  rest: b => Math.max(0, (b.umfang || 0) - (b.stand || 0)),
  reihe: b => (b.series || '').replace(/\s*\d+$/, ''),
  band: b => {
    const m = (b.series || '').match(/(\d+)$/);
    return m ? +m[1] : NaN;
  }
};
const P = new Planer(regeln);
const bk = (id, umfang, o = {}) => ({id, umfang, stand: 0, status: 'open', order: 0, ...o});

/* ---------- Planer ---------- */
test('verteilen: Monat voll → nächster Monat; die Hälfte muss passen', () => {
  const q = [bk('a', 600), bk('b', 600), bk('c', 600)],
    r = P.verteilen(q, () => 1000, 10);
  assert.deepEqual(
    r.map(x => [x.b.id, x.k]),
    [
      ['a', 10],
      ['b', 10],
      ['c', 11]
    ]
  );
});
test('verteilen: im laufenden Monat muss die halbe Länge ganz hineinpassen', () => {
  const r = P.verteilen([bk('a', 900)], k => (k === 5 ? 400 : 1000), 5);
  assert.equal(r[0].k, 6);
});
test('verteilen: Monat ohne Platz wird übersprungen', () => {
  const r = P.verteilen([bk('a', 100)], k => (k === 1 ? 0 : 500), 1);
  assert.equal(r[0].k, 2);
});
test('reihenSortieren: Bände in Bandfolge, Plätze bleiben', () => {
  const q = [bk('m3', 1, {series: 'M 3'}), bk('x', 1), bk('m1', 1, {series: 'M 1'}), bk('m2', 1, {series: 'M 2'})];
  assert.deepEqual(
    P.reihenSortieren(q).map(b => b.id),
    ['m1', 'x', 'm2', 'm3']
  );
});
test('reihenSortieren: laufendes Buch bleibt, wo es ist', () => {
  const q = [bk('m2', 1, {series: 'M 2', status: 'run'}), bk('m1', 1, {series: 'M 1'})];
  assert.deepEqual(
    P.reihenSortieren(q).map(b => b.id),
    ['m2', 'm1']
  );
});
test('abstand: mindestens G andere Bücher zwischen Bänden', () => {
  const q = [bk('a1', 1, {series: 'A 1'}), bk('a2', 1, {series: 'A 2'}), bk('x', 1), bk('y', 1)],
    g = P.abstand(q, 2);
  assert.deepEqual(
    g.out.map(b => b.id),
    ['a1', 'x', 'y', 'a2']
  );
  assert.equal(g.miss, 0);
});
test('abstand: geht es nicht auf, kommt der Rest ans Ende und zählt als Fehlschlag', () => {
  const g = P.abstand([bk('a1', 1, {series: 'A 1'}), bk('a2', 1, {series: 'A 2'})], 1);
  assert.deepEqual(
    g.out.map(b => b.id),
    ['a1', 'a2']
  );
  assert.equal(g.miss, 1);
});
test('nachMedium: zwei Spuren, ohne Angabe Hören', () => {
  const s = nachMedium([bk('h', 1), bk('l', 1, {medium: 'lese'}), bk('h2', 1, {medium: 'hoer'})]);
  assert.deepEqual(
    s.hoer.map(b => b.id),
    ['h', 'h2']
  );
  assert.deepEqual(
    s.lese.map(b => b.id),
    ['l']
  );
});
test('spur: Lesen mit eigener Kapazität (Seiten)', () => {
  const r = P.spur([bk('l1', 300, {medium: 'lese'}), bk('l2', 300, {medium: 'lese'})], () => 400, 0);
  assert.deepEqual(
    r.res.map(x => x.k),
    [0, 1]
  );
});

/* ---------- Statistik ---------- */
const fertig = (id, umfang, done, o = {}) => ({id, umfang, stand: umfang, status: 'done', done, ...o});
const BOOKS = [
  fertig('a', 600, '2026-03-10', {start: '2026-03-01'}),
  fertig('b', 300, '2026-03-20', {start: '2026-03-20'}),
  fertig('c', 120, '2026-04-02', {start: '2026-03-31'}),
  fertig('l', 400, '2026-03-15', {start: '2026-03-01', medium: 'lese'}),
  {id: 'o', umfang: 500, status: 'open'}
];
const K = (y, m) => y * 12 + m - 1;
test('doneByMonth: Minuten auf die Tage verteilt, Bücher im Abschlussmonat', () => {
  const bm = ST.doneByMonth(BOOKS);
  assert.equal(bm[K(2026, 3)].n, 2);
  assert.equal(bm[K(2026, 4)].n, 1);
  assert.equal(bm[K(2026, 3)].min, 600 + 300 + 40);
  assert.equal(bm[K(2026, 4)].min, 80);
});
test('doneByMonth: Lesen getrennt, in Seiten', () => {
  const bm = ST.doneByMonth(BOOKS, 'lese');
  assert.deepEqual(Object.keys(bm).map(Number), [K(2026, 3)]);
  assert.equal(bm[K(2026, 3)].min, 400);
});
test('doneByMonth: ohne Beginn 90 je Tag rückwärts', () => {
  const bm = ST.doneByMonth([fertig('x', 180, '2026-05-01')]);
  assert.equal(bm[K(2026, 4)].min, 90);
  assert.equal(bm[K(2026, 5)].min, 90);
});
test('records: stärkster Monat, Quartal, längstes Buch je Medium', () => {
  const r = ST.records(BOOKS);
  assert.equal(r.month.k, K(2026, 3));
  assert.equal(r.quarter.n, 2); // März gehört zum 1. Quartal, April zum 2.
  assert.equal(r.longest.id, 'a');
  assert.equal(ST.records(BOOKS, 'lese').longest.id, 'l');
});
test('totalDone und buecherZahl', () => {
  assert.equal(ST.totalDone(BOOKS), 1020);
  assert.equal(ST.totalDone(BOOKS, 'lese'), 400);
  assert.deepEqual(ST.buecherZahl([...BOOKS, fertig('r', 10, '2026-03-01', {reOf: 'a'})]), {hoer: 3, lese: 1, alle: 4});
});

test('leseTempoAus: Seiten pro Tag ab dem ersten Eintrag', () => {
  const log = {'2026-12-01': 30, '2026-12-10': 40, '2026-12-14': 10};
  const t = ST.leseTempoAus(log, '2026-12-20');
  assert.equal(t.tage, 20);
  assert.equal(t.d, 4);
  assert.equal(t.gemessen, true);
});
test('leseTempoAus: zu wenige Tage → nicht gemessen; alte Einträge zählen nicht', () => {
  assert.equal(ST.leseTempoAus({'2026-12-15': 50}, '2026-12-20').gemessen, false);
  assert.equal(ST.leseTempoAus({'2025-01-01': 500}, '2026-12-20').tage, 0);
});

test('serieAus: Lesetage in Folge, aktuell bis gestern', () => {
  const log = {'2026-12-01': 5, '2026-12-02': 5, '2026-12-03': 5, '2026-12-10': 5, '2026-12-18': 5, '2026-12-19': 5};
  assert.deepEqual(ST.serieAus(log, '2026-12-20'), {aktuell: 2, beste: 3});
  assert.deepEqual(ST.serieAus({...log, '2026-12-20': 1}, '2026-12-20'), {aktuell: 3, beste: 3});
  assert.deepEqual(ST.serieAus({}, '2026-12-20'), {aktuell: 0, beste: 0});
});

/* ---------- Fachklasse Statistik (Etappe 22) ---------- */
{
  const B = [
    {id: 'a', status: 'done', done: '2027-01-10', start: '2027-01-01', umfang: 600, medium: 'hoer'},
    {id: 'b', status: 'done', done: '2027-01-20', umfang: 300, medium: 'lese'},
    {id: 'c', status: 'done', done: '2026-12-31', umfang: 60, medium: 'hoer'},
    {id: 'd', status: 'done', done: '2027-02-02', umfang: 60, medium: 'hoer', reOf: 'a'},
    {id: 'e', status: 'run', umfang: 60}
  ];
  const st = new ST.Statistik(B);
  test('Statistik.summe wie totalDone', () => assert.ok(st.summe() === ST.totalDone(B)));
  test('Statistik.monate wie doneByMonth', () =>
    assert.ok(JSON.stringify(st.monate('lese')) === JSON.stringify(ST.doneByMonth(B, 'lese'))));
  test('fertigImJahr ohne Wiederholung', () => assert.ok(st.fertigImJahr(2027).length === 2));
  test('fertigImJahr je Medium', () =>
    assert.ok(
      st
        .fertigImJahr(2027, 'lese')
        .map(b => b.id)
        .join() === 'b'
    ));
  test('fertigImMonat neueste zuerst', () =>
    assert.ok(
      st
        .fertigImMonat('2027-01')
        .map(b => b.id)
        .join() === 'b,a'
    ));
  const nt = ST.Statistik.neueTage(
    {'2027-01-01': 50, '2027-01-02': 10, '2026-01-01': 99},
    {'2027-01-02': 30},
    '2026-06-01',
    '2027-01-05'
  );
  test('neueTage: nur größer und im Bereich', () => assert.ok(nt.length === 1 && nt[0][0] === '2027-01-01'));
}

/* ---------- .46: PlanRechner (ganzer Plan und Lücken-Füllen in der Fachklasse) ---------- */
{
  const R = new PlanRechner(regeln, {offen: b => b.status !== 'done', monat: b => b.k});
  const B = [
    bk('fest', 300, {k: 11, pinned: true}),
    bk('neu', 600, {k: 12, order: 20}),
    bk('lauf', 600, {k: 11, status: 'run', order: 30}),
    bk('l2', 200, {k: 10, medium: 'lese', rueck: '2027-03-01'}),
    bk('l1', 200, {k: 10, medium: 'lese', rueck: '2027-01-15'}),
    bk('fertig', 600, {k: 9, status: 'done'})
  ];
  const p = R.plan(B, 10, m => (m === 'lese' ? 250 : 1000));
  test('plan: laufendes Buch zuerst, Festgehaltenes bleibt und nimmt Platz weg', () => {
    assert.deepEqual(
      p.resM.hoer.map(x => [x.b.id, x.k]),
      [
        ['lauf', 10],
        ['neu', 10]
      ]
    );
    assert.equal(p.kapazitaet('hoer')(11), 700);
  });
  test('plan: Leihbücher mit früherer Rückgabe zuerst', () =>
    assert.deepEqual(
      p.resM.lese.map(x => x.b.id),
      ['l1', 'l2']
    ));
  test('plan: Planende alt/neu und Verschiebungen', () => {
    assert.equal(p.endOld, 12);
    assert.equal(p.endNew, 11);
    assert.deepEqual(p.moved.map(m => m.b.id).sort(), ['l2', 'lauf', 'neu']);
  });
  test('luecken: füllt ab FILL_MIN frei, Kandidaten von oben, Regel darf/gelegt', () => {
    const W = [bk('w1', 400), bk('w2', 300), bk('w3', 100)],
      gelegt = [];
    const out = R.luecken([{b: B[1], k: 11}], k => (k === 11 ? 1000 : 500), 10, 12, {
      imPlan: B,
      kandidaten: W,
      darf: x => x.id !== 'w2',
      gelegt: (b, k) => gelegt.push(b.id + '@' + k)
    });
    assert.deepEqual(
      out.map(x => [x.b.id, x.k]),
      [
        ['w1', 11],
        ['w3', 12]
      ]
    );
    assert.deepEqual(gelegt, ['w1@11', 'w3@12']);
    assert.equal(FILL_MIN, 180);
  });
}

/* ---------- .46: Statistik – Zeitraum, Prognose, Säulen, Kennzahlen (ohne Bildschirmtexte) ---------- */
{
  const S2 = ST.Statistik;
  test('grenzen: Jahr, Quartal, Monat, alle, eigener Zeitraum (vertauscht)', () => {
    const M = [24300, 24310, 24320];
    assert.deepEqual(S2.grenzen({mode: 'year', k: 24310, from: null, to: null}, M), [24300, 24311]);
    assert.deepEqual(S2.grenzen({mode: 'quarter', k: 24310, from: null, to: null}, M), [24309, 24311]);
    assert.deepEqual(S2.grenzen({mode: 'month', k: 24310, from: null, to: null}, M), [24310, 24310]);
    assert.deepEqual(S2.grenzen({mode: 'all', k: 0, from: null, to: null}, M), [24300, 24320]);
    assert.deepEqual(S2.grenzen({mode: 'custom', k: 0, from: 24315, to: 24305}, M), [24305, 24315]);
  });
  test('prognose: alles, beginnt, vorbei, läuft mit Fertig-Datum', () => {
    const a = new Date(2027, 0, 1),
      e = new Date(2027, 0, 31);
    assert.equal(S2.prognose(100, 100, a, e, new Date(2027, 0, 5)).art, 'alles');
    const b = S2.prognose(310, 0, a, e, new Date(2026, 11, 1));
    assert.equal(b.art, 'beginnt');
    assert.equal(b.jeTag, 10);
    assert.equal(S2.prognose(300, 100, a, e, new Date(2027, 1, 2)).offen, 200);
    const l = S2.prognose(300, 100, a, e, new Date(2027, 0, 10));
    assert.equal(l.art, 'laeuft');
    assert.equal(l.tempo, 10);
    assert.equal(l.fertig.getDate(), 30);
  });
  const L = [
    {id: 'a', k: 1, p: 100, h: 100, status: 'done', r: 4, au: 'X'},
    {id: 'b', k: 1, p: 50, h: 0, status: 'open', r: 0, au: 'Y'},
    {id: 'c', k: 3, p: 200, h: 50, status: 'dnf', r: 0, au: 'X'},
    {id: 'd', k: 3, p: 10, h: 10, status: 'done', r: 5, au: ''}
  ];
  const st2 = new S2(L);
  test('saeulen: leere Monate fallen weg', () =>
    assert.deepEqual(
      st2.saeulen(
        0,
        5,
        x => x.k,
        x => x.p,
        x => x.h
      ),
      {
        step: 1,
        cols: [
          {k: 1, p: 150, h: 100},
          {k: 3, p: 210, h: 60}
        ]
      }
    ));
  test('kennzahlen: Summen, fertig, abgebrochen, Schnitt', () => {
    const z = st2.kennzahlen(
      x => x.p,
      x => x.h,
      x => x.r
    );
    assert.deepEqual([z.P, z.H, z.R, z.fertig.length, z.abgebrochen, z.schnitt], [360, 160, 200, 2, 1, 4.5]);
  });
  test('spitze: nach Menge, leerer Name bleibt leer (Text macht die Ansicht)', () =>
    assert.deepEqual(
      st2.spitze(
        x => x.au,
        x => x.p
      ),
      [
        ['X', 300],
        ['Y', 50],
        ['', 10]
      ]
    ));
}

/* ---------- OOP 1: Value Objects ---------- */
{
  const {Isbn, Fortschritt, MonatKey, Zeitraum, GeldBetrag} = W;
  test('Isbn: ISBN-13, ISBN-10 (mit X), UPC; Bindestriche weg; falsche Prüfziffer null', () => {
    assert.equal(Isbn.aus('978-3-16-148410-0').text, '9783161484100');
    assert.equal(Isbn.aus('978-3-16-148410-0').art, 'isbn13');
    assert.equal(Isbn.aus('0-8044-2957-x').art, 'isbn10');
    assert.equal(Isbn.aus('0-8044-2957-x').isbn13, '9780804429573');
    assert.equal(Isbn.aus('036000291452').art, 'upc');
    assert.equal(Isbn.aus('9783161484101'), null);
    assert.equal(Isbn.aus('12345'), null);
    assert.equal(Isbn.aus(undefined), null);
    assert.ok(Isbn.aus('080442957X').gleich(Isbn.aus('9780804429573')));
    assert.ok(Isbn.gueltig('9783161484100') && !Isbn.gueltig('036000291452'));
    assert.ok(Object.isFrozen(Isbn.aus('9783161484100')));
  });
  test('Fortschritt: begrenzt auf 0 … Länge, Prozent, Rest, fertig, ohne Länge bleibt der Stand', () => {
    const f = new Fortschritt(600, 900);
    assert.deepEqual([f.stand, f.rest, f.prozent, f.fertig], [600, 0, 100, true]);
    const g = new Fortschritt(600, 'x');
    assert.deepEqual([g.stand, g.rest, g.prozent], [0, 600, 0]);
    assert.equal(new Fortschritt(600, -5).stand, 0);
    assert.equal(new Fortschritt(0, 120).stand, 120);
    assert.equal(new Fortschritt(600, 0).mitProzent(25).stand, 150);
    assert.equal(new Fortschritt(600, 0).mitProzent(140).stand, 600);
    assert.equal(new Fortschritt(600, 0).mitRest(90).stand, 510);
    assert.equal(new Fortschritt(600, 0).mitRest(9999).stand, 0);
  });
  test('MonatKey und Zeitraum: Text hin und zurück, ungültiger Monat null, vertauscht wird gedreht', () => {
    const m = MonatKey.aus(2026, 12);
    assert.deepEqual([m.k, m.jahr, m.monat, m.text, m.plus(1).text], [24323, 2026, 12, '2026-12', '2027-01']);
    assert.equal(MonatKey.ausText('2026-13'), null);
    assert.equal(MonatKey.ausText('2026-1'), null);
    assert.equal(MonatKey.ausText('2027-01').k, 24324);
    const z = new Zeitraum(24330, 24320);
    assert.deepEqual([z.von, z.bis, z.laenge, z.enthaelt(24325), z.enthaelt(24331)], [24320, 24330, 11, true, false]);
    assert.deepEqual([z.davor.von, z.davor.bis], [24309, 24319]);
  });
  test('GeldBetrag: Texte → Cent, nie negativ, Feldtext', () => {
    assert.equal(GeldBetrag.ausText('12,99').cent, 1299);
    assert.equal(GeldBetrag.ausText('12.99 €').cent, 1299);
    assert.equal(GeldBetrag.ausText('€ 9').cent, 900);
    assert.equal(GeldBetrag.ausText('1.299,00').cent, 129900);
    assert.equal(GeldBetrag.ausText('abc').cent, 0);
    assert.equal(GeldBetrag.ausText('-5').cent, 0);
    assert.equal(new GeldBetrag(-3).cent, 0);
    assert.equal(new GeldBetrag(1299).feld, '12,99');
    assert.equal(new GeldBetrag(0).feld, '');
    assert.equal(new GeldBetrag(500).plus(new GeldBetrag(99)).cent, 599);
  });
}

/* ---------- OOP 2: AnsichtsProfil ---------- */
{
  const {AnsichtsProfil, GRUPPEN} = PR;
  test('Profil: ohne Wahl ist nur eine ganz neue App einfach; Alle zeigt alles', () => {
    const p = new AnsichtsProfil();
    assert.equal(p.einfach(true), true);
    assert.equal(p.einfach(false), false);
    p.wechseln('all', false, 5, '2026-12-29');
    assert.ok(GRUPPEN.every(g => p.hat(g, false)));
  });
  test('Profil: Benutzerdefiniert startet mit dem Sichtbaren, Gruppen schalten in fester Reihenfolge', () => {
    const p = new AnsichtsProfil();
    p.wechseln('simple', false, 1, '2026-12-01');
    assert.equal(p.wechseln('custom', false, 2, '2026-12-02'), true);
    assert.deepEqual(p.gruppen, []);
    p.gruppeSchalten('statistik', true, 3);
    p.gruppeSchalten('reihen', true, 4);
    assert.deepEqual(p.gruppen, ['reihen', 'statistik']);
    assert.equal(p.hat('reihen', false) && !p.hat('abos', false), true);
    assert.equal(p.seit, '2026-12-01');
    assert.deepEqual(p.json(), {ui: 'custom', uiF: ['reihen', 'statistik'], uiT: 4, uiAt: '2026-12-01'});
  });
  test('Profil: nach der Einrichtung ohne Wahl Einfach; Tage seit Einfach', () => {
    const p = new AnsichtsProfil();
    p.nachEinrichtung('2026-12-01');
    assert.equal(p.modus, 'simple');
    assert.equal(p.tageEinfach('2026-12-31'), 30);
    p.nachEinrichtung('2026-12-20');
    assert.equal(p.seit, '2026-12-01');
  });
}

/* ---------- OOP 3: typisierte Domänen-Events ---------- */
{
  const {EREIGNISSE, BuchAbgehaktEvent, BuchFertigEvent} = EV;
  test('Ereignisse: Zuhören je Klasse, unveränderliche Daten, Abmelden, Fehler stoppt andere nicht', () => {
    const l = [],
      weg1 = EREIGNISSE.an(BuchAbgehaktEvent, () => {
        throw new Error('x');
      }),
      weg2 = EREIGNISSE.an(BuchAbgehaktEvent, e => l.push([e.bookId, e.datum, e.medium])),
      weg3 = EREIGNISSE.an(BuchFertigEvent, e => l.push(['fertig', e.ids.join()]));
    const err = console.error;
    console.error = () => {};
    const e = new BuchAbgehaktEvent('a', '2026-12-29', 'lese');
    EREIGNISSE.melden(e);
    EREIGNISSE.melden(new BuchFertigEvent(['a', 'b'], '2026-12-29'));
    console.error = err;
    assert.deepEqual(l, [
      ['a', '2026-12-29', 'lese'],
      ['fertig', 'a,b']
    ]);
    assert.ok(Object.isFrozen(e));
    weg1();
    weg2();
    weg3();
    assert.equal(EREIGNISSE.anzahl(BuchAbgehaktEvent), 0);
  });
}

/* ---------- OOP 4: Strategien und Vorschau ---------- */
{
  const {GemessenesTempo, FesterWert, Zieldatum, TEMPO_STRATEGIEN} = TS;
  const K = {
    gemessen: {d: 60, measured: true},
    corr: 10,
    perDay: 30,
    speed: 1.5,
    goal: -1,
    planEnde: d => 24320 + Math.ceil(600 / d),
    planEndeAlt: () => 24330
  };
  test('Tempo-Strategien: gemessen mit Korrektur, fester Wert mit Geschwindigkeit, Ergebnis eingefroren', () => {
    const g = new GemessenesTempo().tempo(K);
    assert.deepEqual([g.art, Math.round(g.d), g.measured], ['meas', 66, true]);
    assert.ok(Object.isFrozen(g));
    assert.equal(new FesterWert().tempo(K).d, 45);
    assert.deepEqual(Object.keys(TEMPO_STRATEGIEN).sort(), ['goal', 'meas', 'own']);
  });
  test('Zieldatum: kleinstes Tempo fürs Ziel; ohne Ziel das alte Planende; unerreichbar → gemessen + fail', () => {
    const z = new Zieldatum().tempo({...K, goal: 24330});
    assert.ok(z.d >= 60 && z.d < 61 && !z.fail && z.goal === 24330);
    assert.equal(new Zieldatum().tempo(K).goal, 24330);
    const f = new Zieldatum().tempo({...K, goal: 24320});
    assert.deepEqual([f.fail, f.d], [true, 60]);
    assert.equal(Zieldatum.noetig(24320, K.planEnde), null);
  });
  test('Leihfrist zuerst: frühestes Rückgabedatum vorn, sonst Reihenfolge bleibt', () => {
    const L = [bk('a', 1), bk('b', 1, {rueck: '2027-02-01'}), bk('c', 1), bk('d', 1, {rueck: '2027-01-10'})];
    assert.deepEqual(
      new LeihfristZuerst().ordnen(L).map(b => b.id),
      ['d', 'b', 'a', 'c']
    );
  });
  test('Import-Vorschau: aus Plan und aus Zeilen gleich gezählt', () => {
    const v = VS.ImportVorschau.ausPlan({gleich: [1, 2], neu: [1], geaendert: []});
    assert.deepEqual([v.schonDa, v.neu, v.geaendert, v.etwasNeu, v.summe], [2, 1, 0, true, 3]);
    const z = VS.ImportVorschau.ausZeilen([
      {kind: 'same'},
      {kind: 'new'},
      {kind: 'upd'},
      {kind: 'col'},
      {kind: 'cred'}
    ]);
    assert.deepEqual([z.schonDa, z.neu, z.geaendert], [1, 1, 2]);
    assert.ok(Object.isFrozen(z) && !new VS.ImportVorschau(3, 0, 0).etwasNeu);
  });
}

/* ---------- OOP 5: Aggregat Reihe ---------- */
{
  const R = {
    schluessel: b => b.series.replace(/\s*\d+$/, ''),
    band: b => +((b.series.match(/(\d+)$/) || [])[1] || NaN),
    monat: b => b.k || 0,
    offen: b => b.status === 'open' || b.status === 'run',
    merk: b => !!b.wish,
    rest: b => (b.umfang || 0) - (b.stand || 0),
    falscheFolge: () => false,
    stand: k => (k === 'Pause' ? 'pause' : '')
  };
  const B = [
    bk('s3', 300, {series: 'Saga 3'}),
    bk('s1', 300, {series: 'Saga 1', status: 'done', done: '2026-11-01', stand: 300}),
    bk('s5', 300, {series: 'Saga 5', wish: true, status: 'open'}),
    bk('x', 300, {series: 'Allein 1'}),
    bk('p1', 300, {series: 'Pause 1'}),
    bk('p2', 300, {series: 'Pause 2'})
  ];
  const L = RE.Reihe.alle(B, R),
    saga = L.find(r => r.k === 'Saga');
  test('Reihe: nur ab zwei Bänden, Bandfolge, Lücken, nächster Band, Gruppe', () => {
    assert.deepEqual(L.map(r => r.k).sort(), ['Pause', 'Saga']);
    assert.deepEqual(
      saga.baende.map(b => b.id),
      ['s1', 's3', 's5']
    );
    assert.deepEqual(saga.luecken, [2, 4]);
    assert.equal(saga.naechster.id, 's3');
    assert.equal(saga.gruppe, 0);
    assert.equal(saga.zuletztFertig, '2026-11-01');
    assert.deepEqual(saga.naechsterBand(), {series: 'Saga 6', author: undefined, medium: undefined});
  });
  test('Reihe: pausiert → keine Lücken, kein nächster Band, Gruppe 2; unveränderliche Bände', () => {
    const p = L.find(r => r.k === 'Pause');
    assert.deepEqual([p.luecken, p.naechster, p.gruppe], [[], null, 2]);
    assert.ok(Object.isFrozen(p.baende));
  });
}

/* ---------- 2026.12.30.1: Heft-Code (Comic Geeks), Bildvorbereitung ---------- */
{
  const {HeftCode} = W;
  test('HeftCode: UPC, UPC mit Zusatz, ISBN, sonstiger Code; keine Ziffern → null', () => {
    assert.equal(HeftCode.aus('036000291452').art, 'upc');
    assert.equal(HeftCode.aus('03600029145200111').art, 'upc-zusatz');
    assert.equal(HeftCode.aus('03600029145201').art, 'upc-zusatz');
    assert.equal(HeftCode.aus('03600029145200111').upc, '036000291452');
    assert.equal(HeftCode.aus('978-3-453-31778-9').art, 'isbn');
    assert.equal(HeftCode.aus('76194134187500111').art, 'sonstig');
    assert.equal(HeftCode.aus('76194134187500111').geprueft, false);
    assert.equal(HeftCode.aus('abc'), null);
    assert.equal(HeftCode.aus('1234567'), null);
  });
}

/* 30.12.: Normalisierung der Treffer aus Open Library, Google Books und DNB */
{
  const {Treffer, DnbQuelle, QuellenKette} = await js('buchquellen.js');
  test('Treffer.normal: Titel, Person, Seiten, Jahr, ISBN, Cover', () => {
    assert.equal(
      Treffer.titel('Die Lügen des Locke Lamora : Band 1 - Roman / Scott Lynch'),
      'Die Lügen des Locke Lamora: Band 1 - Roman'
    );
    assert.equal(Treffer.titel('Der Astronaut', 'Roman'), 'Der Astronaut: Roman');
    assert.equal(Treffer.titel('Der Astronaut: Roman', 'Roman'), 'Der Astronaut: Roman');
    assert.equal(Treffer.person('Lynch, Scott [Verfasser]'), 'Scott Lynch');
    assert.equal(Treffer.person('Herrmann-Nytko, Ingrid [Übersetzer]'), 'Ingrid Herrmann-Nytko');
    assert.equal(Treffer.person('Martin Luther King, Jr.'), 'Martin Luther King, Jr.');
    assert.equal(Treffer.person('Andy Weir'), 'Andy Weir');
    assert.equal(Treffer.seiten('848 S.'), 848);
    assert.equal(Treffer.seiten('XII, 412 Seiten : Illustrationen'), 412);
    assert.equal(Treffer.seiten(512), 512);
    assert.equal(Treffer.seiten('ca. 20 cm'), 0);
    assert.equal(Treffer.jahr('Juni 2016'), '2016');
    assert.equal(Treffer.jahr('[2016]'), '2016');
    assert.equal(Treffer.jahr(''), '');
    assert.equal(Treffer.isbn('978-3-453-31778-9 : EUR 9.99 (DE)'), '9783453317789');
    assert.equal(Treffer.isbn('3-453-31778-5'), '9783453317789');
    assert.equal(Treffer.isbn('978-3-453-31778-0'), '');
    assert.equal(Treffer.isbn('036000291452'), '');
    assert.equal(
      Treffer.cover('http://books.google.com/books/content?id=x&edge=curl'),
      'https://books.google.com/books/content?id=x'
    );
    assert.equal(Treffer.cover('javascript:alert(1)'), '');
    assert.equal(Treffer.normal({title: ''}), null);
    assert.deepEqual(Treffer.normal({title: 'A', umfang: '100 S.'}, '9783453317789'), {
      title: 'A',
      author: '',
      umfang: 100,
      isbn: '9783453317789',
      cover: '',
      jahr: ''
    });
  });
  test('DNB SRU (oai_dc) lesen; leer → null; Fehlerarten der Kette', () => {
    const xml = `<numberOfRecords>1</numberOfRecords><dc:title>T &amp; U : Roman / X</dc:title>
      <dc:creator>Herrmann, Ina [Übersetzer]</dc:creator><dc:creator>Lynch, Scott [Verfasser]</dc:creator>
      <dc:date>2016</dc:date><dc:identifier xsi:type="tel:ISBN">978-3-453-31778-9 : EUR 9.99</dc:identifier><dc:format>848 S.</dc:format>`;
    const t = Treffer.normal(DnbQuelle.lesen(xml));
    assert.deepEqual(t, {
      title: 'T & U: Roman',
      author: 'Scott Lynch',
      umfang: 848,
      isbn: '9783453317789',
      cover: '',
      jahr: '2016'
    });
    assert.equal(DnbQuelle.lesen('<numberOfRecords>0</numberOfRecords>'), null);
    assert.equal(QuellenKette.fehler({name: 'AbortError'}), 'frist');
    assert.equal(QuellenKette.fehler(new Error('HTTP 503')), 'http 503');
    assert.equal(QuellenKette.fehler(new TypeError('Failed to fetch')), 'netz');
  });
}

/* 30.12.: Nächster Band – Stufe 1 (nur Katalog) */
{
  const NB = await js('naechsterband.js');
  const {ReihenAnfrage, BandErkennung, NaechsterBandSuche, DnbReihe, BandKandidat} = NB;
  const A = new ReihenAnfrage(
    'Die Sturmlicht-Chroniken',
    4,
    'Brandon Sanderson',
    'lese',
    'de',
    ['9783453317789'],
    ['Der Weg der Könige']
  );
  test('Bandnummer in DE/EN/RU-Mustern und „<Reihe> n“', () => {
    for (const [s, n] of [
      ['Band 4', 4],
      ['Bd. 4', 4],
      ['Teil 12', 12],
      ['Book 3', 3],
      ['Vol. 2', 2],
      ['(Stormlight Archive, #5)', 5],
      ['Книга 4', 4],
      ['Том 2', 2],
      ['4', 4],
      ['Roman', NaN],
      ['2024 Edition', NaN]
    ])
      assert.ok(Object.is(BandErkennung.nummer(s), n) || BandErkennung.nummer(s) === n, s);
    assert.equal(
      BandErkennung.nummer('Die Sturmlicht-Chroniken 4: Die Splitter der Macht', 'Die Sturmlicht-Chroniken'),
      4
    );
    assert.ok(isNaN(BandErkennung.nummer('Die Sturmlicht-Chroniken: Roman', 'Die Sturmlicht-Chroniken')));
  });
  test('Anfrage: Nachname, Sprache aus lang/ISBN', () => {
    assert.equal(A.nachname, 'Sanderson');
    assert.equal(new ReihenAnfrage('X', 2, 'Lynch, Scott', '', '', [], []).nachname, 'Lynch');
    assert.equal(ReihenAnfrage.spracheAus([{isbn: '9783453317789'}, {isbn: '9783453317789'}]), 'de');
    assert.equal(ReihenAnfrage.spracheAus([{lang: 'en'}, {lang: 'en'}, {}]), 'en');
    assert.equal(ReihenAnfrage.spracheAus([{isbn: '9780765326355'}]), 'en');
    assert.equal(ReihenAnfrage.spracheAus([{}, {}]), '');
  });
  test('Bewerten: passender Band, anderer Band, andere Reihe, schon vorhanden, falsche Sprache', () => {
    const gut = BandErkennung.bewerten(
      A,
      {
        title: 'Die Splitter der Macht',
        untertitel: 'Die Sturmlicht-Chroniken 4',
        author: 'Brandon Sanderson',
        isbn: '9783453272880',
        sprache: 'de',
        datum: '2027-03-15'
      },
      'google'
    );
    assert.ok(gut instanceof BandKandidat);
    assert.equal(gut.nummer, 4);
    assert.equal(gut.punkte, 8);
    assert.deepEqual([...gut.gruende], ['reihe', 'band', 'autor', 'sprache']);
    assert.equal(gut.erscheintNoch('2026-12-30'), true);
    assert.equal(
      BandErkennung.bewerten(A, {title: 'Die Sturmlicht-Chroniken 3', author: 'Brandon Sanderson'}, 'g'),
      null
    );
    assert.equal(BandErkennung.bewerten(A, {title: 'Mistborn 4', author: 'Brandon Sanderson'}, 'g'), null);
    assert.equal(
      BandErkennung.bewerten(
        A,
        {title: 'Der Weg der Könige', untertitel: 'Die Sturmlicht-Chroniken', author: 'Brandon Sanderson'},
        'g'
      ),
      null
    );
    assert.equal(
      BandErkennung.bewerten(A, {title: 'X', untertitel: 'Die Sturmlicht-Chroniken 4', isbn: '9783453317789'}, 'g'),
      null
    );
    const en = BandErkennung.bewerten(
      A,
      {title: 'Die Sturmlicht-Chroniken 4', author: 'Brandon Sanderson', sprache: 'en'},
      'g'
    );
    assert.ok(en.punkte < BandErkennung.MIN + 3);
    const ohne = BandErkennung.bewerten(
      A,
      {title: 'Die Sturmlicht-Chroniken: Sonderband', author: 'Brandon Sanderson'},
      'g'
    );
    assert.ok(isNaN(ohne.nummer) && ohne.punkte === 4);
  });
  test('Zusammenführen: Dubletten (ISBN), Cover ergänzt, nur ab Mindestpunkten, höchstens 5', () => {
    const k = (isbn, p, cover = '', q = 'g') =>
      new BandKandidat({title: 'T' + isbn, author: '', umfang: 0, isbn, cover, jahr: ''}, 4, '', 'de', q, p, []);
    const L = NaechsterBandSuche.zusammen([
      k('1', 8),
      k('1', 6, 'https://c/x.jpg', 'dnb'),
      k('2', 3),
      k('3', 5),
      k('4', 5),
      k('5', 5),
      k('6', 5),
      k('7', 5)
    ]);
    assert.equal(L.length, 5);
    assert.equal(L[0].treffer.isbn, '1');
    assert.equal(L[0].treffer.cover, 'https://c/x.jpg');
    assert.equal(L[0].quelle, 'g, dnb');
    assert.ok(!L.some(x => x.treffer.isbn === '2'));
  });
  test('DNB MARC21-xml: Teil-Titel, Reihe mit Band, Person, Jahr, Sprache', () => {
    const xml = `<records><record><recordData><record type="Bibliographic"><leader>00000nam</leader>
      <datafield tag="020" ind1=" " ind2=" "><subfield code="a">9783453272880</subfield></datafield>
      <datafield tag="041" ind1="1" ind2=" "><subfield code="a">ger</subfield></datafield>
      <datafield tag="100" ind1="1" ind2=" "><subfield code="a">Sanderson, Brandon</subfield></datafield>
      <datafield tag="245" ind1="1" ind2="0"><subfield code="a">Die Sturmlicht-Chroniken</subfield><subfield code="n">4</subfield><subfield code="p">Die Splitter der Macht</subfield></datafield>
      <datafield tag="264" ind1=" " ind2="1"><subfield code="c">2027</subfield></datafield>
      </record></recordData></record><record><recordData><record type="Bibliographic"><leader>00000nam</leader>
      <datafield tag="245" ind1="1" ind2="0"><subfield code="a">Anderes Buch</subfield></datafield></record></recordData></record></records>`;
    const R = DnbReihe.lesen(xml);
    assert.equal(R.length, 2);
    const k = BandErkennung.bewerten(A, R[0], 'dnb');
    assert.equal(k.treffer.title, 'Die Splitter der Macht');
    assert.equal(k.treffer.author, 'Brandon Sanderson');
    assert.equal(k.nummer, 4);
    assert.equal(k.treffer.jahr, '2027');
    assert.equal(k.sprache, 'de');
    assert.equal(BandErkennung.bewerten(A, R[1], 'dnb'), null);
  });
}

/* ki-mvp: KI-Hilfe (BYOK) – Key-Speicher, strenges JSON, Fehlerarten; ohne Netz und ohne echten Key */
{
  const {KiSchluessel, KiAntwort, KiFehler, KI_SCHEMA} = await js('kientwurf.js');
  const {KiBild, KI_MODELL} = await js('ki.js');
  const ablage = () => {
    const m = new Map();
    return {
      getItem: k => (m.has(k) ? m.get(k) : null),
      setItem: (k, v) => m.set(k, String(v)),
      removeItem: k => m.delete(k),
      m
    };
  };
  const BEISPIEL = 'TEST_nicht_echt_0123456789abcdef'; /* kein echter Key */
  test('KiSchluessel: Standard aus, Gerät oder Sitzung, Löschen, Form, maskiert', () => {
    const L = ablage(),
      S = ablage(),
      K = new KiSchluessel(L, S);
    assert.equal(K.an, false);
    assert.equal(K.bereit, false);
    assert.equal(K.setzen('zu kurz'), false);
    assert.equal(K.setzen('mit leer zeichen 0123456789abcdef'), false);
    assert.equal(K.setzen(BEISPIEL), true);
    assert.equal(L.m.get('buchzeit.kikey'), BEISPIEL);
    assert.equal(K.bereit, false);
    K.setzeAn(true);
    assert.equal(K.an || K.bereit, false); /* 30.9: erst mit bestätigtem Alter */
    K.setzeAlter(true);
    assert.equal(K.bereit, true);
    K.setzeAlter(false);
    assert.equal(K.stand, 'aus');
    K.setzeAlter(true);
    assert.equal(K.maskiert.endsWith('cdef') && !K.maskiert.includes('TEST'), true);
    assert.equal(K.setzen(BEISPIEL, true), true);
    assert.equal(L.m.has('buchzeit.kikey'), false);
    assert.equal(S.m.get('buchzeit.kikey'), BEISPIEL);
    assert.equal(K.nurSitzung, true);
    K.loeschen();
    assert.equal(K.key, '');
    assert.equal(L.m.has('buchzeit.kikey') || S.m.has('buchzeit.kikey'), false);
    K.setzeAn(false);
    assert.equal(L.m.has('buchzeit.ki'), false);
    /* Key-Formate (nur erfundene Platzhalter): AIza…, neuere AQ.…; getrimmt; Leerzeichen/Umbrüche/zu kurz/Nicht-ASCII nein */
    const FMT_AIZA = 'AIza' + 'TEST_nicht_echt_0123456789abcdefgh';
    const FMT_AQ = 'AQ.' + 'Ab8TEST_nicht_echt.0123456789-abc_def';
    for (const k of [FMT_AIZA, FMT_AQ, '  ' + FMT_AQ + '\n', BEISPIEL]) assert.equal(KiSchluessel.gueltig(k), true, k);
    for (const k of [
      '',
      '   ',
      'AQ.kurz',
      'AQ.Ab8 mit leer zeichen 0123456789',
      'AQ.Ab8\nZeile2_0123456789abcdef',
      'AQ.Äb8_nicht_ascii_0123456789',
      null
    ])
      assert.equal(KiSchluessel.gueltig(k), false, String(k));
    assert.equal(K.setzen('  ' + FMT_AQ + '\n'), true);
    assert.equal(L.m.get('buchzeit.kikey'), FMT_AQ); /* getrimmt gespeichert */
    K.loeschen();
    /* Statuszeile der Einstellungen: aus · ohneKey · sitzung · gespeichert */
    const Z = new KiSchluessel(ablage(), ablage());
    assert.equal(Z.stand, 'aus');
    Z.setzen(BEISPIEL);
    assert.equal(Z.stand, 'aus'); /* Key allein schaltet nichts ein */
    Z.setzeAlter(true);
    Z.setzeAn(true);
    assert.equal(Z.stand, 'gespeichert');
    Z.setzen(BEISPIEL, true);
    assert.equal(Z.stand, 'sitzung');
    Z.loeschen();
    assert.equal(Z.stand, 'ohneKey');
    const ohne = new KiSchluessel(null, null);
    assert.equal(ohne.setzen(BEISPIEL), false);
    assert.equal(ohne.key, '');
  });
  test('KiAntwort.lesen: strenges JSON, Normalisierung, Hinweise, kaputt/leer', () => {
    const r = KiAntwort.lesen(
      JSON.stringify({
        title: 'Die Lügen des Locke Lamora : Roman',
        author: 'Lynch, Scott',
        isbn: '978-3-453-31778-9',
        seiten: 848,
        reihe: 'Gentleman Bastard',
        band: 1,
        jahr: 2016,
        extra: 'weg'
      }),
      2026
    );
    assert.equal(r.ok, true);
    assert.deepEqual(r.daten, {
      title: 'Die Lügen des Locke Lamora: Roman',
      author: 'Scott Lynch',
      isbn: '9783453317789',
      seiten: 848,
      reihe: 'Gentleman Bastard',
      band: 1,
      jahr: 2016
    });
    assert.deepEqual(r.hinweise, []);
    const z = KiAntwort.lesen(
      '```json\n{"title":"X","author":null,"isbn":"978-3-453-31778-0","seiten":-3,"reihe":null,"band":null,"jahr":3000}\n```',
      2026
    );
    assert.equal(z.ok, true);
    assert.equal(z.daten.isbn, '');
    assert.equal(z.daten.seiten, null);
    assert.equal(z.daten.jahr, null);
    assert.deepEqual(z.hinweise, ['isbn', 'seiten', 'jahr']);
    assert.deepEqual(KiAntwort.lesen('kein json'), {ok: false, fehler: 'antwort'});
    assert.deepEqual(KiAntwort.lesen('[1,2]'), {ok: false, fehler: 'antwort'});
    assert.deepEqual(KiAntwort.lesen('{"title":null,"isbn":null}'), {ok: false, fehler: 'leer'});
    assert.equal(KiAntwort.lesen('{"title": 42}').ok, false);
    assert.equal(KiAntwort.lesen('{"title":"T","seiten":"300"}').daten.seiten, null);
  });
  test('KiAntwort.aus: Gemini-Hülle, blockiert, leer; Formular ohne Speichern', () => {
    const hull = t => ({candidates: [{finishReason: 'STOP', content: {parts: [{text: t}]}}]});
    assert.equal(
      KiAntwort.aus(
        hull(
          '{"title":"Der Astronaut","author":"Andy Weir","isbn":null,"seiten":512,"reihe":null,"band":null,"jahr":2014}'
        )
      ).ok,
      true
    );
    assert.deepEqual(KiAntwort.aus({promptFeedback: {blockReason: 'SAFETY'}}), {ok: false, fehler: 'blockiert'});
    assert.deepEqual(KiAntwort.aus({candidates: [{finishReason: 'SAFETY'}]}), {ok: false, fehler: 'blockiert'});
    assert.deepEqual(KiAntwort.aus({candidates: []}), {ok: false, fehler: 'leer'});
    assert.deepEqual(KiAntwort.aus(null), {ok: false, fehler: 'antwort'});
    assert.deepEqual(KiAntwort.aus(hull('')), {ok: false, fehler: 'leer'});
    const d = {title: 'T', author: 'A', isbn: '9783453317789', seiten: 300, reihe: 'R', band: 2, jahr: 2020};
    assert.deepEqual(KiAntwort.formular(d, 'lese'), {
      title: 'T',
      author: 'A',
      medium: 'lese',
      umfang: 300,
      isbn: '9783453317789',
      series: 'R 2'
    });
    assert.deepEqual(KiAntwort.formular(d, 'hoer'), {title: 'T', author: 'A', medium: 'hoer', series: 'R 2'});
    assert.deepEqual(KiAntwort.formular({...d, reihe: '', band: 3}, 'lese').series, undefined);
    assert.deepEqual(KI_SCHEMA.required.length, 7);
  });
  test('KiFehler: Status und Ausnahmen → Fehlerart; Bildgröße; Modell', () => {
    assert.equal(
      KiFehler.ausStatus(400, '{"error":{"status":"INVALID_ARGUMENT","details":[{"reason":"API_KEY_INVALID"}]}}').art,
      'key'
    );
    assert.equal(KiFehler.ausStatus(400, 'other').art, 'http');
    assert.equal(KiFehler.ausStatus(401).art, 'key');
    assert.equal(KiFehler.ausStatus(403).art, 'key');
    assert.equal(KiFehler.ausStatus(404).art, 'modell');
    assert.equal(KiFehler.ausStatus(429).art, 'limit');
    assert.equal(KiFehler.ausStatus(503).art, 'ueberlastet');
    assert.equal(KiFehler.aus({name: 'AbortError'}).art, 'frist');
    assert.equal(KiFehler.aus(new TypeError('Failed to fetch')).art, 'netz');
    assert.equal(KiFehler.text('limit'), 'ki.f.limit');
    assert.equal(KiFehler.text('irgendwas'), 'ki.f.http');
    assert.deepEqual(KiBild.masse(4000, 3000), {w: 1024, h: 768});
    assert.deepEqual(KiBild.masse(500, 800), {w: 500, h: 800});
    assert.equal(KI_MODELL, 'gemini-flash-lite-latest');
  });
}

/* ki-web-suche: Antwort der Web-Suche (Grounding) lesen – ohne Netz */
{
  const {KiWebAntwort, KiFehler, KI_WEB_PROMPT} = await js('kientwurf.js');
  const roh = (text, gm) => ({
    candidates: [{finishReason: 'STOP', content: {parts: [{text}]}, ...(gm ? {groundingMetadata: gm} : {})}]
  });
  const GM = {
    webSearchQueries: ['Sturmlicht 5'],
    searchEntryPoint: {
      renderedContent: '<style>.x{}</style><div class="x"><a href="https://www.google.com/search?q=a">a</a></div>'
    },
    groundingChunks: [
      {web: {uri: 'https://vertexaisearch.cloud.google.com/grounding-api-redirect/AAA', title: 'heyne.de'}},
      {web: {uri: 'https://vertexaisearch.cloud.google.com/grounding-api-redirect/AAA', title: 'doppelt'}},
      {web: {uri: 'javascript:alert(1)', title: 'böse'}},
      {web: {uri: 'http://unsicher.example/x', title: 'http'}},
      {retrievedContext: {uri: 'https://x'}},
      {web: {uri: 'https://brandonsanderson.com/x', title: ''}}
    ]
  };
  test('Web-Suche: JSON im Text (mit Zaun), Felder geprüft, Quellen nur aus groundingChunks', () => {
    const j = {
      titel: {original: 'Wind and Truth', de: 'Wind und Wahrheit'},
      reihe: {name: 'The Stormlight Archive', band: 5},
      status: 'erschienen',
      erscheinungsterminEn: '2024-12-06',
      erscheinungsterminDe: null,
      formate: {print: 'Hardcover', ebook: null, hoerbuch: 'Hörbuch in zwei Teilen'},
      hinweis: null
    };
    const r = KiWebAntwort.aus(
      roh('Hier ist das Ergebnis:\n```json\n' + JSON.stringify(j) + '\n```\nSiehe https://fremd.example', GM)
    );
    assert.equal(r.ok, true);
    assert.deepEqual(r.daten, {
      titelOriginal: 'Wind and Truth',
      titelDe: 'Wind und Wahrheit',
      reihe: 'The Stormlight Archive',
      band: '5',
      status: 'erschienen',
      terminEn: '2024-12-06',
      terminDe: '',
      formate: {print: 'Hardcover', ebook: '', hoerbuch: 'Hörbuch in zwei Teilen'},
      hinweis: ''
    });
    assert.deepEqual(r.quellen, [
      {titel: 'heyne.de', uri: 'https://vertexaisearch.cloud.google.com/grounding-api-redirect/AAA'},
      {titel: 'brandonsanderson.com', uri: 'https://brandonsanderson.com/x'}
    ]);
    assert.ok(!r.quellen.some(q => q.uri.includes('fremd.example'))); /* nie aus dem Fließtext */
    assert.ok(r.vorschlaege.startsWith('<style>'));
  });
  test('Web-Suche: Rohtext-Rückfall, ohne Quellen, blockiert/leer, Fehlertexte 429/503', () => {
    const f = KiWebAntwort.aus(roh('Leider kein JSON, aber: Band 5 erschien 2024.'));
    assert.equal(f.ok, true);
    assert.equal(f.daten, null);
    assert.equal(f.roh, 'Leider kein JSON, aber: Band 5 erschien 2024.');
    assert.deepEqual(f.quellen, []);
    assert.equal(f.vorschlaege, '');
    assert.equal(KiWebAntwort.aus(roh('{kaputt: ja')).daten, null);
    assert.equal(KiWebAntwort.aus(roh('{"titel": null, "status": null}')).daten, null);
    assert.equal(KiWebAntwort.daten({titel: 'Nur ein Titel'}).titelOriginal, 'Nur ein Titel');
    assert.deepEqual(KiWebAntwort.aus({candidates: [{finishReason: 'SAFETY'}]}), {ok: false, fehler: 'blockiert'});
    assert.deepEqual(KiWebAntwort.aus({candidates: []}), {ok: false, fehler: 'leer'});
    assert.equal(KiFehler.text(KiFehler.ausStatus(429).art, true), 'ki.f.limitWeb');
    assert.equal(KiFehler.text(KiFehler.ausStatus(429).art), 'ki.f.limit');
    assert.equal(KiFehler.text(KiFehler.ausStatus(503).art, true), 'ki.f.ueberlastet');
    const p = KI_WEB_PROMPT('Sturmlicht "5"', 'hoer', 'ru');
    assert.ok(
      p.includes('Sturmlicht  5 ') &&
        p.includes('audiobooks') &&
        p.includes('Russian') &&
        p.includes('"erscheinungsterminDe"')
    );
  });
}

/* ---------- Erscheinungskalender (hardcover-ideen, Teil 3) ---------- */
{
  const {Erscheinungskalender} = await js('erscheinungen.js');
  const B = (id, o = {}) => ({id, title: id, status: 'open', ...o});
  const L = [
    B('Spaeter', {rel: '2027-03-02', year: 2027, month: 1}),
    B('Merk', {rel: '2027-01-20', isWish: () => true}),
    B('Gleich B', {rel: '2027-01-05', year: 2027, month: 2}),
    B('Gleich A', {rel: '2027-01-05', year: 2027, month: 1}),
    B('Vorbei', {rel: '2026-12-01', year: 2026, month: 12}),
    B('Fertig', {rel: '2027-02-01', status: 'done'}),
    B('Wiederholung', {rel: '2027-02-01', reOf: 'x'}),
    B('Kaputt', {rel: '2027-13'}),
    B('Ohne gefolgt', {series: 'Saga 4', isWish: () => true}),
    B('Ohne fremd', {series: 'Andere 2', isWish: () => true}),
    B('Ohne Plan', {series: 'Saga 5', year: 2027, month: 4})
  ];
  const K = new Erscheinungskalender(L, b => (b.series || '').startsWith('Saga'));
  test('Kalender: Monate chronologisch, je Monat nach Tag, dann Titel; Vergangenes/Fertiges/Kaputtes fehlt', () => {
    const M = K.monate('2026-12-30');
    assert.deepEqual(
      M.map(m => m.monat),
      ['2027-01', '2027-03']
    );
    assert.deepEqual(
      M[0].eintraege.map(e => e.buch.id),
      ['Gleich A', 'Gleich B', 'Merk']
    );
  });
  test('Kalender: Einordnung in den Plan nur als Anzeige (Monat, Merkliste, zu früh eingeplant)', () => {
    const e = Object.fromEntries(
      K.monate('2026-12-30')
        .flatMap(m => m.eintraege)
        .map(x => [x.buch.id, x])
    );
    assert.deepEqual(e['Gleich A'].plan, {y: 2027, m: 1});
    assert.equal(e['Gleich A'].zuFrueh, false);
    assert.equal(e['Merk'].plan, null);
    assert.equal(e['Spaeter'].zuFrueh, true);
    assert.equal(L.find(b => b.id === 'Spaeter').month, 1); // Bücher bleiben unverändert
  });
  test('Kalender: ohne Termin nur Merkliste aus gefolgten Reihen, am Ende gebündelt', () => {
    assert.deepEqual(
      K.ohneTermin().map(e => e.buch.id),
      ['Ohne gefolgt']
    );
    assert.equal(K.ohneTermin()[0].termin, '');
    assert.equal(K.anzahl('2026-12-30'), 5);
    assert.equal(new Erscheinungskalender([]).anzahl('2026-12-30'), 0);
  });
}

/* ---------- Eigene Listen (hardcover-ideen, Teil 1b) ---------- */
{
  const {Listenverzeichnis, listenId} = await js('listen.js');
  let uhr = 1000;
  const jetzt = () => ++uhr;
  const buecher = () => [
    {id: 'a', tags: ['Urlaub', 'Favoriten']},
    {id: 'b', tags: ['urlaub']},
    {id: 'c'},
    {id: 'd', tags: ['Kurz unter 6 h']}
  ];
  test('Listen: Migration aus alten Tags – verlustfrei, ohne Duplikate (Groß/klein), idempotent', () => {
    const B = buecher(),
      ls = {},
      V = new Listenverzeichnis(ls, B, jetzt);
    const r1 = V.abgleichen();
    assert.equal(r1.neu, 3);
    assert.deepEqual(
      V.aktive().map(([, l]) => l.n),
      ['Urlaub', 'Favoriten', 'Kurz unter 6 h']
    );
    assert.deepEqual(B, buecher()); // Bücher unverändert
    const vor = JSON.stringify(Listenverzeichnis.json(ls));
    const r2 = V.abgleichen();
    assert.deepEqual([r2.neu, r2.buecher.length, r2.doppelt], [0, 0, 0]);
    assert.equal(JSON.stringify(Listenverzeichnis.json(ls)), vor);
    assert.deepEqual(
      V.buecherVon(listenId('Urlaub')).map(b => b.id),
      ['a', 'b']
    );
  });
  test('Listen: zwei Geräte migrieren unabhängig → gleiche IDs, nach dem Zusammenführen keine Duplikate', () => {
    const A = {},
      B = {};
    new Listenverzeichnis(A, buecher(), jetzt).abgleichen();
    new Listenverzeichnis(B, buecher().reverse(), jetzt).abgleichen();
    const M = Listenverzeichnis.zusammen(A, B);
    assert.equal(Object.keys(M).length, 3);
    assert.equal(new Listenverzeichnis(M, buecher(), jetzt).abgleichen().doppelt, 0);
  });
  test('Listen: Mehrfachzuordnung, umbenennen (Bücher folgen), doppelter Name abgelehnt, sortieren', () => {
    const B = buecher(),
      ls = {},
      V = new Listenverzeichnis(ls, B, jetzt);
    V.abgleichen();
    const so = V.anlegen('Sommer');
    assert.ok(V.zuordnen(B[2], so, true) && V.zuordnen(B[0], so, true));
    assert.equal(V.zuordnen(B[0], so, true), false);
    assert.deepEqual(B[0].tags, ['Urlaub', 'Favoriten', 'Sommer']);
    const u = listenId('Urlaub');
    assert.equal(V.umbenennen(u, 'favoriten'), 'doppelt');
    assert.deepEqual(
      V.umbenennen(u, 'Reise').map(b => b.id),
      ['a', 'b']
    );
    assert.deepEqual([B[0].tags, B[1].tags], [['Reise', 'Favoriten', 'Sommer'], ['Reise']]);
    assert.ok(V.verschieben(so, -1));
    assert.deepEqual(
      V.aktive().map(([, l]) => l.n),
      ['Reise', 'Favoriten', 'Sommer', 'Kurz unter 6 h']
    );
    assert.equal(V.verschieben(u, -1), false);
    assert.equal(V.abgleichen().neu, 0);
  });
  test('Listen: Löschen gewinnt – altes Gerät bringt den Tag zurück, die Liste lebt nicht wieder auf', () => {
    const ls = {},
      B = buecher(),
      V = new Listenverzeichnis(ls, B, jetzt);
    V.abgleichen();
    const u = listenId('Urlaub');
    assert.deepEqual(
      V.loeschen(u).map(b => b.id),
      ['a', 'b']
    );
    assert.deepEqual([B[0].tags, B[1].tags], [['Favoriten'], undefined]);
    // anderes Gerät: alter Stand (Liste aktiv, t = 0) und Bücher mit dem alten Tag
    const alt = {};
    new Listenverzeichnis(alt, buecher(), jetzt).abgleichen();
    const M = Listenverzeichnis.zusammen(Listenverzeichnis.json(ls), alt);
    const B2 = buecher(),
      V2 = new Listenverzeichnis(M, B2, jetzt);
    const r = V2.abgleichen();
    assert.deepEqual(
      r.buecher.map(b => b.id),
      ['a', 'b']
    );
    assert.equal(M[u].del, true);
    assert.ok(!V2.aktive().some(([, l]) => l.n.toLowerCase() === 'urlaub'));
    assert.deepEqual(V2.abgleichen(), {neu: 0, buecher: [], doppelt: 0}); // dauerhaft
    // bewusst neu anlegen holt sie zurück
    assert.equal(V2.anlegen('Urlaub'), u);
    assert.ok(!M[u].del);
    V2.zuordnen(B2[2], u, true);
    assert.equal(V2.abgleichen().buecher.length, 0);
  });
  test('Listen (Etappe 51): Umbenennung gewinnt, Nachzügler mit altem Namen wandern mit', () => {
    const A = {},
      BA = buecher(),
      VA = new Listenverzeichnis(A, BA, () => 50);
    VA.abgleichen();
    const u = listenId('Urlaub'),
      alt = Listenverzeichnis.json(A);
    VA.umbenennen(u, 'Reise');
    // anderes Gerät: alte Liste, ein neues Buch mit dem alten Namen – Reihenfolge des Zusammenführens egal
    for (const M of [
      Listenverzeichnis.zusammen(Listenverzeichnis.json(A), alt),
      Listenverzeichnis.zusammen(alt, Listenverzeichnis.json(A))
    ]) {
      const B = [...buecher(), {id: 'z', tags: ['URLAUB']}],
        V = new Listenverzeichnis(M, B, () => 60);
      V.abgleichen();
      assert.equal(M[u].n, 'Reise');
      assert.deepEqual(B.at(-1).tags, ['Reise']);
      assert.ok(!V.aktive().some(([, l]) => l.n === 'Urlaub'));
      assert.deepEqual(V.abgleichen(), {neu: 0, buecher: [], doppelt: 0});
      assert.equal(V.umbenannt().get('urlaub'), 'Reise');
      // bewusst neue Liste mit dem alten Namen: bleibt eigenständig
      const n = V.anlegen('Urlaub');
      assert.notEqual(n, u);
      V.zuordnen(B[3], n, true);
      assert.equal(V.abgleichen().buecher.length, 0);
      assert.ok(B[3].tags.includes('Urlaub'));
    }
  });
  test('Listen (Etappe 51): Löschen gewinnt unabhängig von der Zeit, bewusstes Neuanlegen danach holt zurück', () => {
    const u = listenId('Urlaub'),
      tot = {[u]: {n: 'Urlaub', p: 0, t: 10, del: true}},
      um = {[u]: {n: 'Reise', p: 0, t: 99, a: ['Urlaub']}};
    for (const M of [Listenverzeichnis.zusammen(tot, um), Listenverzeichnis.zusammen(um, tot)]) {
      assert.equal(M[u].del, true);
      const B = [
        {id: 'a', tags: ['Reise', 'X']},
        {id: 'b', tags: ['urlaub']}
      ];
      new Listenverzeichnis(M, B, () => 100).abgleichen();
      assert.deepEqual([B[0].tags, B[1].tags], [['X'], undefined]);
      assert.equal(Listenverzeichnis.zusammen(M, um)[u].del, true); // dauerhaft
    }
    const neu = Listenverzeichnis.aus(tot);
    new Listenverzeichnis(neu, [], () => 20).anlegen('Urlaub');
    for (const M of [Listenverzeichnis.zusammen(tot, neu), Listenverzeichnis.zusammen(neu, tot)]) assert.ok(!M[u].del);
    // erneut gelöscht: gewinnt wieder
    const weg = Listenverzeichnis.aus(Listenverzeichnis.json(neu));
    new Listenverzeichnis(weg, [], () => 30).loeschen(u);
    assert.equal(Listenverzeichnis.zusammen(neu, weg)[u].del, true);
  });
  test('Listen (Etappe 51): ein als Doppel gelöschter Name folgt der umbenannten Liste', () => {
    const L = Listenverzeichnis.aus({x1: {n: 'Neu', p: 0, t: 5}, x2: {n: 'neu', p: 1, t: 6}}),
      B = [{id: 'a', tags: ['Neu']}],
      V = new Listenverzeichnis(L, B, () => 70);
    V.abgleichen();
    V.umbenennen('x1', 'Später');
    B.push({id: 'b', tags: ['neu']});
    V.abgleichen();
    assert.deepEqual(
      B.map(b => b.tags),
      [['Später'], ['Später']]
    );
  });
  test('Listen: zwei Geräte legen dieselbe Liste neu an, Daten aus dem Speicher werden geprüft', () => {
    const ls = {x1: {n: 'Neu', p: 0, t: 5}, x2: {n: 'neu', p: 1, t: 6}, BÖSE: {n: 'x'}, y: {n: ''}};
    const L = Listenverzeichnis.aus(ls);
    assert.deepEqual(Object.keys(L), ['x1', 'x2']);
    const V = new Listenverzeichnis(L, [{id: 'a', tags: ['Neu']}], jetzt);
    assert.equal(V.abgleichen().doppelt, 1);
    assert.deepEqual(
      V.aktive().map(([k]) => k),
      ['x1']
    );
    assert.deepEqual(
      V.buecherVon('x1').map(b => b.id),
      ['a']
    );
  });
}

/* ---------- Eindrücke als freie Tags (hardcover-ideen, Teil 2b) ---------- */
{
  const {eindrAus, freieEindruecke} = await js('eindruecke.js'),
    {BuchFilter} = await js('buchfilter.js');
  const F = ['spannend', 'duester', 'gemuetlich'];
  test('Eindrücke: feste Schlüssel zuerst, freie Wörter gesäubert, ohne Doppelte, alte Daten unverändert', () => {
    assert.deepEqual(eindrAus(['duester', 'spannend'], F), ['spannend', 'duester']); // altes Format
    assert.deepEqual(eindrAus([' schnell  ', 'Schnell', 'duester', 'episch', '', 5, 'Spannend', 'x'.repeat(40)], F), [
      'duester',
      'schnell',
      'episch',
      'x'.repeat(24)
    ]);
    assert.deepEqual(eindrAus('quatsch', F), []);
    assert.equal(
      eindrAus(
        Array.from({length: 20}, (_, i) => 'w' + i),
        F
      ).length,
      10
    );
  });
  test('Eindrücke: Filter Eindruck × Format × Länge kombinierbar, freie Wörter häufigste zuerst', () => {
    const B = [
      {id: 'h1', medium: 'hoer', umfang: 300, eindr: ['spannend', 'schnell']},
      {id: 'h2', medium: 'hoer', umfang: 900, eindr: ['Schnell']},
      {id: 'l1', medium: 'lese', umfang: 200, fmt: 'ebook', eindr: ['ruhig', 'schnell']},
      {id: 'l2', medium: 'lese', umfang: 600, eindr: ['ruhig']},
      {id: 'x', medium: 'hoer', umfang: 0}
    ];
    const ids = a => B.filter(b => new BuchFilter({merkliste: () => false}, a).passt(b)).map(b => b.id);
    assert.deepEqual(ids({}), ['h1', 'h2', 'l1', 'l2', 'x']);
    assert.deepEqual(ids({ei: 'schnell'}), ['h1', 'h2', 'l1']);
    assert.deepEqual(ids({ei: 'schnell', laenge: 'kurz'}), ['h1', 'l1']);
    assert.deepEqual(ids({ei: 'schnell', format: 'hoer', laenge: 'lang'}), ['h2']);
    assert.deepEqual(ids({format: 'ebook'}), ['l1']);
    assert.deepEqual(ids({laenge: 'lang'}), ['h2', 'l2']);
    assert.equal(new BuchFilter({merkliste: () => false}).aktiv, false);
    assert.deepEqual(freieEindruecke(B, F), ['schnell', 'ruhig']);
  });
}

/* ---------- Etappe 52: BuchFilter, FehlendeAngaben, Auswahl ---------- */
{
  const {BuchFilter} = await js('buchfilter.js'),
    {FehlendeAngaben} = await js('fehlendeangaben.js'),
    {Auswahl} = await js('auswahl.js');
  const B = [
    {
      id: 'g',
      title: 'Gelesen',
      author: 'Ann Bo',
      status: 'done',
      done: '2026-02-03',
      year: 2025,
      genre: 'Krimi',
      tags: ['Sommer'],
      rating: 4,
      umfang: 300
    },
    {
      id: 'g2',
      title: 'Gelesen',
      author: 'Ann Bo',
      status: 'done',
      done: '2027-01-01',
      year: 2027,
      genre: 'krimi',
      reOf: 'g',
      umfang: 300
    },
    {id: 'l', title: 'Läuft', status: 'run', year: 2027, umfang: 0, medium: 'hoer'},
    {id: 'p', title: 'Pause', status: 'pause', year: 2027, umfang: 100, medium: 'lese'},
    {id: 'o', title: 'Offen', status: 'open', year: 2026, umfang: 0, medium: 'lese', pct: true},
    {id: 'm', title: 'Gemerkt', status: 'open', year: 2199, umfang: 0, medium: 'lese'},
    {id: 'x', title: 'Ab', status: 'dnf', done: '2026-05-05', year: 2024, umfang: 10}
  ];
  const fehl = new FehlendeAngaben(id => (id === 'g' ? 'echt' : id === 'l' ? 'platzhalter' : '')),
    regeln = {merkliste: b => b.year === 2199, fehlt: b => fehl.fuer(b)};
  const ids = a =>
    new BuchFilter(regeln, a)
      .anwenden(B)
      .map(b => b.id)
      .join(' ');
  test('BuchFilter: Status (offen umfasst laufend und pausiert, abgebrochen eigener), Jahr je Status, Wiederholungen einzeln', () => {
    assert.equal(ids({status: ['gelesen']}), 'g g2');
    assert.equal(ids({status: ['offen']}), 'l p o');
    assert.equal(ids({status: ['merkliste', 'abgebrochen']}), 'm x');
    assert.equal(ids({jahr: '2026'}), 'g o x');
    assert.equal(ids({jahr: '2199'}), '');
    assert.equal(ids({jahr: '2027', status: ['gelesen']}), 'g2');
    assert.equal(ids({genre: 'KRIMI', liste: 'sommer'}), 'g');
    assert.equal(ids({q: ' ann  b'}), 'g g2');
    assert.deepEqual(new BuchFilter(regeln).werte('jahr', B), ['2027', '2026']);
    assert.deepEqual(new BuchFilter(regeln).werte('genre', B), ['Krimi']);
  });
  test('BuchFilter: Chips einzeln entfernen, Status umschalten, leeren', () => {
    const f = new BuchFilter(regeln);
    assert.equal(f.aktiv, false);
    f.statusUmschalten('offen');
    f.statusUmschalten('gelesen');
    f.setzen('jahr', '2026');
    assert.deepEqual(f.aktive(), [
      {feld: 'status', wert: 'gelesen'},
      {feld: 'status', wert: 'offen'},
      {feld: 'jahr', wert: '2026'}
    ]);
    f.entfernen('status', 'offen');
    f.entfernen('jahr');
    assert.deepEqual(f.auswahl, {status: ['gelesen']});
    f.leeren();
    f.setzen('q', '  ');
    assert.equal(f.aktiv, false);
  });
  test('Fehlende Angaben: je Format, Prozent-Bücher, abgebrochene ohne Bewertung, Platzhalter zählt als fehlend', () => {
    const je = Object.fromEntries(B.map(b => [b.id, fehl.fuer(b).join(' ')]));
    assert.deepEqual(je, {
      g: '',
      g2: 'cover bewertung',
      l: 'dauer genre cover',
      p: 'genre cover',
      o: 'genre cover',
      m: 'seiten genre cover',
      x: 'genre cover'
    });
    assert.equal(fehl.platzhalter({id: 'l'}), true);
    assert.deepEqual(fehl.zaehlen(B), {je: {dauer: 1, seiten: 1, genre: 5, cover: 6, bewertung: 1}, buecher: 6});
    assert.equal(ids({fehlt: 'bewertung'}), 'g2');
    assert.equal(ids({fehlt: 'alle', status: ['gelesen']}), 'g2');
  });
  test('Auswahl: bleibt beim Filtern erhalten, alle sichtbaren an und aus', () => {
    const a = new Auswahl(['x']);
    assert.equal(a.alle(['a', 'b']), true);
    assert.deepEqual(a.ids, ['x', 'a', 'b']);
    assert.equal(a.alle(['a', 'b']), false);
    assert.deepEqual(a.ids, ['x']);
    a.umschalten('x');
    assert.equal(a.anzahl, 0);
    assert.equal(a.alleGewaehlt([]), false);
  });
}

/* Etappe 55: Kapitel/Track, Restzeit, Merkhilfe */
{
  const F = await import('../dist/js/fortschrittsfelder.js'),
    {DriveSchutz, KENNUNG} = await import('../dist/js/schutz.js');
  test('Fortschrittsfelder: nur Ausgefülltes, +1 Kapitel nur bei reiner Zahl', () => {
    assert.deepEqual(F.felderAus({trackFreitext: ' ', tracksGesamt: 0, trackPosition: 'x', merkhilfe: null}), {});
    assert.deepEqual(F.felderAus({trackFreitext: 12, tracksGesamt: '40', merkhilfe: ' Turm '}), {
      trackFreitext: '12',
      tracksGesamt: 40,
      merkhilfe: 'Turm'
    });
    assert.equal(F.naechsterTrack('12', 40), '13');
    assert.equal(F.naechsterTrack('40', 40), null);
    assert.equal(F.naechsterTrack('Kapitel 12', 40), null);
    assert.equal(F.naechsterTrack('', 40), null);
  });
  test('Restzeit: exakt, geschätzt aus der Kapitelzahl, unbekannt', () => {
    assert.deepEqual(F.restzeit({umfang: 600, stand: 200}), {art: 'exakt', minuten: 400});
    assert.deepEqual(F.restzeit({umfang: 0, stand: 20}), {art: 'unbekannt', minuten: 0});
    assert.deepEqual(F.restzeitAusTrack({umfang: 600, trackFreitext: '6', tracksGesamt: 10, trackPosition: 10}), {
      art: 'geschaetzt',
      minuten: 290
    });
    assert.equal(F.restzeitAusTrack({umfang: 600, trackFreitext: 'Turm', tracksGesamt: 10}).art, 'unbekannt');
    assert.equal(F.restzeitAusTrack({umfang: 600, trackFreitext: '11', tracksGesamt: 10}).art, 'unbekannt');
  });
  test('Drive-Schutz 3: ältere Version verliert weder Kapitel noch Merkhilfe', () => {
    assert.equal(KENNUNG, 5);
    const hier = {stand: 100, trackFreitext: '4', tracksGesamt: 9, merkhilfe: 'Turm'};
    assert.deepEqual(new DriveSchutz({k: 2}).buch({stand: 100}, hier, []), hier);
    /* dort weitergehört: das Kapitel passt nicht mehr */
    assert.deepEqual(new DriveSchutz({k: 2}).buch({stand: 150}, hier, []), {
      stand: 150,
      tracksGesamt: 9,
      merkhilfe: 'Turm'
    });
    /* gleiche Version: bewusst gelöscht bleibt gelöscht */
    assert.deepEqual(new DriveSchutz({k: 3}).buch({stand: 100}, hier, []), {stand: 100});
  });
}

/* Etappe 57: Kapitel und Zeiten aus Player-Screenshots */
{
  const {extrakt, FortschrittNormalisierer, PlausibilitaetsPruefer} = await import('../dist/js/screenshotextrakt.js'),
    fs = await import('node:fs'),
    bild = f => fs.readFileSync(new URL(`./fixtures/ocr/${f}.txt`, import.meta.url), 'utf8');
  test('ScreenshotExtrakt: echte Player-Texte und Schreibweisen', () => {
    assert.deepEqual(extrakt(bild('player-redrising-neu'), 848), {kapitel: 12, trackMinuten: 12, restMinuten: 848});
    assert.deepEqual(extrakt(bild('player-held'), 1446), {kapitel: 39, trackMinuten: 5, restMinuten: 1446});
    assert.deepEqual(extrakt(bild('player-narnia-2'), 1983), {kapitel: 3, trackMinuten: 7, restMinuten: 1983});
    assert.deepEqual(extrakt('Mein Buch\nTrack 5 von 40\n3:21 -2:10'), {kapitel: 5, tracksGesamt: 40, trackMinuten: 3});
    assert.deepEqual(extrakt('Глава 7 из 31\n1:02:10 -0:10'), {kapitel: 7, tracksGesamt: 31, trackMinuten: 62});
    /* keine Uhrzeit vom oberen Rand, keine Dauer als Kapitel */
    assert.deepEqual(extrakt('09:25\nKapitelliste\n5 Std. 2 Min.'), {});
    assert.equal(FortschrittNormalisierer.uhr('12:75'), null);
  });
  test('PlausibilitaetsPruefer: nur Hinweise', () => {
    const P = (e, b) => PlausibilitaetsPruefer.pruefen(e, b);
    assert.deepEqual(P({restMinuten: 500}, {umfang: 600, stand: 50}), []);
    assert.deepEqual(P({restMinuten: 700}, {umfang: 600, stand: 50}), ['restZuLang']);
    assert.deepEqual(P({restMinuten: 580}, {umfang: 600, stand: 50}), ['rueckwaerts']);
    assert.deepEqual(P({restMinuten: 10}, {umfang: 1200, stand: 50}), ['sprung']);
    assert.deepEqual(P({kapitel: 41, tracksGesamt: 40}, {umfang: 0, stand: 0}), ['kapitelZuHoch']);
  });
}

{
  const {AehnlichPruefer, gleicheReihe} = await js('aehnlich.js'),
    {berechneTempo, terminAus} = await js('tempofenster.js'),
    {buchungAus, buchungenZusammen, buchungsSumme, kaeufeZurueck} = await js('buchungen.js');
  const P = new AehnlichPruefer({
    reihe: b => (b.series || '').replace(/\s*\d+$/, ''),
    band: b => parseFloat(((b.series || '').match(/(\d+)$/) || [])[1]),
    nachname: a => (a || '').toLowerCase().split(' ').pop()
  });
  test('Ähnliche Bücher: deutsch/englisch über Titel und Band, sonst kein Fehlalarm', () => {
    const B = [
      {id: '1', title: 'Der Hobbit', author: 'J. R. R. Tolkien'},
      {id: '2', title: 'Der König von Narnia', author: 'C. S. Lewis', series: 'Die Chroniken von Narnia 2'},
      {id: '3', title: 'Scythe – Die Hüter des Todes', author: 'Neal Shusterman', series: 'Scythe 1'}
    ];
    const f = (title, author, series) => P.finde({title, author, series}, B);
    assert.equal(f('The Hobbit', 'JRR Tolkien').buch.id, '1');
    assert.equal(f('The Lion, the Witch and the Wardrobe', 'C. S. Lewis', 'The Chronicles of Narnia 2').art, 'band');
    assert.equal(f('Prince Caspian', 'C. S. Lewis', 'The Chronicles of Narnia 4'), null);
    assert.equal(f('The Hobbit', ''), null);
    assert.equal(f('Thunderhead', 'Neal Shusterman', 'Scythe 2'), null);
    assert.equal(f('The Hobbit', 'Anna Muster'), null);
    assert.ok(!gleicheReihe('Die Chroniken von Narnia', 'Die Sturmlicht-Chroniken'));
    const nr = (t, r) => parseFloat((t.match(/(\d+)/) || [])[1]);
    assert.equal(P.reiheAus('Scythe, Band 3', 'Neal Shusterman', B, nr), 'Scythe 3');
    assert.equal(P.reiheAus('Scythe', 'Neal Shusterman', B, nr), '');
  });
  test('Tempo-Fenster: über den Jahreswechsel, mit Kaltstart-Schutz', () => {
    const h = Date.UTC(2027, 0, 2) / 864e5,
      logs = Object.fromEntries(Array.from({length: 40}, (_, i) => [h - i, 60]));
    const f = berechneTempo(logs, h, {fensterTage: 30});
    assert.deepEqual([f.jeTag, f.tage, f.genug], [60, 30, true]);
    assert.equal(terminAus(f, 600, h), h + 10);
    const kurz = berechneTempo({[h]: 300, [h - 2]: 300}, h, {fensterTage: 30});
    assert.deepEqual([kurz.tage, kurz.genug, terminAus(kurz, 600, h)], [3, false, null]);
    assert.equal(berechneTempo({[h - 10]: 60}, h, {fensterTage: 14}).genug, false); // zu wenig Menge
    assert.equal(berechneTempo({}, h, {fensterTage: 14}).jeTag, 0);
    assert.equal(berechneTempo({[h + 1]: 999}, h, {fensterTage: 14}).summe, 0); // Zukunft zählt nicht
  });
  test('Weitere Ausgaben: Prüfung, Abgleich, keine Doppelzählung', () => {
    const a = {id: 'a', art: 'guthaben', d: '2026-12-30', c: 2495, n: 3, t: 1},
      b = {id: 'b', art: 'audible', d: '2027-01-02', c: 795, buch: 'x', t: 1};
    assert.equal(buchungAus({...a, c: 0}), null);
    assert.equal(buchungAus({...a, d: 'gestern'}), null);
    assert.equal(buchungAus({...a, art: 'abo'}), null);
    const L = buchungenZusammen([a, b], [{...a, c: 2000, t: 2}]);
    assert.equal(L.find(x => x.id === 'a').c, 2000);
    const weg = buchungenZusammen(L, [{id: 'a', t: 3, weg: true}]);
    assert.ok(buchungenZusammen(weg, [a]).find(x => x.id === 'a').weg, 'Gelöschtes kommt nicht zurück');
    const jan = 2027 * 12,
      s = buchungsSumme(L, jan, jan, () => false);
    assert.deepEqual([s.summe, s.jeArt.audible.n, s.jeArt.guthaben.n], [795, 1, 0]);
    const k = {id: 'k', art: 'eingeloest', d: '2027-01-02', c: 99, buch: 'y', kauf: true, t: 1};
    assert.equal(buchungAus(k).c, 0, 'Einlösen kostet nichts extra');
    const z = kaeufeZurueck([buchungAus(k), buchungAus(b)], () => false, 50);
    assert.deepEqual([z.guthaben, z.neu[0].weg, z.neu[1].weg, z.geaendert], [1, true, undefined, true]);
    assert.equal(kaeufeZurueck([buchungAus(k)], () => true, 50).geaendert, false);
    assert.equal(buchungsSumme([a], jan - 1, jan, () => false).jeArt.guthaben.s, 3);
    const d = buchungsSumme(L, jan - 1, jan, id => id === 'x');
    assert.deepEqual([d.summe, d.beimBuch], [2000, 1]);
  });
}

{
  const {CoverRaster} = await js('coverraster.js');
  test('CoverRaster: alles im Bild, Cover nie überlappend, Autor nur bei breiten Spalten', () => {
    for (let n = 0; n <= 20; n++)
      for (const text of [false, true]) {
        const r = new CoverRaster(n, text),
          m = Math.min(16, Math.max(1, n)),
          P = Array.from({length: m}, (_, i) => r.platz(i));
        for (const p of P) assert.ok(p.x + r.cover <= 1080 - 72 + 1, `rechts ${n}`);
        assert.ok(P[m - 1].y + r.cover + r.text <= r.hoehe - 110, `unten ${n} ${text}`);
        if (m > r.spalten) assert.ok(P[r.spalten].y >= P[0].y + r.cover + r.text);
        assert.equal(r.mitAutor, text && m <= 9);
        assert.ok(r.cover >= 160, `zu klein ${n}`);
      }
    assert.equal(new CoverRaster(7, false).hoehe, 1350);
  });
}

/* Etappe 64: Zeitraum der Tier-Listen, Genres über Sprachen hinweg */
{
  const Z = await js('tierzeitraum.js'),
    {TierListe} = await js('tierliste.js'),
    {DriveSchutz} = await js('schutz.js'),
    {BuchFilter} = await js('buchfilter.js');
  test('Tier-Zeitraum: Vorauswahl auch über den Jahreswechsel', () => {
    const F = w => Z.zeitraumFuer(w, '2027-01-02');
    assert.deepEqual(F('monat'), {von: '2027-01', bis: '2027-01'});
    assert.deepEqual(F('vormonat'), {von: '2026-12', bis: '2026-12'});
    assert.deepEqual(F('jahr'), {jahr: 2027});
    assert.deepEqual(F('vorjahr'), {jahr: 2026});
    assert.deepEqual(F('m12'), {von: '2026-02', bis: '2027-01'});
    assert.deepEqual(F('alles'), {});
    /* im Dezember sind die letzten 12 Monate das volle Jahr */
    assert.deepEqual(Z.zeitraumFuer('m12', '2026-12-31'), {jahr: 2026});
    assert.equal(Z.wahlVon({von: '2026-12', bis: '2026-12'}, '2027-01-02'), 'vormonat');
    assert.equal(Z.wahlVon({von: '2026-06'}, '2027-01-02'), 'eigen');
  });
  test('Tier-Zeitraum: prüft Eingaben, Grenzen zählen mit', () => {
    assert.deepEqual(Z.zeitraumAus({von: '2026-09', bis: '2026-06'}), {von: '2026-06', bis: '2026-09'});
    assert.deepEqual(Z.zeitraumAus({von: '2026-13', bis: 'x'}), {});
    assert.deepEqual(Z.zeitraumAus({von: '2026-01', bis: '2026-12'}), {jahr: 2026});
    const z = {von: '2026-06', bis: '2026-08'};
    assert.deepEqual(
      ['2026-05-31', '2026-06-01', '2026-08-31', '2026-09-01', ''].map(d => Z.imZeitraum(z, d)),
      [false, true, true, false, false]
    );
    assert.equal(Z.imZeitraum({}, ''), true);
    const L = new TierListe(new TierListe({filter: z}).json());
    assert.deepEqual(L.filter, z);
  });
  test('Drive-Schutz 5: ältere Version verliert den Zeitraum nicht', () => {
    const z = {von: '2026-06', bis: '2026-08'},
      lauf = (k, filter, weg) => {
        const T = {id: 'aaaa', filter, weg};
        new DriveSchutz({k}).tiers([T], new Map([['aaaa', {filter: z}]]));
        return T.filter;
      };
    assert.deepEqual(lauf(4, {genre: 'Fantasy'}), {genre: 'Fantasy', ...z});
    assert.deepEqual(lauf(4, {jahr: 2025}), {jahr: 2025}); /* dort bewusst ein Jahr gewählt */
    assert.deepEqual(lauf(4, {}, true), {});
    assert.deepEqual(lauf(5, {}), {}); /* gleiche Version: bewusst „Alles“ */
  });
  test('Genre: Filter und Tier-Liste vergleichen über Sprachen hinweg', () => {
    const wert = g => (/krimi|crime/i.test(g) ? 'gn.krimi' : g.toLowerCase()),
      B = [
        {id: 'a', title: 'A', genre: 'Krimi & Thriller', status: 'done'},
        {id: 'b', title: 'B', genre: 'Crime & thriller', status: 'done'},
        {id: 'c', title: 'C', genre: 'Romantasy', status: 'done'}
      ],
      F = new BuchFilter({merkliste: () => false, genre: wert}, {genre: 'Crime & thriller'});
    assert.deepEqual(F.werte('genre', B), ['Krimi & Thriller', 'Romantasy']);
    assert.deepEqual(
      F.anwenden(B).map(b => b.id),
      ['a', 'b']
    );
    const alt = TierListe.genreWert;
    TierListe.genreWert = wert;
    const L = new TierListe({filter: {genre: 'Krimi & Thriller'}});
    assert.deepEqual(
      B.filter(b => L.passt(b, () => '')).map(b => b.id),
      ['a', 'b']
    );
    TierListe.genreWert = alt;
  });
}

/* Etappe 65: Hell/Dunkel und Schriftgröße, nur auf dem Gerät */
{
  const {AnsichtsZustandSpeicher, SCHRIFTEN, THEMEN} = await js('ansichtszustand.js'),
    ablage = (start = null) => ({
      wert: start,
      lesen() {
        return this.wert;
      },
      schreiben(k, w) {
        this.wert = w;
        return true;
      },
      entfernen() {
        this.wert = null;
      }
    }),
    wurzel = () => ({
      dataset: {},
      fs: '',
      style: {
        setProperty(k, v) {
          this.w = v;
        },
        removeProperty() {
          delete this.w;
        }
      }
    });
  test('AnsichtsZustandSpeicher: Standard, merken, Standard hinterlässt nichts', () => {
    const a = ablage(),
      z = new AnsichtsZustandSpeicher(a);
    assert.deepEqual([z.thema, z.schrift, a.wert], ['system', 100, null]);
    z.setzen({thema: 'dark'});
    z.setzen({schrift: 130});
    assert.deepEqual(a.wert, {thema: 'dark', schrift: 130});
    assert.deepEqual([new AnsichtsZustandSpeicher(a).thema, new AnsichtsZustandSpeicher(a).schrift], ['dark', 130]);
    z.setzen({thema: 'system', schrift: 100});
    assert.equal(a.wert, null);
    assert.deepEqual([...THEMEN, ...SCHRIFTEN], ['system', 'light', 'dark', 90, 100, 115, 130]);
  });
  test('AnsichtsZustandSpeicher: Unbekanntes wird ignoriert', () => {
    const z = new AnsichtsZustandSpeicher(ablage({thema: 'rosa', schrift: 500}));
    assert.deepEqual([z.thema, z.schrift], ['system', 100]);
    z.setzen({thema: 'x', schrift: 99});
    assert.deepEqual([z.thema, z.schrift], ['system', 100]);
    assert.equal(new AnsichtsZustandSpeicher(ablage('kaputt')).schrift, 100);
  });
  test('AnsichtsZustandSpeicher: anwenden setzt und entfernt', () => {
    const z = new AnsichtsZustandSpeicher(ablage()),
      w = wurzel();
    z.setzen({thema: 'light', schrift: 115});
    z.anwenden(w);
    assert.deepEqual([w.dataset.theme, 'gross' in w.dataset, w.style.w], ['light', true, '1.15']);
    z.setzen({schrift: 90});
    z.anwenden(w);
    assert.deepEqual(['gross' in w.dataset, w.style.w], [false, '0.9']);
    z.setzen({thema: 'system', schrift: 100});
    z.anwenden(w);
    assert.deepEqual([w.dataset, w.style.w], [{}, undefined]);
  });
}

console.log(`${n - fail} von ${n} Rechen-Tests bestanden`);
if (fail) process.exit(1);
