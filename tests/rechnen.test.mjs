// Unit-Tests der Rechen-Bausteine ohne Browser (Etappe 10): node tests/rechnen.test.mjs
import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const js = f => import(path.join(here, '..', 'dist', 'js', f));
const {Planer, nachMedium} = await js('planer.js');
const ST = await js('statistik.js');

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

console.log(`${n - fail} von ${n} Rechen-Tests bestanden`);
if (fail) process.exit(1);
