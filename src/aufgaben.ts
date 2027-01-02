import {rulesBody} from './anschluss.js';
import {dkey} from './grundlagen.js';
import {splitNar} from './grundlagen.js';
import {mLabel} from './grundlagen.js';
import {anschliessen} from './anschluss.js';
import {saveLocal, schedule} from './anschluss.js';
import {openSheet} from './anschluss.js';
import {render} from './anschluss.js';
import {ABGLEICH, GERAET} from './ablage.js';
import type {Schluessel} from './lang/de.js';
import {t, tn} from './sprache.js';
import type {Buchartig} from './typen.js';
/* BuchZeit – aufgaben: Monats-Aufgaben mit Stufen, Wahl, Joker (Bronze/Silber/Gold) und Ziehung */
import type {AufgabenWahl, AufgabenStand} from './typen.js';
import {Book, MEDIEN} from './modell.js';
import {fdate, isWish} from './grundlagen.js';

import {
  $,
  LS,
  MN,
  MS,
  S,
  curK,
  dayNum,
  esc,
  find,
  hm,
  isOpen,
  kOf,
  persist,
  rem,
  serNum,
  store,
  sum,
  today
} from './grundlagen.js';
import {closeSheet2, openSheet2, toast} from './fenster.js';

import {computePlan} from './tempo.js';

export const QT: Record<string, {t: string; x: string; m?: number; lese?: number}> = {
  plan: {
    get t() {
      return t('qt.plan');
    },
    get x() {
      return t('qx.plan');
    }
  },
  hrs: {
    get t() {
      return t('qt.hrs');
    },
    get x() {
      return t('qx.hrs');
    },
    m: 1
  },
  days: {
    get t() {
      return t('qt.days');
    },
    get x() {
      return t('qx.days');
    },
    m: 1
  },
  ser: {
    get t() {
      return t('qt.ser');
    },
    get x() {
      return t('qx.ser');
    }
  },
  long: {
    get t() {
      return t('qt.long');
    },
    get x() {
      return t('qx.long');
    },
    m: 1
  },
  early: {
    get t() {
      return t('qt.early');
    },
    get x() {
      return t('qx.early');
    },
    m: 1
  },
  voice: {
    get t() {
      return t('qt.voice');
    },
    get x() {
      return t('qx.voice');
    }
  },
  en: {
    get t() {
      return t('qt.en');
    },
    get x() {
      return t('qx.en');
    }
  },
  /* Lesen (Etappe 14b) */
  lpg: {
    get t() {
      return t('qt.lpg');
    },
    get x() {
      return t('qx.lpg');
    },
    m: 1,
    lese: 1
  },
  ldays: {
    get t() {
      return t('qt.ldays');
    },
    get x() {
      return t('qx.ldays');
    },
    m: 1,
    lese: 1
  },
  llong: {
    get t() {
      return t('qt.llong');
    },
    get x() {
      return t('qx.llong');
    },
    m: 1,
    lese: 1
  },
  learly: {
    get t() {
      return t('qt.learly');
    },
    get x() {
      return t('qx.learly');
    },
    m: 1,
    lese: 1
  },
  ldone: {
    get t() {
      return t('qt.ldone');
    },
    get x() {
      return t('qx.ldone');
    },
    lese: 1
  }
};
/** Medium einer Aufgabenart */
export const qMedOf = (t: string): 'hoer' | 'lese' | '' => (t === 'plan' ? '' : QT[t] && QT[t].lese ? 'lese' : 'hoer');
/** wofür die Monatsaufgaben gelten (Einstellung; ohne Bücher zum Lesen immer Hören) */
export const qMedWahl = (): 'hoer' | 'lese' | 'beide' =>
  !S.books.some(b => b.medium === 'lese') ? 'hoer' : S.qMed === 'lese' || S.qMed === 'beide' ? S.qMed : 'hoer';
/* Anzeigenamen kommen beim Lesen aus der Sprachdatei (Getter), die Kürzel bleiben gleich */
const namen = (pre: string, ks: string[]): Record<string, string> =>
  Object.defineProperties(
    {},
    Object.fromEntries(ks.map(k => [k, {get: () => t((pre + '.' + k) as Schluessel), enumerable: true}]))
  );
export const JXN = namen('jxn', ['b', 's', 'g']);
export const LVN = namen('lvn', ['0', '1', '2']) as unknown as string[];
export const JN = namen('jn', ['b', 's', 'g']);
export const JX = namen('jx', ['b', 's', 'g']);
/** Wert eines Monats (leicht / mittel / schwer) zum Anzeigen @param v */
export const qValName = (v: string) => t(('qv.' + v) as Schluessel);
export const JCAP: Record<string, number> = {b: 3, s: 2, g: 1};
/* Regelwerte – die Anleitung (15-anleitung) liest sie für ihre Texte */
export const QC = {wahl: 7, F: [1.1, 1.25, 1.4], gar: 2, rr: 3, mid: 5, hard: 7};
export const JODDS: Record<string, {b: number; s: number; g: number}> = {
  leicht: {b: 0.7, s: 0.25, g: 0.05},
  mittel: {b: 0.45, s: 0.4, g: 0.15},
  schwer: {b: 0.2, s: 0.45, g: 0.35}
};
export const isEn = (b: Book) => b.lang === 'en';
export const kStart = (k: number) => `${Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, '0')}-01`;
export const kDays = (k: number) => new Date(Math.floor(k / 12), (k % 12) + 1, 0).getDate();
export const kEnd = (k: number) =>
  `${Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, '0')}-${String(kDays(k)).padStart(2, '0')}`;
export const dAdd = (s: string, n: number) => {
  const [y, m, d] = s.split('-').map(Number);
  return dkey(new Date(y, m - 1, d + n));
};
export const dShort = (s: any) => s.split('-').reverse().slice(0, 2).join('.') + '.';
export function logRange(a: string | number, b: string | number, log: Record<string, number> = S.log) {
  let sum = 0,
    days = 0,
    max = 0;
  for (const k in log)
    if (k >= a && k <= b) {
      const v = log[k];
      sum += v;
      if (v > 0) days++;
      if (v > max) max = v;
    }
  return {sum, days, max};
}
export function narBefore(day: string | number) {
  const s = new Set();
  for (const b of S.books)
    if (b.status === 'done' && b.done && b.done < day) for (const n of splitNar(b.narrator)) s.add(n.toLowerCase());
  return s;
}
export function hash(a: number, b: number) {
  let x = (a * 2654435761 + b * 40503 + 12345) >>> 0;
  x ^= x >>> 15;
  x = Math.imul(x, 2246822519) >>> 0;
  x ^= x >>> 13;
  x = Math.imul(x, 3266489917) >>> 0;
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}
export function seedShuffle<T>(arr: T[], seed: number): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(hash(seed, i) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
/* Schnitt der letzten 90 Tage vor Beginn */
export function qBase(c: string) {
  const from = dAdd(c, -90),
    to = dAdd(c, -1),
    ks = Object.keys(S.log)
      .filter(k => k >= from && k <= to)
      .sort();
  let avg, sh;
  if (ks.length) {
    const span = dayNum(to) - dayNum(ks[0]) + 1,
      r = logRange(from, to);
    if (span >= 14) {
      avg = r.sum / span;
      sh = r.days / span;
    }
  }
  if (avg === undefined) {
    try {
      avg = computePlan().d;
    } catch (e) {
      avg = 60;
    }
    sh = 0.6;
  }
  return {avg: Math.round(avg), sh: Math.round(sh * 100) / 100};
}
/* Ziel einer Aufgabe je Stufe (Minuten bzw. Tage) */
/* Grundlage fürs Lesen: Seiten pro Tag und Anteil der Lesetage in den 90 Tagen vor c (sonst eingestelltes Tempo) */
export function qBaseL(c: string) {
  const from = dAdd(c, -90),
    to = dAdd(c, -1),
    ks = Object.keys(S.leseLog)
      .filter(k => k >= from && k <= to)
      .sort();
  if (ks.length) {
    const span = dayNum(to) - dayNum(ks[0]) + 1,
      r = logRange(from, to, S.leseLog);
    if (span >= 14) return {avg: Math.round(r.sum / span), sh: Math.round((r.days / span) * 100) / 100};
  }
  return {avg: S.leseTempo.perDay || 30, sh: 0.6};
}
export function qTarget(q: any, t: string, l: number) {
  if (!q.v) {
    if (t === 'hrs') return q.tg.hrs * 60;
    if (t === 'days') return q.tg.days;
    if (t === 'long') return 180;
    if (t === 'early') return Math.max(60, q.R / 2);
    return 1;
  }
  const F = QC.F[l - 1] || QC.F[0];
  if (t === 'lpg') return Math.max(30, Math.round(((q.avgL || 30) * q.per * F) / 10) * 10);
  if (t === 'ldays') return Math.min(Math.floor(q.per * 0.95), Math.max(3, Math.ceil((q.shL || 0.6) * q.per * F)));
  if (t === 'llong') return [40, 60, 80][l - 1];
  if (t === 'learly') return Math.max(20, Math.round((q.RL || 0) * [0.5, 0.6, 0.7][l - 1]));
  if (t === 'hrs') return Math.max(3, Math.round((q.avg * q.per * F) / 60)) * 60;
  if (t === 'days') return Math.min(Math.floor(q.per * 0.95), Math.max(3, Math.ceil(q.sh * q.per * F)));
  if (t === 'long') return [180, 240, 300][l - 1];
  if (t === 'early') return Math.max(60, Math.round(q.R * [0.5, 0.6, 0.7][l - 1]));
  return 1;
}
export function qLab(q: any, x: any) {
  const T = qTarget(q, x.t, x.l),
    tun = MEDIEN.hoer.verb; /* Aufgaben zählen bisher Hörzeit; später je Medium */
  if (x.t === 'hrs') return t('ql.hrs', {n: T / 60, v: tun});
  if (x.t === 'days') return t('ql.days', {n: T, v: tun});
  if (x.t === 'long') return t('ql.long', {n: T / 60, v: tun});
  if (x.t === 'early') return t('ql.early', {x: hm(T)});
  if (x.t === 'lpg') return t('ql.lpg', {n: T});
  if (x.t === 'ldays') return t('ql.ldays', {n: T});
  if (x.t === 'llong') return t('ql.llong', {n: T});
  if (x.t === 'learly') return t('ql.learly', {n: T});
  return QT[x.t].t;
}
export const qKey = (x: any) => x.t + ':' + x.l;
export function qCreate(k: number) {
  const td = today(),
    c = kStart(k) > td ? kStart(k) : td,
    per = dayNum(kEnd(k)) - dayNum(c) + 1;
  /* Medium (Etappe 14b): gilt ab dem Monat, für den die Aufgaben erstellt werden */
  const med = qMedWahl(),
    mitH = med !== 'lese',
    mitL = med !== 'hoer',
    zaehlt = (b: Buchartig) => (b.medium === 'lese' ? mitL : mitH);
  const mb = S.books.filter(
    b => !b.reOf && kOf(b) === k && zaehlt(b) && (isOpen(b) || (b.status === 'done' && b.done >= c))
  );
  const open = mb.filter(isOpen),
    openH = open.filter(b => b.medium !== 'lese'),
    openL = open.filter(b => b.medium === 'lese'),
    nb = narBefore(c),
    B = qBase(c),
    BL = qBaseL(c),
    R = Math.round(sum(openH, rem)),
    RL = Math.round(sum(openL, rem));
  const el: string[] = [];
  if (mitH) {
    el.push('hrs', 'days', 'long');
    if (+c.slice(8) <= 5 && openH.length) el.push('early');
    if (openH.some(b => b.series && serNum(b) > 1)) el.push('ser');
    if (openH.some(b => splitNar(b.narrator).some((n: string) => !nb.has(n.toLowerCase())))) el.push('voice');
    if (openH.some(isEn)) el.push('en');
  }
  if (mitL) {
    el.push('lpg', 'ldays', 'llong');
    if (+c.slice(8) <= 5 && openL.length) el.push('learly');
    if (openL.length) el.push('ldone');
  }
  const stufe = (r: number, avg: number) => (r <= avg * per ? 1 : r <= avg * per * 1.3 ? 2 : 3);
  const pl = mb.length ? Math.max(mitH ? stufe(R, B.avg) : 1, mitL ? stufe(RL, BL.avg) : 1) : 1;
  const fixed = mb.length ? {t: 'plan', l: pl} : {t: mitH ? 'hrs' : 'lpg', l: 1};
  const pool = seedShuffle(
    el.filter(t => t !== fixed.t),
    k
  );
  const sec = pool[0],
    secL = QT[sec].m ? 1 + Math.floor(hash(k, 77) * 2) : 1;
  /* „Beides“: höchstens eine Mengenaufgabe je Medium – Angebote ohne Mengenaufgabe des Mediums der zweiten Aufgabe */
  const rest = pool
      .slice(1)
      .filter((t: string) => !(med === 'beide' && QT[sec].m && QT[t].m && qMedOf(t) === qMedOf(sec))),
    meas = rest.filter((t: any) => QT[t].m),
    off: any[] = [];
  for (const l of [3, 2]) {
    const t: any = meas.find(t => !off.some(o => o.t === t));
    if (t) off.push({t, l});
  }
  const t1: any = rest.find(t => !off.some(o => o.t === t));
  if (t1) off.push({t: t1, l: 1});
  off.sort((a, b) => a.l - b.l);
  return {
    v: 2,
    c,
    per,
    R,
    avg: B.avg,
    sh: B.sh,
    ...(mitL ? {med, RL, avgL: BL.avg, shL: BL.sh} : {}),
    ids: mb.map(b => b.id),
    a: [fixed, {t: sec, l: secL}],
    off,
    ch: null as any,
    sw: [] as any[],
    rr: 0,
    dz: false,
    dr: false,
    res: null as any,
    pop: false,
    st: {}
  };
}
export const qDeadline = (q: any) => dAdd(q.c, QC.wahl);
/* Aufgabenliste eines Monats (nach Wahl und Tausch) */
export function qTasks(q: any) {
  if (!q.v) {
    const t = q.a.slice();
    const ch = q.ch || (today() > qDeadline(q) || !q.off.length ? q.off[0] : null);
    if (ch) t.push(ch);
    return t.map((t: any) => ({t, l: 1}));
  }
  const T = q.a.map((x: any) => ({...x}));
  let ch = q.ch != null ? q.off[q.ch] : null;
  if (!ch && today() > qDeadline(q)) ch = q.off[0];
  if (ch) T.push({...ch});
  for (const s of q.sw || []) if (T[s.p]) T[s.p] = {t: s.t, l: s.l};
  return T;
}
export function qEval(q: any, k: number, x: any) {
  const a = q.c,
    b = kEnd(k),
    r = () => logRange(a, b),
    T = qTarget(q, x.t, x.l);
  let v = 0,
    txt = '',
    ok = false;
  const doneIn = (b2: Book) => b2.status === 'done' && b2.done && b2.done >= a && b2.done <= b && !b2.reOf;
  if (x.t === 'plan') {
    const bs = qPlanBooks(q, k)
        .filter(y => y.b)
        .map(y => y.b),
      n = bs.length,
      d = bs.filter(y => y.status === 'done' || y.status === 'dnf').length;
    ok = n > 0 && d === n;
    v = n ? d / n : 0;
    txt = `${d} / ${tn('allg.buch', n)}`;
  } else if (x.t === 'hrs') {
    const m = r().sum;
    ok = m >= T;
    v = m / T;
    txt = `${hm(m)} / ${T / 60} ${t('e.std')}`;
  } else if (x.t === 'days') {
    const d = r().days;
    ok = d >= T;
    v = d / T;
    txt = t('qe.tage', {a: d, b: T}) + ' · ' + t('qe.seit', {d: fdate(a)});
  } else if (x.t === 'long') {
    const m = r().max;
    ok = m >= T;
    v = m / T;
    txt = t('qe.besterStd', {x: hm(m)});
  } else if (x.t === 'early') {
    const m = logRange(a, dAdd(kStart(k), 14)).sum;
    ok = m >= T;
    v = m / T;
    txt = `${hm(m)} / ${hm(T)} ${t('e.std')}`;
  } else if (x.t === 'ser') {
    ok = S.books.some(y => doneIn(y) && y.series && serNum(y) > 1);
    v = ok ? 1 : 0;
    txt = t(ok ? 'qe.geschafft' : 'qe.keinFolge');
  } else if (x.t === 'voice') {
    const nb = narBefore(a);
    ok = S.books.some(y => doneIn(y) && splitNar(y.narrator).some((n: string) => !nb.has(n.toLowerCase())));
    v = ok ? 1 : 0;
    txt = t(ok ? 'qe.geschafft' : 'qe.keineStimme');
  } else if (x.t === 'lpg' || x.t === 'ldays' || x.t === 'llong') {
    const r2 = logRange(a, b, S.leseLog),
      m = x.t === 'lpg' ? r2.sum : x.t === 'ldays' ? r2.days : r2.max;
    ok = m >= T;
    v = m / T;
    txt =
      x.t === 'lpg'
        ? t('qe.seiten', {a: m, b: T})
        : x.t === 'ldays'
          ? t('qe.tage', {a: m, b: T}) + ' · ' + t('qe.seit', {d: fdate(a)})
          : t('qe.besterS', {n: m});
  } else if (x.t === 'learly') {
    const m = logRange(a, dAdd(kStart(k), 14), S.leseLog).sum;
    ok = m >= T;
    v = m / T;
    txt = t('qe.seiten', {a: m, b: T});
  } else if (x.t === 'ldone') {
    ok = S.books.some(y => doneIn(y) && y.medium === 'lese');
    v = ok ? 1 : 0;
    txt = t(ok ? 'qe.geschafft' : 'qe.keinBuch');
  } else if (x.t === 'en') {
    ok = S.books.some(y => doneIn(y) && isEn(y));
    v = ok ? 1 : 0;
    txt = t(ok ? 'qe.geschafft' : 'qe.keinEn');
  }
  if (qLatch(q, x)) {
    ok = true;
    v = 1;
  }
  return {ok, v: Math.max(0, Math.min(1, v)), txt};
}
/* Aufgabe (Etappe 9): eine Monatsaufgabe – Art (t) und Stufe (l) – im Monat q.
   Gespeichert bleiben die schlichten Angaben {t, l}; die Aufgabe rechnet Ziel, Text und Stand selbst aus. */
export class Aufgabe {
  q: any;
  t: string;
  l: number;
  /** @param q Monat (aus S.qst) @param x */
  constructor(q: any, x: AufgabenWahl) {
    this.q = q;
    this.t = x.t;
    this.l = x.l;
  }
  get art() {
    return QT[this.t];
  }
  get stufe() {
    return this.l;
  }
  /* messbar: Ziel wächst mit der Stufe */
  get messbar() {
    return !!(this.art && this.art.m);
  }
  get schluessel() {
    return qKey(this);
  }
  /* Ziel in Minuten bzw. Tagen */
  ziel(): number {
    return qTarget(this.q, this.t, this.l);
  }
  text(): string {
    return qLab(this.q, this);
  }
  /** Stand im Monat k: {ok, v, txt} @param k */
  bewerten(k: number): AufgabenStand {
    return qEval(this.q, k, this);
  }
}
/** Aufgaben eines Monats als Objekte @param q */
export const aufgabenVon = (q: any) => qTasks(q).map((x: AufgabenWahl) => new Aufgabe(q, x));
export const qPts = (T: any) => T.reduce((s: any, x: any) => s + x.l, 0);
export const qVal = (p: number) => (p >= QC.hard ? 'schwer' : p >= QC.mid ? 'mittel' : 'leicht');
export function qDraw(k: number, i: number, val: string, force: boolean) {
  if (force) return 'g';
  const o = JODDS[val],
    u = hash(k * 7 + 3, i + 1);
  return u < o.g ? 'g' : u < o.g + o.s ? 's' : 'b';
}
/* Alles nachrechnen: Joker-Lager, Serie, Monatsstatus */
export function qState() {
  const cur = curK(),
    ks = Object.keys(S.qst || {})
      .map(Number)
      .filter(k => k <= cur)
      .sort((a, b) => a - b);
  const inv: Record<string, number> = {b: 0, s: 1, g: 0},
    L = [];
  let run = 0,
    best = 0,
    gem = 0,
    G = 0;
  const add = (x: string) => {
    const o = ['b', 's', 'g'];
    let i = o.indexOf(x);
    while (i < 3 && inv[o[i]] >= JCAP[o[i]]) i++;
    if (i < 3) {
      inv[o[i]]++;
      return o[i];
    }
    return null;
  };
  for (const k of ks) {
    const q = S.qst[k],
      T = qTasks(q),
      done = k < cur && q.fz ? q.fz.n : T.filter((x: any) => qEval(q, k, x).ok).length,
      N = Math.max(3, T.length);
    for (const _ of q.sw || []) inv.b = Math.max(0, inv.b - 1);
    const pts = qPts(T) + (N - T.length),
      val = qVal(pts),
      m: any = {k, n: done, N, pts, val, q};
    if (q.pz) {
      m.st = 'paused';
      L.push(m);
      continue;
    }
    if (done === N) {
      m.st = 'gem';
      const sch = val === 'schwer',
        force = sch && G >= QC.gar,
        seq = [qDraw(k, 0, val, force)];
      for (let i = 1; i <= (q.rr || 0); i++) {
        if (inv.b < 1) break;
        inv.b--;
        seq.push(qDraw(k, i, val, false));
      }
      if (seq.includes('g')) G = 0;
      else if (sch) G++;
      m.seq = seq;
      m.force = force;
      m.fin = seq[seq.length - 1];
      m.got = add(m.fin);
      run++;
      gem++;
    } else if (k === cur) m.st = 'cur';
    else if (q.res === 's' && done === N - 1 && inv.s > 0) {
      inv.s--;
      m.st = 'rescued';
      m.by = 's';
      run++;
      gem++;
    } else if (q.res === 'g' && inv.g > 0) {
      inv.g--;
      m.st = 'rescued';
      m.by = 'g';
      run++;
      gem++;
    } else if (q.res === 'x' || k < cur - 1) {
      m.st = 'fail';
      run = 0;
    } else m.st = 'pending';
    best = Math.max(best, run);
    L.push(m);
  }
  return {inv, L, run, best, gem, G};
}
export function qHist() {
  return qState();
}
/* Monat anlegen */
export function questEnsure() {
  if (store.mode === 'loading' || !S.books.length) return null;
  if (!S.qst || typeof S.qst !== 'object') S.qst = {};
  const k = curK();
  let ch = false;
  if (!S.qst[k]) {
    S.qst[k] = qCreate(k);
    if (pausedAt(k)) S.qst[k].pz = true;
    ch = true;
  }
  if (S.qst[k] && qNames(S.qst[k])) ch = true;
  {
    const q = S.qst[k];
    if (q && q.rp && Object.keys(q.rp).length && !q.rpd) {
      q.rpd = today();
      ch = true;
    }
  }
  /* Vergangene Monate einfrieren: Ergebnis wird gespeichert und nicht mehr neu berechnet */
  for (const kk in S.qst) {
    const q = S.qst[kk];
    if (+kk >= k || q.fz) continue;
    const T = qTasks(q);
    q.fz = {n: T.filter((x: any) => qEval(q, +kk, x).ok).length, d: today()};
    ch = true;
  }
  if (ch) qSave();
  return S.qst[k];
}
export function qSave() {
  ABGLEICH.offen = true;
  saveLocal();
  schedule();
}
/* Neu erledigte Aufgaben und Ziehung */
export let drawOpen: number = null;
/* Erledigt bleibt erledigt – außer beim Monatsplan, wenn danach gelöschte Bücher ersetzt wurden (q.rpd) */
export function qLatch(q: any, x: any) {
  const v = q.st && q.st[q.v ? qKey(x) : x.t];
  if (!v) return false;
  if (x.t === 'plan' && q.rpd && String(v) <= q.rpd) return false;
  return true;
}
export function questEvents() {
  const q = questEnsure();
  if (!q || q.pz) return [];
  const k = curK(),
    td = today(),
    ev = [],
    T = qTasks(q),
    nt = [];
  for (const x of T) {
    const key = q.v ? qKey(x) : x.t;
    if (qLatch(q, x)) continue;
    if (qEval(q, k, x).ok) {
      q.st[key] = td;
      nt.push(qLab(q, x));
    }
  }
  if (nt.length) {
    ev.push({
      t: tn('qa.geschafft', nt.length, {n: nt.length}),
      x: nt.join(' · '),
      q: 1
    });
    qSave();
  }
  if (T.length === 3 && T.every((x: any) => qEval(q, k, x).ok) && !q.dr) {
    q.dr = true;
    qSave();
    drawOpen = k;
    ev.push({
      t: t('qa.gemeistert', {m: MN[k % 12]}),
      x: t('qa.alleDrei'),
      h: `<div class="qdraw" data-k="${k}">${drawInner(k)}</div>${rulesFold()}`,
      draw: k
    });
  }
  return S.gam && S.hat('erfolge') ? ev : [];
}
export function drawInner(k: number) {
  const st = qState(),
    m = st.L.find(x => x.k === k);
  if (!m || !m.seq) return '';
  const q = S.qst[k];
  const f = m.fin,
    rest = m.got ? '' : ' – ' + t('qa.verfaellt');
  const up = m.got && m.got !== f ? ' – ' + t('qa.wirdZu', {x: JN[m.got]}) : '';
  const can = !q.dz && st.inv.b > 0 && (q.rr || 0) < QC.rr && k === curK();
  return `<div class="jk jk-${f}"><b>${JN[f]}</b><span>${JXN[f]}${m.force && m.seq.length === 1 ? ` (${t('qa.garantie')})` : ''}${up}${rest}</span></div>
  ${m.seq.length > 1 ? `<p class="meta">${t('qa.ziehungen')} ${m.seq.map((x: string | number) => JN[x]).join(' → ')}</p>` : ''}
  ${can ? `<button class="btn" data-qrr="${k}">${t('qa.neuZiehen', {n: st.inv.b})}</button><p class="meta">${t('qa.neuGilt')}</p>` : ''}`;
}
export function drawSheet(k: number) {
  drawOpen = k;
  openSheet2(
    `<div class="cel"><div class="celx" aria-hidden="true">★</div><h3>${t('qa.ziehungM', {m: MN[k % 12]})}</h3><div class="qdraw" data-k="${k}">${drawInner(k)}</div>${rulesFold()}<div class="acts"><button class="btn pri" data-close>${t('allg.weiter')}</button></div></div>`
  );
}
/* Ziehung schließen = Ergebnis gilt */
export let drawSeen = false;

/* Lokalen Stand nachladen (02 liest den Speicher, bevor dieses Modul geladen ist) */
export function qMerge(o: Record<string, any>) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return;
  const L = S.qst && typeof S.qst === 'object' ? S.qst : {};
  const R: Record<string, any> = {};
  const okT = (x: any) => x && typeof x === 'object' && QT[x.t] && [1, 2, 3].includes(x.l);
  for (const k in o) {
    const q = o[k];
    if (!/^\d+$/.test(k) || !q || typeof q !== 'object' || !Array.isArray(q.a) || typeof q.c !== 'string') continue;
    const st = q.st && typeof q.st === 'object' ? q.st : {},
      ids = Array.isArray(q.ids) ? q.ids.filter((x: any) => typeof x === 'string') : [];
    if (q.v === 2) {
      if (!q.a.every(okT)) continue;
      const off = Array.isArray(q.off) ? q.off.filter(okT) : [];
      R[k] = {
        v: 2,
        c: q.c,
        per: +q.per || 30,
        R: +q.R || 0,
        avg: +q.avg || 60,
        sh: +q.sh || 0.6,
        ids,
        a: q.a,
        off,
        ch: Number.isInteger(q.ch) && q.ch >= 0 && q.ch < off.length ? q.ch : null,
        sw: Array.isArray(q.sw) ? q.sw.filter((s: any) => s && Number.isInteger(s.p) && okT(s)) : [],
        rr: Math.max(0, Math.min(QC.rr, +q.rr || 0)),
        dz: !!q.dz,
        dr: !!q.dr,
        res: ['s', 'g', 'x'].includes(q.res) ? q.res : null,
        pop: !!q.pop,
        pz: !!q.pz,
        st,
        ...(q.nm && typeof q.nm === 'object'
          ? {
              nm: Object.fromEntries(
                Object.entries(q.nm)
                  .filter(([a, b]) => typeof b === 'string')
                  .slice(0, 80)
              )
            }
          : {}),
        ...(/^\d{4}-\d\d-\d\d$/.test(q.rpd || '') ? {rpd: q.rpd} : {}),
        ...(q.rp && typeof q.rp === 'object'
          ? {
              rp: Object.fromEntries(
                Object.entries(q.rp)
                  .filter(([a, b]) => typeof b === 'string')
                  .slice(0, 80)
              )
            }
          : {}),
        ...(q.fz && Number.isInteger(q.fz.n) ? {fz: {n: q.fz.n, d: String(q.fz.d || '')}} : {})
      };
    } else {
      const ok = (t: string | number) => typeof t === 'string' && QT[t];
      if (!q.a.every(ok)) continue;
      R[k] = {
        pz: !!q.pz,
        c: q.c,
        ids,
        R: +q.R || 0,
        tg: {hrs: +(q.tg && q.tg.hrs) || 10, days: +(q.tg && q.tg.days) || 10},
        a: q.a,
        off: Array.isArray(q.off) ? q.off.filter(ok) : [],
        ch: ok(q.ch) ? q.ch : null,
        st,
        ...(q.fz && Number.isInteger(q.fz.n) ? {fz: {n: q.fz.n, d: String(q.fz.d || '')}} : {})
      };
    }
  }
  for (const k in L) {
    if (!R[k]) {
      R[k] = L[k];
      continue;
    }
    const l = L[k],
      r = R[k];
    if (!!l.v !== !!r.v) {
      R[k] = l;
      continue;
    }
    R[k] = {
      ...l,
      ch: l.ch != null ? l.ch : r.ch,
      st: {...r.st, ...l.st},
      fz: l.fz || r.fz,
      nm: {...(r.nm || {}), ...(l.nm || {})},
      rp: {...(r.rp || {}), ...(l.rp || {})},
      ...(l.rpd || r.rpd ? {rpd: [l.rpd || '', r.rpd || ''].sort().pop()} : {})
    };
    if (!R[k].fz) delete R[k].fz;
    if (l.v) {
      Object.assign(R[k], {
        sw: (l.sw || []).length >= (r.sw || []).length ? l.sw : r.sw,
        rr: Math.max(l.rr || 0, r.rr || 0),
        dz: l.dz || r.dz,
        dr: l.dr || r.dr,
        res: l.res || r.res,
        pop: l.pop || r.pop
      });
    }
  }
  S.qst = R;
}

/* Wahl der dritten Aufgabe */
export function chooseHTML(k: number) {
  const q = S.qst[k];
  const base = qPts(q.a);
  return `<div class="qchs"><h3>${t('qa.dritteFuer', {m: MN[k % 12]})}</h3><p class="meta">${t('qa.zweiFest', {x: q.a.map((x: any) => `${esc(qLab(q, x))} (${LVN[x.l - 1]})`).join(' · '), d: dShort(qDeadline(q))})}</p>${rulesFold()}
  ${q.off
    .map((x: any, i: number) => {
      const v = qVal(base + x.l),
        o = JODDS[v];
      return `<button class="qopt l${x.l}" data-qch="${i}"><span class="qlv">${LVN[x.l - 1]}</span><b>${esc(qLab(q, x))}</b><span class="meta">${esc(QT[x.t].x)}</span><span class="qodd">${t('qa.monatV', {v: qValName(v)})} · ${JN.g} ${Math.round(o.g * 100)} % · ${JN.s} ${Math.round(o.s * 100)} % · ${JN.b} ${Math.round(o.b * 100)} %</span></button>`;
    })
    .join('')}</div>`;
}
/* Tausch mit Bronze */
export function swapOpts(q: any, k: number, p: number) {
  const T = qTasks(q),
    cur = T[p],
    used = new Set(T.map((x: any) => x.t)),
    c = [];
  const med = q.med || 'hoer',
    el = med === 'lese' ? [] : ['hrs', 'days', 'long'];
  if (med !== 'lese' && q.v && +q.c.slice(8) <= 5 && q.R) el.push('early');
  if (med !== 'hoer') el.push('lpg', 'ldays', 'llong');
  for (const t of el) if (!used.has(t)) for (let l = Math.max(1, cur.l); l <= 3; l++) c.push({t, l});
  for (const t of ['ser', 'voice', 'en'])
    if (!used.has(t) && cur.l <= 1 && q.off.concat(q.a).some((x: any) => x.t === t)) c.push({t, l: 1});
  const by: Record<string, any> = {};
  for (const x of seedShuffle(c, k * 31 + p * 7 + (q.sw || []).length)) if (!by[x.t]) by[x.t] = x;
  return Object.values(by)
    .slice(0, 3)
    .sort((a, b) => a.l - b.l);
}
export function swapHTML(k: number, p: number) {
  const q = S.qst[k],
    T = qTasks(q),
    O = swapOpts(q, k, p);
  return `<div class="qchs"><h3>${t('qa.tauschen')}</h3><p class="meta">${t('qa.statt', {x: esc(qLab(q, T[p])), l: LVN[T[p].l - 1]})}</p>
  ${O.length ? O.map(x => `<button class="qopt l${x.l}" data-qsw="${p}:${x.t}:${x.l}"><span class="qlv">${LVN[x.l - 1]}</span><b>${esc(qLab(q, x))}</b><span class="meta">${esc(QT[x.t].x)}</span></button>`).join('') : `<p class="meta">${t('qa.keinTausch')}</p>`}</div>`;
}
/* Karte im Erfolge-Tab */
export function jokerHTML(inv: any) {
  return `<div class="jks">${['b', 's', 'g'].map(j => `<div class="jk jk-${j}${inv[j] ? '' : ' off'}"><b>${JN[j]} ${inv[j]} / ${JCAP[j]}</b><span>${JX[j]}</span></div>`).join('')}</div>`;
}
/* Bücher der Aufgabe „Monatsplan schaffen“: Stand zu Monatsbeginn.
   Aufgeteilte Sammelbände → ihre Bücher in diesem Monat; gelöschte bleiben mit Titel sichtbar, zählen aber nicht. */
export function qPlanBooks(q: any, k: number) {
  const out = [],
    seen = new Set(),
    add = (b: Buchartig) => {
      if (!seen.has(b.id)) {
        seen.add(b.id);
        out.push({id: b.id, b});
      }
    };
  const res = (id: string, d: number) => {
    const b = find(id);
    if (b && !isWish(b)) return [b];
    const rp = S.books.find(x => x.rpl === id);
    if (rp) return [rp];
    const kids = S.books.filter(x => x.cof === id).sort((a, c) => a.ci - c.ci);
    if (kids.length) {
      const inK = kids.filter(x => kOf(x) === k);
      return inK.length ? inK : [kids.find(isOpen) || kids[0]];
    }
    if (d < 3 && q.rp && q.rp[id]) {
      const to = q.rp[id];
      /* ersetzt durch einen inzwischen aufgeteilten Sammelband: i-tes gelöschtes Buch → i-tes Buch des Bands */
      if (!find(to)) {
        const kd = S.books.filter(x => x.cof === to).sort((a, c) => a.ci - c.ci);
        if (kd.length) {
          const same = (q.ids || []).filter((x: string) => q.rp[x] === to && !find(x)),
            i = same.indexOf(id);
          if (i >= 0 && kd[i]) return [kd[i]];
        }
      }
      return res(to, d + 1);
    }
    return null;
  };
  for (const id of q.ids || []) {
    const r = res(id, 0);
    if (r) {
      r.forEach(add);
      continue;
    }
    /* gelöscht oder auf die Merkliste geschoben: zählt nicht mehr für die Aufgabe */
    const w = find(id);
    out.push({id, b: null as any, t: (w && w.title) || (q.nm && q.nm[id]) || '', wish: !!w});
  }
  return out;
}
export function qNames(q: any) {
  let ch = false;
  q.nm = q.nm && typeof q.nm === 'object' ? q.nm : {};
  for (const id of q.ids || []) {
    const b = find(id);
    if (b && q.nm[id] !== b.title) {
      q.nm[id] = b.title;
      ch = true;
    }
  }
  return ch;
}
export const qPlanSet = () => {
  try {
    const k = curK(),
      q = S.qst && S.qst[k];
    if (!q || q.pz || !(qTasks(q) || []).some((x: any) => x.t === 'plan')) return new Set();
    return new Set(
      qPlanBooks(q, k)
        .filter(y => y.b && isOpen(y.b))
        .map(y => y.b.id)
    );
  } catch (e) {
    return new Set();
  }
};
/** .37: aufklappbare Liste der gezählten Tage („Welche Tage?“) für Tage-Aufgaben – zeigt auch Lücken
 * @param a erster Tag (Ziehung) @param b letzter Tag des Monats @param lese Lesetage statt Hörtage */
export function qTageList(a: string, b: string, lese = false) {
  const log = lese ? S.leseLog : S.log,
    bis = today() < b ? today() : b,
    L: string[] = [];
  for (let d = a; d <= bis; d = dAdd(d, 1)) {
    const v = log[d] || 0;
    L.push(
      `<li${v ? ' class="ok"' : ' class="gone"'}><span aria-hidden="true">${v ? '✓' : '–'}</span> ${esc(fdate(d))} <span class="meta">${v ? (lese ? t('qe.seitenTag', {n: v}) : hm(v) + ' ' + t('e.std')) : t('qe.keinTag')}</span></li>`
    );
  }
  const n = Object.keys(log).filter(d => d >= a && d <= b && log[d] > 0).length;
  return `<details class="qpl"><summary>${t('qa.welcheTage', {n})}</summary><ul>${L.join('')}</ul><p class="meta">${t('qa.tageInfo')}</p></details>`;
}
export function qPlanList(q: any, k: number) {
  const L = qPlanBooks(q, k);
  if (!L.length) return '';
  return `<details class="qpl"><summary>${t('qa.welche', {n: L.length})}</summary><ul>${L.map(
    ({id, b, t: ti, wish}) => {
      if (!b)
        return `<li class="gone"><span aria-hidden="true">–</span> ${esc(ti || t('qa.einBuch'))} <span class="meta">${t(wish ? 'qa.aufMerk' : 'qa.geloescht')}</span>${k === curK() && !q.fz ? ` <button type="button" class="lnk" data-qrep="${esc(id)}">${t('m.ersetzen')}</button>` : ''}</li>`;
      const ok = b.status === 'done' || b.status === 'dnf',
        mv = kOf(b) !== k;
      return `<li${ok ? ' class="ok"' : ''}><span aria-hidden="true">${ok ? '✓' : '○'}</span> <button type="button" class="lnk" data-qbook="${b.id}">${esc(b.title)}</button>${ok ? '' : mv ? ` <span class="meta">${t('qa.inzwischen', {m: `${MS[kOf(b) % 12]} ${Math.floor(kOf(b) / 12) !== Math.floor(k / 12) ? Math.floor(kOf(b) / 12) : ''}`.trim()})}</span>` : b.status === 'run' ? ` <span class="meta">${t('qa.pGehoert', {p: b.umfang ? Math.round((b.stand / b.umfang) * 100) : 0})}</span>` : ''}</li>`;
    }
  ).join('')}</ul><p class="meta">${t('qa.zaehlt', {m: MN[k % 12]})}</p></details>`;
}
export function questHTML() {
  const q = questEnsure();
  if (!q) return '';
  const k = curK(),
    T = aufgabenVon(q),
    st = qState(),
    m = st.L.find(x => x.k === k) || ({} as any);
  if (q.pz)
    return `<div class="qcard"><div class="lvlh"><span class="lvln">${MN[k % 12]}</span><b>${t('qa.pausiert')}</b></div><p class="meta">${t('qa.pauseInfo', {x: tn('qa.monat', st.run, {n: st.run})})}</p><p class="meta">${esc(pauseText())}</p>${jokerHTML(st.inv)}<button class="btn" data-qresume>${t('qa.fortsetzen')}</button></div>`;
  const rows = T.map((x: any, p: any) => {
    const e = x.bewerten(k);
    const sw = q.v && q.ch != null && !e.ok && x.t !== 'plan' && st.inv.b > 0 && m.st !== 'gem';
    return `<div class="qrow${e.ok ? ' ok' : ''}"><b aria-hidden="true">${e.ok ? '✓' : '○'}</b><div><div class="qt">${esc(x.text())}${q.v ? ` <span class="qlv l${x.l}">${LVN[x.l - 1]}</span>` : ''}</div><div class="meta">${['hrs', 'days', 'lpg', 'ldays'].includes(x.t) ? '' : esc(x.art.x) + ' · '}${esc(e.txt)}</div><i class="bp"><i style="width:${Math.round(e.v * 100)}%"></i></i>${x.t === 'plan' ? qPlanList(q, k) : x.t === 'days' ? qTageList(q.c, kEnd(k)) : x.t === 'ldays' ? qTageList(q.c, kEnd(k), true) : ''}${sw ? `<button class="lnk" data-qswo="${p}">${t('qa.mitBronze')}</button>` : ''}</div></div>`;
  }).join('');
  const choose =
    q.v && q.ch == null && T.length < 3
      ? `<div class="qch"><p class="qt">${t('qa.dritte', {d: dShort(qDeadline(q))})}</p><button class="btn" data-qcho="1">${t('qa.waehlen')}</button></div>`
      : !q.v && !q.ch && T.length < 3 && q.off.length
        ? `<div class="qch"><p class="qt">${t('qa.dritte', {d: dShort(qDeadline(q))})}:</p>${q.off.map((a: any) => `<button class="chip" data-qch1="${a}">${esc(qLab(q, {t: a, l: 1}))}</button>`).join('')}</div>`
        : '';
  const done = T.filter((x: any) => x.bewerten(k).ok).length,
    val = q.v && T.length === 3 ? ` · ${t('qa.monatV', {v: qValName(qVal(qPts(T)))})}` : '';
  const drawBtn =
    m.seq && !S.qst[k].dz
      ? `<button class="btn" data-qdraw="${k}">${t('qa.ziehungAnsehen')}</button>`
      : m.seq
        ? `<p class="meta">${t('qa.ziehung')} ${m.seq.map((x: string | number) => JN[x]).join(' → ')}</p>`
        : '';
  /* Abschluss des Vormonats */
  const pend = st.L.filter(x => x.st === 'pending')
    .map(x => {
      const miss = x.N - x.n;
      return `<div class="qres"><p class="qt">${t('qa.abschliessen', {m: MN[x.k % 12], a: x.n, b: x.N})}</p><p class="meta">${t('qa.entscheiden', {d: dShort(kEnd(x.k + 1))})}</p>
    ${miss === 1 && st.inv.s > 0 ? `<button class="btn" data-qres="${x.k}:s">${t('qa.einsetzen', {x: JN.s})}</button>` : ''}${st.inv.g > 0 ? `<button class="btn" data-qres="${x.k}:g">${t('qa.einsetzen', {x: JN.g})}</button>` : ''}<button class="btn" data-qres="${x.k}:x">${t('qa.verfallen')}</button></div>`;
    })
    .join('');
  const past = st.L.filter(x => x.k < k)
    .slice(-6)
    .reverse()
    .map(
      x =>
        `<span class="${x.st === 'gem' || x.st === 'rescued' ? 'ok' : ''}">${MS[x.k % 12]}: ${x.st === 'paused' ? t('qa.pause') : `${x.n}/${x.N}${x.st === 'rescued' ? ` (${JN[x.by]})` : x.st === 'gem' ? ' ★' : x.st === 'pending' ? ` (${t('qa.offen')})` : ''}`}</span>`
    )
    .join('');
  return `${pend}<div class="qcard"><div class="lvlh"><span class="lvln">${MN[k % 12]}</span><b>${t('qa.aufgaben')} ${done} / 3</b><button class="qinfo" data-qrules aria-label="${t('qa.regelnAl')}">ⓘ</button></div><p class="meta">${val ? val.slice(3) : ''}</p>${rows}${choose}${drawBtn}
  <h3 class="bcat">${t('qa.joker')} <small class="meta">${t('qa.serie', {x: tn('qa.monat', st.run, {n: st.run})})}</small></h3>${jokerHTML(st.inv)}
  <p class="meta qft">${t('qa.jokerInfo')}</p>
  ${past ? `<p class="meta qpast">${past}</p>` : ''}</div>`;
}
export function questTeaser() {
  try {
    const q = questEnsure();
    if (!q) return '';
    if (q.pz) return ' · ' + t('qa.pausiert');
    const k = curK(),
      T = qTasks(q);
    return ` · ${t('qa.aufgaben')} ${T.filter((x: any) => qEval(q, k, x).ok).length}/3`;
  } catch (e) {
    return '';
  }
}
/* Wahl erscheint zu Monatsbeginn einmal von selbst */
let popWait = false;
export function questPopup() {
  try {
    const q = questEnsure();
    if (!q || q.pz || !q.v || q.ch != null || q.pop || !S.gam || !S.hat('erfolge') || today() > qDeadline(q)) return;
    /* Ist gerade ein anderes Fenster offen (z. B. der Monatsrückblick), warten, bis es geschlossen ist */
    const tryOpen = (n: number) => {
      if (!S.qst || S.qst[curK()] !== q || q.pop || q.ch != null) return;
      if (['#ov', '#ov2', '#cf'].some(x => !$(x).classList.contains('hide'))) {
        if (n < 120) setTimeout(() => tryOpen(n + 1), 1000);
        return;
      }
      q.pop = true;
      qSave();
      openSheet2(chooseHTML(curK()));
    };
    if (!popWait) {
      popWait = true;
      setTimeout(() => {
        popWait = false;
        tryOpen(0);
      }, 900);
    }
  } catch (e) {}
}
export function afterQ() {
  try {
    const ev = questEvents();
    const d = ev.find(e => e.draw != null);
    if (d && $('#ov2').classList.contains('hide')) drawSheet(d.draw);
  } catch (e) {}
  render();
}

/* Spielregeln */
export const pc = (x: number) => Math.round(x * 100) + ' %';
export function rulesPersonal() {
  try {
    const q = questEnsure();
    if (!q) return '';
    const k = curK(),
      T = qTasks(q),
      st = qState(),
      m = st.L.find(x => x.k === k) || ({} as any);
    const L = [];
    if (q.v && T.length < 3 && q.off.length) {
      const b = qPts(q.a),
        vs = q.off.map((x: any) => qVal(b + x.l)),
        gs = vs.map((v: string | number) => JODDS[v].g);
      L.push(
        `<b>${MN[k % 12]}:</b> ${t('qa.jeNach', {v: vs[0] === vs[vs.length - 1] ? qValName(vs[0]) : t('qa.bis', {a: qValName(vs[0]), b: qValName(vs[vs.length - 1])})})} · ${JN.g} ${Math.min(...gs) !== Math.max(...gs) ? Math.round(Math.min(...gs) * 100) + '–' + pc(Math.max(...gs)) : pc(gs[0])}`
      );
    } else {
      const v = m.val || qVal(qPts(T)),
        o = JODDS[v];
      L.push(
        `<b>${MN[k % 12]}:</b> ${t('qa.monatV', {v: qValName(v)})} · ${JN.b} ${pc(o.b)} · ${JN.s} ${pc(o.s)} · ${JN.g} ${pc(o.g)}${m.seq ? ' · ' + t('qa.schonGezogen') : ''}`
      );
    }
    L.push(
      `<b>${t('qa.garantieT')}</b> ${st.G >= QC.gar ? t('qa.garBereit') : t('qa.garStand', {a: st.G, b: QC.gar})}`
    );
    L.push(
      `<b>${t('qa.lager')}</b> ${JN.b} ${st.inv.b}/${JCAP.b} · ${JN.s} ${st.inv.s}/${JCAP.s} · ${JN.g} ${st.inv.g}/${JCAP.g}`
    );
    if (st.inv.b >= JCAP.b)
      L.push(st.inv.s >= JCAP.s ? (st.inv.g >= JCAP.g ? t('qa.voll1') : t('qa.voll2')) : t('qa.voll3'));
    else if (st.inv.s >= JCAP.s) L.push(st.inv.g >= JCAP.g ? t('qa.voll4') : t('qa.voll5'));
    else if (st.inv.g >= JCAP.g) L.push(t('qa.voll6'));
    return `<div class="qrp">${L.map(x => `<p>${x}</p>`).join('')}</div>`;
  } catch (e) {
    return '';
  }
}
/* rulesBody() steht in 15-anleitung, zusammen mit allen anderen Erklärtexten */
export const rulesFold = () =>
  `<details class="qrules"><summary>${t('qa.regeln')}</summary>${rulesPersonal()}${rulesBody()}</details>`;
export function rulesSheet() {
  openSheet2(
    `<div class="qrw"><h3>${t('qa.regeln')}</h3>${rulesPersonal()}${rulesBody()}<div class="acts"><button class="btn pri" data-close>${t('sh.schliessen')}</button></div></div>`
  );
}

/* Pause */
export function pausedAt(k: number) {
  const P = S.gpz || {on: false, at: 0};
  return k >= P.at ? !!P.on : !P.on;
}
export function setPause(on: boolean) {
  const k = curK(),
    q = questEnsure();
  const inWin = q && today() <= qDeadline(q) && !q.dr;
  S.gam = !on;
  S.gpz = {on, at: inWin ? k : k + 1, t: Date.now()};
  if (q && inWin) {
    if (on) q.pz = true;
    else delete q.pz;
  }
  qSave();
}
export function pauseText() {
  const k = curK(),
    q = S.qst && S.qst[k],
    cur = q ? !!q.pz : pausedAt(k),
    nxt = pausedAt(k + 1);
  if (cur && nxt) return t('qa.p1');
  if (cur && !nxt) return t('qa.p2', {m: mLabel(k + 1)});
  if (!cur && nxt) return t('qa.p3', {a: MN[k % 12], m: mLabel(k + 1)});
  return t('qa.p4');
}

/* Gelöschtes Buch der Monatsplan-Aufgabe durch ein anderes ersetzen (z. B. zurückgegebene Ausgabe → neue) */
export let qRepId: any = null;
export function qRepSheet(id: string | number) {
  const k = curK(),
    q = S.qst[k];
  if (!q) return;
  qRepId = id;
  const L = qPlanBooks(q, k),
    gone = L.filter(y => !y.b),
    inL = new Set(L.filter(y => y.b).map(y => y.b.id));
  const cand = S.books
    .filter(b => isOpen(b) && !inL.has(b.id))
    .sort((a, b) => Math.abs(kOf(a) - k) - Math.abs(kOf(b) - k) || kOf(a) - kOf(b));
  if (!cand.length) {
    toast(t('qa.keinErsatz'));
    return;
  }
  const nm = (q.nm && q.nm[id]) || t('qa.dasGeloeschte');
  openSheet2(`<h3>${t('qa.ersetzenT', {t: esc(nm)})}</h3><p class="meta">${t('qa.ersetzenInfo', {m: MN[k % 12]})}</p>
    <label class="f" for="qrepsel">${t('qa.ersetzenDurch')}</label><select id="qrepsel" class="sel">${cand.map(b => `<option value="${b.id}">${esc(b.title)} · ${MS[b.month - 1]} ${b.year}</option>`).join('')}</select>
    ${gone.length > 1 ? `<label class="chk"><input type="checkbox" id="qrepall" checked> ${t('qa.alleGeloescht', {n: gone.length})}</label>` : ''}
    <div class="acts"><button class="btn pri" id="qrepok">${t('m.ersetzen')}</button><button class="btn" data-close>${t('allg.abbrechen')}</button></div>`);
}

export function init() {
  new MutationObserver(() => {
    if (drawOpen == null) {
      drawSeen = false;
      return;
    }
    const hidden = $('#ov2').classList.contains('hide'),
      has = !!document.querySelector('#sh2 .qdraw');
    if (!hidden && has) {
      drawSeen = true;
      return;
    }
    if (drawSeen && (hidden || !has)) {
      drawSeen = false;
      const q = S.qst && S.qst[drawOpen];
      drawOpen = null;
      if (q && !q.dz) {
        q.dz = true;
        qSave();
        try {
          render();
        } catch (e) {}
      }
    }
  }).observe(document.body, {subtree: true, childList: true, attributes: true, attributeFilter: ['class']});
  try {
    const d = JSON.parse(GERAET.text(LS) || 'null');
    if (d && d.qst) qMerge(d.qst);
  } catch (e) {}
  document.addEventListener('click', e => {
    const tg = e.target.closest(
      '[data-qch],[data-qch1],[data-qcho],[data-qswo],[data-qsw],[data-qrr],[data-qdraw],[data-qres]'
    );
    if (!tg) return;
    const k = curK(),
      q = S.qst && S.qst[k];
    const d = tg.dataset;
    if (d.qcho != null && q) {
      openSheet2(chooseHTML(k));
      return;
    }
    if (d.qch != null && q && q.v && q.ch == null) {
      q.ch = +d.qch;
      q.pop = true;
      qSave();
      closeSheet2();
      afterQ();
      return;
    }
    if (d.qch1 != null && q && !q.v && !q.ch) {
      q.ch = d.qch1;
      qSave();
      afterQ();
      return;
    }
    if (d.qswo != null && q) {
      openSheet2(swapHTML(k, +d.qswo));
      return;
    }
    if (d.qsw != null && q) {
      const [p, tt, l] = d.qsw.split(':');
      if (qState().inv.b < 1) return;
      q.sw = (q.sw || []).concat([{p: +p, t: tt, l: +l}]);
      qSave();
      closeSheet2();
      afterQ();
      toast(t('qa.getauscht'));
      return;
    }
    if (d.qrr != null) {
      const kk = +d.qrr,
        qq = S.qst[kk];
      if (!qq || qq.dz || qState().inv.b < 1 || (qq.rr || 0) >= QC.rr) return;
      qq.rr = (qq.rr || 0) + 1;
      qSave();
      const box = document.querySelector(`#sh2 .qdraw[data-k="${kk}"]`);
      if (box) box.innerHTML = drawInner(kk);
      const rp = document.querySelector('#sh2 .qrp');
      if (rp) rp.outerHTML = rulesPersonal();
      return;
    }
    if (d.qdraw != null) {
      drawSheet(+d.qdraw);
      return;
    }
    if (d.qres != null) {
      const [kk, r] = d.qres.split(':');
      const qq = S.qst[kk];
      if (!qq || qq.res) return;
      qq.res = r;
      qSave();
      render();
      toast(r === 'x' ? t('qa.verfallenM', {m: MN[kk % 12]}) : t('qa.gerettet', {m: MN[kk % 12], x: JN[r]}));
    }
  });
  document.addEventListener('click', e => {
    if (e.target.closest('[data-qrules]')) rulesSheet();
  });
  document.addEventListener('click', e => {
    if (!e.target.closest('[data-qresume]')) return;
    setPause(false);
    persist();
    render();
    toast(pauseText());
  });
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-qbook]');
    if (t) {
      e.preventDefault();
      openSheet(t.dataset.qbook);
    }
  });
  document.addEventListener('click', e => {
    const tg = e.target.closest('[data-qrep]');
    if (tg) {
      e.preventDefault();
      qRepSheet(tg.dataset.qrep);
      return;
    }
    if (e.target.id === 'qrepok' && qRepId) {
      const k = curK(),
        q = S.qst[k],
        to = $('#qrepsel').value;
      if (!q || !find(to)) return;
      q.rp = q.rp && typeof q.rp === 'object' ? q.rp : {};
      q.rpd = today();
      const all = $('#qrepall') && $('#qrepall').checked;
      const ids = all
        ? qPlanBooks(q, k)
            .filter(y => !y.b)
            .map(y => y.id)
        : [qRepId];
      for (const id of ids) q.rp[id] = to;
      qRepId = null;
      closeSheet2();
      qSave();
      render();
      toast(t('qa.zaehltJetzt', {t: find(to).title}), true);
    }
  });
}
anschliessen({qMerge});
anschliessen({drawSheet});
