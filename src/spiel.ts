import type {Buchartig} from './typen.js';
import {locale} from './sprache.js';
import type {Book} from './modell.js';
/* BuchZeit – spiel: Hörer-Stufen, Abzeichen, Mammut-Reihen, Erfolge-Tab */
import {isWish, simple} from './grundlagen.js';
import {V} from './zustand.js';
import {Ansicht} from './ansicht.js';
import {$, DEMO, S, esc, hm, kOf, persist, serKey, store, today} from './grundlagen.js';
import {saveLocal, schedule} from './speichern.js';
import {ask, toast} from './fenster.js';
import {render} from './ansichten.js';
import {setTab} from './bearbeiten.js';
import {weekInfo} from './erfolge.js';
import {serieAus, totalDone} from './statistik.js';
import {splitNar} from './reihen.js';
import {qHist, questEvents, questHTML, questPopup, questTeaser, setPause} from './aufgaben.js';
/** Stufen: ab Stunden, Name */
export const LEVELS: [number, string][] = [
  [0, 'Neugieriger Zuhörer'],
  [25, 'Gelegenheitshörer'],
  [50, 'Kapitelsammler'],
  [100, 'Kopfhörer-Stammgast'],
  [200, 'Geschichtenfreund'],
  [350, 'Bücherwurm'],
  [500, 'Geschichtensammler'],
  [750, 'Weltenbummler'],
  [1000, 'Sagenkenner'],
  [1500, 'Chronist'],
  [2000, 'Weltenwanderer'],
  [3000, 'Bibliothekar'],
  [4000, 'Hüter der Geschichten'],
  [5000, 'Meister der Epen'],
  [6500, 'Legende']
];
export const MAMMUT_MIN = 100 * 60;
/* Stufen (Etappe 9): Leiter aus [ab Stunden, Name]; von(h) sagt, wo man steht */
export class Stufen {
  leiter: [number, string][];
  constructor(leiter: [number, string][]) {
    this.leiter = leiter;
  }
  get anzahl() {
    return this.leiter.length;
  }
  /** Stand bei h Stunden: Nummer, Name, Grenzen, nächste Stufe, Anteil bis dahin @param h */
  von(h: number) {
    const L = this.leiter;
    let i = 0;
    for (let j = 0; j < L.length; j++) if (h >= L[j][0]) i = j;
    const nx = L[i + 1];
    return {
      n: i + 1,
      name: L[i][1],
      from: L[i][0],
      to: nx ? nx[0] : null,
      nextName: nx ? nx[1] : null,
      p: nx ? (h - L[i][0]) / (nx[0] - L[i][0]) : 1
    };
  }
}
export const STUFEN = new Stufen(LEVELS);
/** Lese-Stufen (Etappe 14b): ab gelesenen Seiten */
export const LESE_LEVELS: [number, string][] = [
  [0, 'Erste Seiten'],
  [1000, 'Seitenwender'],
  [2500, 'Leseratte'],
  [5000, 'Kapitelfresser'],
  [10000, 'Bücherstapler'],
  [20000, 'Vielleser'],
  [35000, 'Bibliotheksgast'],
  [50000, 'Seitenmeister'],
  [75000, 'Weltenleser'],
  [100000, 'Lesechampion'],
  [150000, 'Buchgelehrter'],
  [250000, 'Lese-Legende']
];
export const LESE_STUFEN = new Stufen(LESE_LEVELS);
/** gelesene Seiten (fertige Bücher zum Lesen) */
export const seitenGelesen = () => totalDone(S.books, 'lese');
export const hatLesen = () => S.books.some(b => b.medium === 'lese');
export const levelOf = (h: number) => STUFEN.von(h);
export const fmtN = (n: number) => n.toLocaleString(locale());
/* Reihen mit Stunden (ohne Wiederholungen) */
export function seriesHours() {
  const o: Record<string, any> = {};
  for (const b of S.books) {
    if (b.reOf || !b.series || isWish(b)) continue;
    const k = serKey(b);
    if (!k) continue;
    const x = o[k] || (o[k] = {k, total: 0, done: 0, n: 0, nd: 0});
    x.n++;
    x.total += b.umfang || 0;
    if (b.status === 'done') {
      x.nd++;
      x.done += b.umfang || 0;
    }
  }
  return Object.values(o).filter(x => x.n > 1);
}
export const qOfDone = (b: Book) => {
  const [y, m] = b.done.split('-').map(Number);
  return y * 4 + Math.floor((m - 1) / 3);
};
/* Abzeichen (Etappe 9): Kennung, Kategorie, Name, Beschreibung, erreicht, Anteil 0–1, Text zum Fortschritt.
   Kurze Felder (id, cat, t, x, ok, p, pt) bleiben, weil Anzeige und gespeicherter Stand sie nutzen. */
export class Abzeichen {
  id: string;
  cat: string;
  t: string;
  x: string;
  ok: boolean;
  p: number;
  pt: string;
  constructor(id: string, cat: string, t: string, x: string, ok: any, p: number, pt?: string) {
    this.id = id;
    this.cat = cat;
    this.t = t;
    this.x = x;
    this.ok = !!ok;
    this.p = Math.max(0, Math.min(1, p || 0));
    this.pt = pt || '';
  }
  get name() {
    return this.t;
  }
  get kategorie() {
    return this.cat;
  }
  get erreicht() {
    return this.ok;
  }
  /* bald erreichbar: angefangen, aber noch nicht geschafft (ohne Aufgaben-Abzeichen) */
  get nah() {
    return !this.ok && this.p > 0 && !/^qs|^qm/.test(this.id);
  }
}
/* Alle Abzeichen mit Stand */
export function achAll() {
  const done = S.books.filter(b => b.status === 'done'),
    h = totalDone(S.books) / 60,
    nb = done.length,
    A: Abzeichen[] = [];

  const add: (id: string, cat: string, t: string, x: string, ok: any, p: number, pt?: string) => number = (
    id,
    cat,
    t,
    x,
    ok,
    p,
    pt
  ) => A.push(new Abzeichen(id, cat, t, x, ok, p, pt));
  for (const m of [25, 50, 100, 250, 500, 1000, 2000, 3000, 5000])
    add(
      'h' + m,
      'Ausdauer',
      `${fmtN(m)} Stunden`,
      `${fmtN(m)} Std. insgesamt gehört`,
      h >= m,
      h / m,
      `noch ${fmtN(Math.ceil(m - h))} Std.`
    );
  for (const m of [10, 25, 50, 100, 200])
    add('b' + m, 'Bücher', `${m} Bücher`, `${m} Bücher abgeschlossen`, nb >= m, nb / m, `noch ${m - nb}`);
  const SH = seriesHours(),
    fin = SH.filter(s => s.nd === s.n);
  for (const m of [3, 10, 25])
    add(
      'rs' + m,
      'Reihen',
      `Reihen-Sammler ${m}`,
      `${m} Reihen vollständig gehört`,
      fin.length >= m,
      fin.length / m,
      `noch ${m - fin.length}`
    );
  for (const s of SH.sort((a, b) => b.nd / b.n - a.nd / a.n || a.k.localeCompare(b.k, 'de')))
    add(
      'r:' + s.k,
      'Reihen',
      `${s.k} vollendet`,
      `Alle ${s.n} Bände gehört`,
      s.nd === s.n,
      s.nd / s.n,
      `${s.nd} / ${s.n} Bände`
    );
  for (const s of SH.filter(x => x.total >= MAMMUT_MIN))
    for (const q of [25, 50, 75, 100])
      add(
        `m:${s.k}:${q}`,
        'Mammut',
        `${s.k}: ${q} %`,
        `${q} % der ${Math.round(s.total / 60)} Std. gehört`,
        s.done >= (s.total * q) / 100,
        s.done / ((s.total * q) / 100),
        `${Math.round((s.done / s.total) * 100)} % von ${q} %`
      );
  /* Plan-Treue */
  const byK: Record<string, any> = {};
  for (const b of S.books) {
    if (b.reOf || isWish(b)) continue;
    const k = kOf(b);
    (byK[k] = byK[k] || []).push(b);
  }
  const fullK = Object.keys(byK)
    .map(Number)
    .filter(
      k =>
        byK[k].every((b: Buchartig) => b.status === 'done' || b.status === 'dnf') &&
        byK[k].some((b: Buchartig) => b.status === 'done')
    );
  for (const m of [1, 3, 6, 12])
    add(
      'pm' + m,
      'Plan-Treue',
      `${m === 1 ? 'Monat' : m + ' Monate'} geschafft`,
      `${m === 1 ? 'Ein Monat' : m + ' Monate'} komplett gehört`,
      fullK.length >= m,
      fullK.length / m,
      `noch ${m - fullK.length}`
    );
  const qs: Record<string, any> = {};
  for (const k of Object.keys(byK).map(Number)) {
    const q = k - (k % 3);
    (qs[q] = qs[q] || []).push(...byK[k]);
  }
  const fullQ = Object.values(qs).filter(
    a =>
      a.every((b: Buchartig) => b.status === 'done' || b.status === 'dnf') &&
      a.some((b: Buchartig) => b.status === 'done')
  ).length;
  for (const m of [1, 4])
    add(
      'pq' + m,
      'Plan-Treue',
      `${m === 1 ? 'Quartal' : m + ' Quartale'} geschafft`,
      `${m === 1 ? 'Ein Quartal' : m + ' Quartale'} komplett gehört`,
      fullQ >= m,
      fullQ / m,
      `noch ${m - fullQ}`
    );
  /* Wochen-Serie */
  const w = weekInfo(),
    wb = Math.max(w.best || 0, w.streak || 0);
  for (const m of [4, 8, 12, 26, 52])
    add(
      'w' + m,
      'Wochen-Serie',
      `${m} Wochen auf Kurs`,
      `${m} Wochen in Folge im Ziel`,
      wb >= m,
      wb / m,
      `Bestwert ${wb} von ${m}`
    );
  /* Vielfalt */
  const gq: Record<string, any> = {},
    kq: Record<string, any> = {};
  for (const b of done) {
    if (!b.done) continue;
    const q = qOfDone(b);
    if (b.genre) (gq[q] = gq[q] || new Set()).add(b.genre);
    if (b.genre === 'Klassiker') kq[q] = 1;
  }
  const gmax = Math.max(0, ...Object.values(gq).map(s => s.size)),
    kn = Object.keys(kq).length;
  add(
    'gw',
    'Vielfalt',
    'Genre-Wanderer',
    '4 verschiedene Genres in einem Quartal',
    gmax >= 4,
    gmax / 4,
    `bisher ${gmax} von 4`
  );
  for (const m of [1, 4, 8])
    add(
      'kq' + m,
      'Vielfalt',
      `Klassiker-Quartal${m > 1 ? ' ×' + m : ''}`,
      `In ${m === 1 ? 'einem Quartal' : m + ' Quartalen'} einen Klassiker gehört`,
      kn >= m,
      kn / m,
      `noch ${m - kn}`
    );
  const en = done.some(b => b.lang === 'en');
  add(
    'en',
    'Vielfalt',
    'Sprachwechsel',
    'Ein englisches Hörbuch abgeschlossen',
    en,
    en ? 1 : 0,
    'noch kein englisches Hörbuch'
  );
  /* Besondere */
  const mx = Math.max(0, ...done.map(b => b.umfang || 0));
  add(
    'mar',
    'Besondere',
    'Marathon',
    'Ein Buch über 40 Std. abgeschlossen',
    mx >= 2400,
    mx / 2400,
    `längstes bisher ${hm(mx)} Std.`
  );
  const re = done.some(b => b.reOf || b.round > 1);
  add(
    're',
    'Besondere',
    'Wiederhörer',
    'Ein Buch zum zweiten Mal gehört',
    re,
    re ? 1 : 0,
    'noch kein Buch erneut gehört'
  );
  const nc: Record<string, any> = {};
  for (const b of done) for (const n of splitNar(b.narrator)) nc[n] = (nc[n] || 0) + 1;
  const nTop = Object.entries(nc).sort((a, b) => b[1] - a[1])[0];
  add(
    'ls',
    'Besondere',
    'Lieblingsstimme',
    '5 Bücher mit derselben Stimme',
    nTop && nTop[1] >= 5,
    nTop ? nTop[1] / 5 : 0,
    nTop ? `${esc(nTop[0])}: ${nTop[1]} von 5` : 'noch keine Sprecher eingetragen'
  );
  /* Lesen (nur, wenn es Bücher zum Lesen gibt) */
  if (hatLesen()) {
    const sp = seitenGelesen(),
      nl = done.filter(b => b.medium === 'lese').length,
      se = serieAus(S.leseLog, today());
    for (const m of [1000, 5000, 10000, 25000, 50000, 100000])
      add(
        'lp' + m,
        'Lesen',
        `${fmtN(m)} Seiten`,
        `${fmtN(m)} Seiten insgesamt gelesen`,
        sp >= m,
        sp / m,
        `noch ${fmtN(Math.max(0, m - sp))} S.`
      );
    for (const m of [1, 5, 10, 25, 50])
      add(
        'lb' + m,
        'Lesen',
        m === 1 ? 'Erstes Buch gelesen' : `${m} Bücher gelesen`,
        `${m === 1 ? 'Ein Buch' : m + ' Bücher'} zu Ende gelesen`,
        nl >= m,
        nl / m,
        `noch ${Math.max(0, m - nl)}`
      );
    for (const m of [7, 30, 100])
      add(
        'ls' + m,
        'Lesen',
        `${m} Tage in Folge`,
        `An ${m} Tagen hintereinander gelesen`,
        se.beste >= m,
        se.beste / m,
        `Bestwert ${se.beste} von ${m}`
      );
  }
  /* Monats-Aufgaben */
  try {
    const H = qHist();
    for (const m of [1, 6, 12])
      add(
        'qm' + m,
        'Monats-Aufgaben',
        m === 1 ? 'Monat gemeistert' : `${m} Monate gemeistert`,
        `${m === 1 ? 'Einen Monat' : m + ' Monate'} alle Aufgaben geschafft`,
        H.gem >= m,
        H.gem / m,
        `bisher ${H.gem}`
      );
    for (const m of [3, 6, 12])
      add(
        'qs' + m,
        'Monats-Aufgaben',
        `${m} Monate in Folge`,
        `${m} Monate in Folge gemeistert`,
        H.best >= m,
        H.best / m,
        `Bestwert ${H.best} von ${m}`
      );
  } catch (e) {}
  return A;
}
/* Freischalten: beim ersten Mal still, danach mit Feier */
export function achSync(silent: boolean) {
  if (store.mode === 'loading' || !S.books.length) return [];
  const first = S.ach === null;
  if (first) S.ach = {};
  const td = today(),
    neu = [];
  for (const a of achAll())
    if (a.ok && !S.ach[a.id]) {
      S.ach[a.id] = first ? 'früher' : td;
      neu.push(a);
    }
  const lv = levelOf(totalDone(S.books) / 60),
    lk = 'lvl' + lv.n;
  if (!S.ach[lk]) {
    S.ach[lk] = td;
    if (lv.n > 1) neu.push({id: lk, cat: 'Stufe', t: `Stufe ${lv.n}: ${lv.name}`, x: 'Neue Hörer-Stufe erreicht.'});
  }
  if (hatLesen()) {
    const ll = LESE_STUFEN.von(seitenGelesen()),
      lk2 = 'llvl' + ll.n;
    if (!S.ach[lk2]) {
      S.ach[lk2] = td;
      if (ll.n > 1)
        neu.push({id: lk2, cat: 'Stufe', t: `Lese-Stufe ${ll.n}: ${ll.name}`, x: 'Neue Lese-Stufe erreicht.'});
    }
  }
  if (neu.length) {
    V.setDirty = true;
    saveLocal();
    schedule();
  }
  return first || silent ? [] : neu;
}
/* Für das Feier-Fenster: nur, was die bestehenden Feiern nicht schon zeigen */
export function achEvents() {
  if (!S.gam || simple()) return [];
  let qe: any[] = [];
  try {
    qe = questEvents();
  } catch (e) {}
  const neu = achSync(false).filter(a => !/^h\d|^r:/.test(a.id));
  if (!neu.length) return qe;
  const lv = neu.find(a => a.cat === 'Stufe'),
    bd = neu.filter(a => a.cat !== 'Stufe'),
    ev = [];
  if (lv) ev.push({t: lv.t, x: lv.x});
  if (bd.length)
    ev.push({t: bd.length === 1 ? 'Neues Abzeichen' : `${bd.length} neue Abzeichen`, x: bd.map(a => a.t).join(' · ')});
  return qe.concat(ev);
}
/* Erfolge-Tab */
export const CATS = [
  'Ausdauer',
  'Bücher',
  'Lesen',
  'Reihen',
  'Monats-Aufgaben',
  'Plan-Treue',
  'Wochen-Serie',
  'Vielfalt',
  'Besondere'
];
export function badge(a: any) {
  return `<div class="bdg${a.ok ? ' on' : ''}" title="${esc(a.x)}"><b aria-hidden="true">${a.ok ? '★' : '☆'}</b><span class="bt">${esc(a.t)}</span><span class="bx">${a.ok ? (S.ach && /^\d{4}-/.test(S.ach[a.id] || '') ? 'seit ' + S.ach[a.id].split('-').reverse().join('.') : 'erreicht') : a.pt}</span>${a.ok ? '' : `<i class="bp"><i style="width:${Math.round(a.p * 100)}%"></i></i>`}</div>`;
}
export let achSub = 'ov';
export const stars = (n: number, t: number) => {
  const m = Math.min(t, 10);
  const f = Math.round((n / t) * m);
  return '★'.repeat(f) + '☆'.repeat(m - f);
};
/* Karte mit der Lese-Stufe (nur mit Büchern zum Lesen) */
export function leseStufeHTML() {
  if (!hatLesen()) return '';
  const s = seitenGelesen(),
    l = LESE_STUFEN.von(s),
    se = serieAus(S.leseLog, today());
  return `<div class="lvl lvll"><div class="lvlh"><span class="lvln">📖 Lese-Stufe ${l.n}</span><b>${l.name}</b></div>
    <div class="lvlt"><i style="width:${l.p * 100}%"></i></div>
    <p class="meta">${fmtN(s)} Seiten gelesen${l.to ? ` · noch ${fmtN(l.to - s)} S. bis Stufe ${l.n + 1}: ${l.nextName}` : ' · höchste Stufe erreicht'}${se.aktuell > 1 ? ` · ${se.aktuell} Tage in Folge gelesen` : ''}</p></div>`;
}
export function renderAch() {
  if (S.ach === null) achSync(true);
  const h = totalDone(S.books) / 60,
    lv = levelOf(h),
    A = achAll(),
    got = A.filter(a => a.ok).length;
  const tabs = [
    ['ov', 'Übersicht'],
    ['bd', `Abzeichen ${got}/${A.length}`],
    ['mam', 'Mammut']
  ];
  let body = '';
  if (achSub === 'ov') {
    const near = A.filter(a => a.nah)
      .sort((a, b) => b.p - a.p)
      .slice(0, 3);
    body = `<div class="lvl"><div class="lvlh"><span class="lvln">Stufe ${lv.n}</span><b>${lv.name}</b></div>
    <div class="lvlt"><i style="width:${lv.p * 100}%"></i></div>
    <p class="meta">${Math.round(h)} Std. gehört${lv.to ? ` · noch ${fmtN(Math.ceil(lv.to - h))} Std. bis Stufe ${lv.n + 1}: ${lv.nextName}` : ' · höchste Stufe erreicht'}</p></div>
    ${leseStufeHTML()}
    ${questHTML()}
    ${near.length ? `<h3 class="bcat">Bald erreichbar</h3><div class="bgrid">${near.map(badge).join('')}</div><button class="lnk" data-asub="bd">Alle Abzeichen ansehen</button>` : ''}`;
  } else if (achSub === 'bd') {
    for (const c of CATS) {
      let L = A.filter(a => a.cat === c);
      let more = '';
      if (c === 'Reihen') {
        const hide = L.filter(a => a.id.startsWith('r:') && !a.ok && a.p === 0);
        L = L.filter(a => !hide.includes(a));
        if (hide.length)
          more = `<p class="meta">Dazu ${hide.length} weitere Reihen, die noch nicht angefangen sind.</p>`;
      }
      if (!L.length) continue;
      const n = L.filter(a => a.ok).length;
      body += `<details class="bcd"><summary><span class="bcn">${c}</span><span class="bcs" aria-hidden="true">${stars(n, L.length)}</span><span class="meta">${n} / ${L.length}</span></summary><div class="bgrid">${L.map(badge).join('')}</div>${more}</details>`;
    }
  } else {
    const SH = seriesHours()
      .filter(x => x.total >= MAMMUT_MIN)
      .sort((a, b) => b.done / b.total - a.done / a.total || b.total - a.total);
    const fin = SH.filter(s => s.nd === s.n),
      run = SH.filter(s => s.nd < s.n && s.done > 0),
      wait = SH.filter(s => s.done === 0);
    const bar = (s: any) => {
      const p = s.done / s.total;
      return `<div class="mam"><div class="mamh"><b>${esc(s.k)}</b><span class="meta">${s.nd} / ${s.n} Bände · ${Math.round(s.done / 60)} / ${Math.round(s.total / 60)} Std.</span></div>
      <div class="mamt"><i style="width:${p * 100}%"></i>${[25, 50, 75].map(q => `<u style="left:${q}%" class="${p * 100 >= q ? 'ok' : ''}"></u>`).join('')}</div>
      <div class="mamq">${[25, 50, 75, 100].map(q => `<span class="${p * 100 >= q ? 'ok' : ''}">${p * 100 >= q ? '★' : '☆'} ${q} %</span>`).join('')}</div></div>`;
    };
    body = `<p class="meta">Reihen mit mehr als 100 Std. – mit Zwischenzielen bei 25, 50 und 75 %.</p>
    ${fin.length ? `<p class="mfin"><b>Geschafft:</b> ${fin.map(s => esc(s.k)).join(', ')}</p>` : ''}
    ${run.length ? run.map(bar).join('') : '<p class="meta">Gerade läuft keine Mammut-Reihe.</p>'}
    ${wait.length ? `<details class="bcd"><summary><span class="bcn">Noch nicht begonnen</span><span class="meta">${wait.length}</span></summary>${wait.map(bar).join('')}</details>` : ''}`;
  }
  $('#vach').innerHTML = `<h2>Erfolge</h2>
  <div class="asub" role="tablist">${tabs.map(([k, t]) => `<button role="tab" aria-selected="${achSub === k}" class="${achSub === k ? 'on' : ''}" data-asub="${k}">${t}</button>`).join('')}</div>
  ${body}
  ${S.gam ? '' : '<p class="meta">Feier-Fenster und Hinweise sind in ⚙ ausgeschaltet.</p>'}`;
}

/* Anreißer im Kopfbereich */
export function renderAchTeaser() {
  const el = $('#achb');
  if (!el) return;
  try {
    questPopup();
  } catch (e) {}
  if (S.ach === null)
    try {
      achSync(true);
    } catch (e) {}
  if (!S.gam || store.mode === 'loading' || !S.books.length) {
    el.classList.add('hide');
    return;
  }
  const h = totalDone(S.books) / 60,
    lv = levelOf(h);
  el.classList.remove('hide');
  /* Etappe 19: kompakt neben „Als Nächstes“ – Name nur für Bildschirmleser */
  el.innerHTML = `<span>⭐ <b>${lv.n}</b>${questTeaser().replace(' · Aufgaben ', ' · ✓ ')}<span class="sr"> – Stufe ${lv.n}, ${lv.name}${questTeaser()} – Erfolge öffnen</span></span><span class="achbt" aria-hidden="true"><i style="width:${lv.p * 100}%"></i></span>`;
  el.title = `Stufe ${lv.n} · ${lv.name}${questTeaser()}`;
}

/* Ansicht „Erfolge“ (Etappe 8) */
export class ErfolgeAnsicht extends Ansicht {
  constructor() {
    super('ach', 'vach');
  }
  zeichnen() {
    renderAch();
  }
  klick(e: MouseEvent) {
    const b = (e.target as any).closest('[data-asub]');
    if (!b) return;
    achSub = b.dataset.asub;
    renderAch();
    const v = this.el;
    if (v && v.getBoundingClientRect().top < 0)
      window.scrollTo({top: (document.querySelector('nav.tabs') as HTMLElement).offsetTop});
  }
}
/* Einstellung „Monatsaufgaben für“ zeigen (nur mit Büchern zum Lesen) und einmal nachfragen, wenn das erste dazukommt */
export function qMedZeigen() {
  const da = S.books.some(b => b.medium === 'lese'),
    w = $('#qmedw');
  if (w) w.classList.toggle('hide', !da);
  for (const x of document.querySelectorAll('#qmed [data-qmed]'))
    x.setAttribute('aria-pressed', String((x as HTMLElement).dataset.qmed === (S.qMed || 'hoer')));
  if (da && !S.qMed && S.gam && store.mode !== 'loading' && !V.qMedFrage && !window.__bzNoFrage && !DEMO) {
    V.qMedFrage = true;
    setTimeout(async () => {
      const ja = await ask(
        'Monatsaufgaben auch fürs Lesen?',
        'Du hast jetzt Bücher zum Lesen im Plan. Sollen die Monatsaufgaben ab nächstem Monat Hören und Lesen enthalten? (Ändern: ⚙ → Mein Profil → Erfolge)',
        'Hören und Lesen',
        'Nur Hören'
      );
      S.qMed = ja ? 'beide' : 'hoer';
      persist();
      qMedZeigen();
    }, 800);
  }
}
export function init() {
  $('#achb').addEventListener('click', () => {
    V.tab = 'ach';
    setTab();
    render();
    window.scrollTo({top: document.querySelector('nav.tabs').offsetTop, behavior: 'smooth'});
  });
  /* Monatsaufgaben für Hören, Lesen oder beides (Etappe 14b) */
  document.addEventListener('click', (e: MouseEvent) => {
    const c = (e.target as HTMLElement).closest('[data-qmed]') as HTMLElement | null;
    if (!c) return;
    const m = c.dataset.qmed as 'hoer' | 'lese' | 'beide';
    if (S.qMed === m) return;
    S.qMed = m;
    persist();
    render();
    toast(`Monatsaufgaben ab nächstem Monat: ${m === 'hoer' ? 'Hören' : m === 'lese' ? 'Lesen' : 'Hören und Lesen'}`);
  });
  $('#gamon').addEventListener('change', (e: any) => {
    try {
      setPause(!e.target.checked);
    } catch (x) {
      S.gam = e.target.checked;
    }
    persist();
    render();
  });
}
