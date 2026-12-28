/* BuchZeit – speichern */
import {speedLog} from './verlauf.js';
import {DEMO, curK, isWish} from './grundlagen.js';
import {V} from './zustand.js';
import {Book} from './modell.js';
import {
  $,
  LS,
  S,
  dayNum,
  extraOut,
  heardOf,
  loadExtra,
  loadPace,
  markDel,
  markSet,
  markUpd,
  mk,
  paceOut,
  pendOut,
  store,
  sum,
  today,
  undoStack
} from './grundlagen.js';
import {ask, toast} from './fenster.js';
import {vName} from './neues.js';
import {render} from './ansichten.js';
import {afterDone, logDelta, okLogDay} from './erfolge.js';
import {achEvents} from './spiel.js';
import {drawSheet} from './aufgaben.js';
import {DRV, driveSchedule, driveSync} from './drive.js';
import {bkDownload} from './bearbeiten.js';
/* ---------- Speichern ---------- */

export function migrateSrc() {
  if (S.srcMig || !S.books.length || store.mode === 'loading') return;
  for (const b of S.books)
    if (!b.src) {
      b.src = 'aud';
      markUpd(b.id, ['src']);
    }
  S.srcMig = true;
  V.setDirty = true;
  saveLocal();
  schedule();
}
/* Hörprotokoll geräteübergreifend zusammenführen: pro Tag gilt der höhere Wert, damit kein Gerät Einträge eines anderen überschreibt */
export function logMax(a: Record<string, number>, b: Record<string, number>): [Record<string, number>, boolean] {
  const o = {...(a || {})};
  let up = false;
  for (const k in b || {}) {
    const v = +b[k];
    if (Number.isFinite(v) && v > (o[k] || 0)) {
      o[k] = v;
      up = true;
    }
  }
  return [o, up];
}
/* Merkliste-Bücher sind immer offen und fest; wird eins begonnen oder abgehakt, wandert es in den laufenden Monat */
export function wishFix() {
  const k = curK();
  for (const b of S.books) {
    if (!isWish(b)) continue;
    if (b.status !== 'open' || b.stand > 0) {
      const y = Math.floor(k / 12),
        m = (k % 12) + 1,
        o = S.books.filter(x => x.year === y && x.month === m).map(x => x.order);
      b.year = y;
      b.month = m;
      b.order = (o.length ? Math.max(...o) : 0) + 1000;
      b.pinned = false;
    } else b.pinned = true;
  }
}
/* ---------- Speicher (Etappe 4 der Objektorientierung) ----------
   Eine Stelle für: Änderungen mit Rückgängig, lokal speichern, Abgleich anstoßen, Ereignisse
   und den Sicherungsstand (wann zuletzt gesichert, wie viele Änderungen seitdem). */
const BK = 'bzBk'; /* Sicherungsstand dieses Geräts (wird nicht abgeglichen) */
export const BK_H = 48,
  BK_N = 20; /* Warnung: 48 Stunden oder 20 Änderungen ohne Sicherung */
export class Speicher {
  ev: Record<string, ((x: any) => void)[]>;
  bk: {at: number; n: number; first: number; later: number};
  constructor() {
    this.ev = {};
    /** Sicherungsstand: at zuletzt gesichert, n Änderungen seitdem, first erste davon, later „Später“ bis */
    this.bk = {at: 0, n: 0, first: 0, later: 0};
  }
  /* ---------- Ereignisse ('fertig': Bücher neu gehört) ---------- */
  on(name: string, f: (x: any) => void) {
    (this.ev[name] = this.ev[name] || []).push(f);
  }
  emit(name: string, x: any) {
    for (const f of this.ev[name] || [])
      try {
        f(x);
      } catch (e) {}
  }
  /* ---------- Sicherungsstand ---------- */
  bkLoad() {
    try {
      const o = JSON.parse(localStorage.getItem(BK) || 'null');
      if (o && typeof o === 'object')
        this.bk = {at: +o.at || 0, n: +o.n || 0, first: +o.first || 0, later: +o.later || 0};
    } catch (e) {}
  }
  bkSave() {
    try {
      localStorage.setItem(BK, JSON.stringify(this.bk));
    } catch (e) {}
  }
  /* eine Änderung, die noch nicht gesichert ist */
  bkMerk() {
    if (!this.bk.n) this.bk.first = Date.now();
    this.bk.n++;
    this.bkSave();
  }
  /* gesichert: erfolgreicher Drive-Abgleich oder gespeicherte Sicherungsdatei */
  gesichert() {
    this.bk = {at: Date.now(), n: 0, first: 0, later: 0};
    this.bkSave();
  }
  /* „Später“: frühestens in 24 Stunden wieder erinnern */
  spaeter() {
    this.bk.later = Date.now() + 24 * 3600e3;
    this.bkSave();
  }
  /** Warnung fällig? @param now */
  bkDue(now: number = Date.now()) {
    const b = this.bk;
    if (!b.n || now < b.later) return false;
    return b.n >= BK_N || now - b.first >= BK_H * 3600e3;
  }
  /* ---------- Speichern und Ändern ---------- */
  saveLocal() {
    try {
      localStorage.setItem(
        LS,
        JSON.stringify({
          books: S.books,
          speed: S.speed,
          col: S.col,
          ...paceOut(),
          ...extraOut(),
          dismissed: S.dismissed,
          pend: pendOut(),
          dirty: V.setDirty
        })
      );
      if (V.full) {
        V.full = false;
        toast('Speichern klappt wieder');
      }
      return true;
    } catch (e) {
      /* Speicher voll (QuotaExceededError): sichtbar warnen statt still Daten zu verlieren */
      if (!V.full) {
        V.full = true;
        ask(
          'Speicher auf dem Gerät ist voll',
          'Deine letzten Änderungen konnten nicht auf diesem Gerät gespeichert werden. Exportiere jetzt eine Sicherung (Einstellungen → Sicherung) und gib im Browser Speicher frei. Lösche dabei keine Websitedaten von BuchZeit.',
          'Verstanden'
        );
      }
      return false;
    }
  }
  /** Änderung mit Rückgängig, Hörprotokoll, Erfolgen und Abgleich
   * @param fn @param msg */
  change(fn: () => void, msg?: string | (() => string)) {
    undoStack.push(JSON.stringify({b: S.books, p: paceOut(), l: S.log, s: S.serSt}));
    if (undoStack.length > 40) undoStack.shift();
    const before = new Map(S.books.map(b => [b.id, JSON.stringify(b)]));
    fn();
    for (const b of S.books) Book.adopt(b); /* neu angelegte einfache Objekte zur Klasse machen */
    wishFix();
    const td = today(),
      newIds = [];
    let dl = 0;
    const dlx: Record<string, any> = {};
    for (const b of S.books) {
      const o = before.get(b.id),
        ob = o ? JSON.parse(o) : null;
      if (!ob || o === JSON.stringify(b)) continue;
      if (!b.start && b.status !== 'done' && heardOf(b) > 0) b.start = heardOf(ob) > 0 ? ob.upd || td : td;
      if (b.status === 'pause' && ob.status !== 'pause') b.pausedAt = td;
      if (ob.status === 'pause' && b.status !== 'pause') {
        if (b.pausedAt) b.pauseDays = (b.pauseDays || 0) + Math.max(0, dayNum(td) - dayNum(b.pausedAt));
        b.pausedAt = '';
      }
      {
        const dh = V.nolog && V.nolog.has(b.id) ? 0 : heardOf(b) - heardOf(ob);
        if (dh) {
          let k = null;
          if (b.status === 'done' && b.done && (ob.status !== 'done' || b.done !== ob.done)) k = b.done;
          else if (b.upd) k = b.upd;
          else k = td;
          if (k && b.medium === 'lese') {
            /* Lesen: Seiten ins Lesetagebuch (nie ins Hörprotokoll) */
            const v = Math.max(0, (S.leseLog[k] || 0) + dh);
            if (v) S.leseLog[k] = v;
            else delete S.leseLog[k];
          } else if (k && okLogDay(k)) {
            if (k === td) dl += dh;
            else dlx[k] = (dlx[k] || 0) + dh;
          }
        }
      }
      if (b.status === 'done' && ob.status !== 'done') newIds.push(b.id);
    }
    if (dl) logDelta(dl);
    for (const k in dlx) logDelta(dlx[k], k);
    this.diffWrite(before);
    render();
    let extra = '';
    if (newIds.length) {
      try {
        extra = afterDone(
          [...before.values()].map(x => JSON.parse(x)),
          newIds
        );
      } catch (e) {}
    } else {
      try {
        const q = achEvents();
        if (q.length)
          extra = q.map(e => (e.q ? 'Aufgabe geschafft: ' + e.x : e.draw != null ? e.t : e.t + ': ' + e.x)).join(' · ');
        const d = q.find(e => e.draw != null);
        if (d)
          setTimeout(() => {
            if ($('#ov2').classList.contains('hide')) drawSheet(d.draw);
          }, 500);
      } catch (e) {}
    }
    if (newIds.length) this.emit('fertig', newIds);
    if (typeof msg === 'function') msg = msg(); /* Meldung, die erst nach der Änderung feststeht */
    if (msg) toast(msg + (extra ? ' · ' + extra : ''), true);
  }
  /** geänderte Bücher für den Abgleich vormerken, speichern
   * @param before */
  diffWrite(before: Map<string, string>) {
    const seen = new Set();
    let n = 0; /* geänderte Bücher – für die Sicherungs-Warnung */
    for (const b of S.books) {
      seen.add(b.id);
      const o = before.get(b.id);
      if (!o) {
        markSet(b.id);
        n++;
        continue;
      }
      if (o === JSON.stringify(b)) continue;
      n++;
      const ob = JSON.parse(o);
      markUpd(
        b.id,
        Object.keys(b).filter(k => JSON.stringify((b as any)[k]) !== JSON.stringify(ob[k]))
      );
    }
    for (const id of before.keys())
      if (!seen.has(id)) {
        markDel(id);
        n++;
      }
    if (n) this.bkMerk();
    this.saveLocal();
    this.schedule();
  }
  undo() {
    const s = undoStack.pop();
    if (!s) return;
    const before = new Map(S.books.map(b => [b.id, JSON.stringify(b)]));
    const h0 = sum(S.books, heardOf);
    const o = JSON.parse(s);
    if (Array.isArray(o)) S.books = o.map(mk);
    else {
      S.books = o.b.map(mk);
      const p0 = JSON.stringify(paceOut());
      loadPace(o.p);
      if (JSON.stringify(paceOut()) !== p0) V.setDirty = true;
    }
    if (o && o.s && typeof o.s === 'object' && !Array.isArray(o)) {
      if (JSON.stringify(o.s) !== JSON.stringify(S.serSt)) {
        const t = Date.now(),
          n = {} as Record<string, {st: string; t: number; abo?: '' | 'merk' | 'wunsch'}>;
        /* zurückgenommene Reihen-Änderungen mit neuer Zeit, damit der Abgleich sie übernimmt */
        for (const k of new Set([...Object.keys(o.s), ...Object.keys(S.serSt)]))
          n[k] = {st: (o.s[k] && o.s[k].st) || '', t, ...(o.s[k] && o.s[k].abo ? {abo: o.s[k].abo} : {})};
        S.serSt = n;
        V.setDirty = true;
      }
    }
    if (o && o.l && typeof o.l === 'object' && !Array.isArray(o)) {
      if (JSON.stringify(o.l) !== JSON.stringify(S.log)) {
        S.log = o.l;
        V.setDirty = true;
      }
    } else {
      const dl = sum(S.books, heardOf) - h0;
      if (dl < 0) logDelta(dl);
    }
    this.diffWrite(before);
    render();
    toast('Rückgängig gemacht');
  }
  schedule() {
    clearTimeout(V.ftimer);
    V.ftimer = setTimeout(() => this.flush(), 600);
  }
  /* Gespeichert wird immer lokal (saveLocal); mit Google Drive wird zusätzlich abgeglichen */
  flush() {
    if (typeof DRV !== 'undefined' && DRV.on) {
      DRV.gen = (DRV.gen || 0) + 1;
      driveSchedule();
    }
  }
}
export const SP = new Speicher();
/* frühere Funktionen: rufen den Speicher auf */
export const saveLocal = () => SP.saveLocal();
export const change = (fn: () => void, msg?: string | (() => string)) => {
  SP.change(fn, msg);
  bkCheck();
};
export const diffWrite = (before: Map<string, string>) => SP.diffWrite(before);
export const undo = () => {
  SP.undo();
  bkCheck();
};
/* ---------- Hinweis „noch nicht gesichert“ (48 Stunden oder 20 Änderungen) ---------- */
export function bkCheck() {
  let bar = $('#bkbar');
  const due = !DEMO && !window.__bzNoBk && S.books.length > 0 && SP.bkDue();
  if (!due) {
    if (bar) bar.remove();
    return;
  }
  const drv = !!(DRV && DRV.on),
    n = SP.bk.n,
    t = `${n} ${n === 1 ? 'Änderung' : 'Änderungen'} noch nicht ${drv ? 'in Google Drive ' : ''}gesichert`;
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'bkbar';
    bar.className = 'upd';
    bar.setAttribute('role', 'status');
    bar.innerHTML = `<span></span><span class="bkb"><button type="button" id="bkgo">${drv ? 'Jetzt abgleichen' : 'Sicherung speichern'}</button><button type="button" id="bklater" class="sec">Später</button></span>`;
    document.body.appendChild(bar);
  }
  bar.querySelector('span').textContent = t;
}
export const schedule = () => SP.schedule();
export const flush = () => SP.flush();
export function start() {
  store.mode = 'local';
  {
    const e = $('#vno');
    if (e) e.textContent = vName(self.BZ_VERSION || '');
  }
  if (!S.spdH.length) speedLog(); /* Ausgangswert für den Geschwindigkeitsverlauf */
  render();
  bkCheck();
}

export function init() {
  SP.bkLoad();
  document.addEventListener('click', e => {
    const id = e.target && e.target.id;
    if (id === 'bklater') {
      SP.spaeter();
      bkCheck();
    } else if (id === 'bkgo') {
      if (DRV && DRV.on) driveSync(true);
      else bkDownload();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) bkCheck();
  });
  try {
    const d = JSON.parse(localStorage.getItem(LS) || 'null');
    if (d && Array.isArray(d.books)) {
      S.books = d.books.map(mk);
      S.speed = +d.speed || 1;
      loadPace(d);
      loadExtra(d);
      S.dismissed = Number.isFinite(+d.dismissed) ? +d.dismissed : -1;
      S.col = d.col && typeof d.col === 'object' ? d.col : {};
      if (Array.isArray(d.pend))
        for (const [id, op, fs] of d.pend) {
          if (typeof id !== 'string') continue;
          if (op === 'set') markSet(id);
          else if (op === 'del') markDel(id);
          else if (op === 'upd' && Array.isArray(fs))
            markUpd(
              id,
              fs.filter(f => typeof f === 'string').map(f => ({min: 'umfang', heard: 'stand'})[f] || f)
            );
        }
      if (d.dirty === true) V.setDirty = true;
    }
  } catch (e) {}
}
