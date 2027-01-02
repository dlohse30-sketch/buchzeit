/* BuchZeit – speichern */
import {kaeufeZurueck} from './buchungen.js';
import {vName} from './versionen.js';
import {logDelta} from './grundlagen.js';
import {speedLog} from './grundlagen.js';
import {anschliessen, driveAn, driveGeaendert, driveAbgleich} from './anschluss.js';
import {bkDownload} from './anschluss.js';
import {render} from './anschluss.js';
import {EigeneListe, Listenverzeichnis, listenSchluessel} from './listen.js';
import {BuchFertigEvent, EREIGNISSE} from './ereignisse.js';
import {ABGLEICH, GERAET, VERLAUF} from './ablage.js';
import {buchAenderungen, nachAenderungMeldung} from './aenderung.js';
import {t, tn} from './sprache.js';

import {DEMO, curK, isWish} from './grundlagen.js';
import {V} from './zustand.js';
import {Book} from './modell.js';
import {
  $,
  LS,
  S,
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
  today
} from './grundlagen.js';
import {ask, toast} from './fenster.js';

/* ---------- Speichern ---------- */

/* ---------- OOP 5: Migrationen an einer Stelle (jede prüft selbst, ob sie nötig ist, und läuft höchstens einmal) ---------- */
export interface Migration {
  name: string;
  /** true, wenn etwas geändert wurde */ lauf: () => boolean;
}
export const MIGRATIONEN: Migration[] = [
  /* Bücher ohne Quelle stammen aus der Zeit, als es nur Audible gab */
  {name: 'quelle-audible', lauf: () => migrateSrc()},
  /* hardcover-ideen 1b: Verzeichnis der eigenen Listen und Tags der Bücher abgleichen (idempotent, siehe listen.ts) */
  {name: 'eigene-listen', lauf: () => listenAbgleichen()}
];
export function listenAbgleichen() {
  if (store.mode === 'loading') return false;
  const vor = JSON.stringify(Listenverzeichnis.json(S.ls));
  const r = S.listen().abgleichen();
  for (const b of r.buecher) markUpd(b.id, ['tags']);
  /* Etappe 51: Tier-Listen-Filter wandern mit. Ohne neue Zeit – jedes Gerät leitet das selbst ab, so verdrängt die
     Anpassung keine jüngeren Plätze von einem anderen Gerät */
  const um = S.listen().umbenannt(),
    tot = S.listen().geloescht();
  let tiers = false;
  for (const T of S.tiers) {
    /* Etappe 52: Liste gelöscht → der Filter entfällt mit Hinweis, die Plätze bleiben; kommt sie zurück, gilt er wieder */
    if (T.fw && !T.filter.tag && !tot.has(listenSchluessel(T.fw))) {
      if (S.listen().gibtEs(T.fw)) T.filter.tag = T.fw;
      delete T.fw;
      tiers = true;
    }
    if (T.filter.tag && tot.has(listenSchluessel(T.filter.tag))) {
      T.fw = T.filter.tag;
      delete T.filter.tag;
      tiers = true;
    }
    const n = T.filter && T.filter.tag ? um.get(listenSchluessel(T.filter.tag)) : undefined;
    if (!n) continue;
    T.filter.tag = n;
    tiers = true;
  }
  if (!tiers && !r.buecher.length && JSON.stringify(Listenverzeichnis.json(S.ls)) === vor) return false;
  ABGLEICH.offen = true;
  saveLocal();
  schedule();
  return true;
}
export function migrateSrc() {
  if (S.srcMig || !S.books.length || store.mode === 'loading') return false;
  for (const b of S.books)
    if (!b.src) {
      b.src = 'aud';
      markUpd(b.id, ['src']);
    }
  S.srcMig = true;
  ABGLEICH.offen = true;
  saveLocal();
  schedule();
  return true;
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
/** was auf dem Gerät liegt (Auszug) */
export interface GeraeteStand {
  books: unknown[];
  speed?: number;
  dirty?: boolean;
  [k: string]: unknown;
}
/** Schnappschuss für Rückgängig */
export interface Schnappschuss {
  b: unknown[];
  p: unknown;
  l: Record<string, number>;
  s: Record<string, unknown>;
  /** eigene Listen (hardcover-ideen 1b) */ ls?: Record<string, unknown>;
}
export class Speicher {
  /** .46: Datenhaltung – Gerätespeicher, Rückgängig-Verlauf, „noch nicht abgeglichen“ (ablage.ts) */
  geraet = GERAET;
  verlauf = VERLAUF;
  abgleich = ABGLEICH;
  bk: {at: number; n: number; first: number; later: number};
  constructor() {
    /** Sicherungsstand: at zuletzt gesichert, n Änderungen seitdem, first erste davon, later „Später“ bis */
    this.bk = {at: 0, n: 0, first: 0, later: 0};
  }
  /* ---------- OOP 5: Repository – Stand lesen, schreiben, Schnappschuss, Migrationen ---------- */
  /** gespeicherten Stand dieses Geräts lesen (null: keiner oder kaputt) */
  lesen() {
    return this.geraet.lesen<GeraeteStand>(LS);
  }
  /** Schnappschuss für ↶: Bücher, Tempo, Hörprotokoll, Reihen-Stand */
  schnappschuss(): Schnappschuss {
    return {b: S.books, p: paceOut(), l: S.log, s: S.serSt, ls: Listenverzeichnis.json(S.ls)};
  }
  /** alle Migrationen der Reihe nach; true, wenn eine etwas geändert hat */
  migrieren() {
    let n = false;
    for (const m of MIGRATIONEN)
      try {
        if (m.lauf()) n = true;
      } catch (e) {}
    return n;
  }
  /* ---------- Sicherungsstand ---------- */
  bkLoad() {
    try {
      const o = GERAET.lesen<Record<string, unknown>>(BK);
      if (o && typeof o === 'object')
        this.bk = {at: +o.at || 0, n: +o.n || 0, first: +o.first || 0, later: +o.later || 0};
    } catch (e) {}
  }
  bkSave() {
    GERAET.schreiben(BK, this.bk);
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
  /** Etappe 58: an die Sicherung erinnern (abschaltbar, je Gerät) */
  get bkErinnern() {
    try {
      return GERAET.text('buchzeit.bkaus') !== '1';
    } catch (e) {
      return true;
    }
  }
  set bkErinnern(an: boolean) {
    try {
      GERAET.textSetzen('buchzeit.bkaus', an ? '0' : '1');
    } catch (e) {}
  }
  /** Warnung fällig? @param now */
  bkDue(now: number = Date.now()) {
    const b = this.bk;
    if (!this.bkErinnern || !b.n || now < b.later) return false;
    return b.n >= BK_N || now - b.first >= BK_H * 3600e3;
  }
  /* ---------- Speichern und Ändern ---------- */
  saveLocal() {
    try {
      GERAET.schreibenOderFehler(LS, {
        books: S.books,
        speed: S.speed,
        col: S.col,
        ...paceOut(),
        ...extraOut(),
        dismissed: S.dismissed,
        pend: pendOut(),
        dirty: ABGLEICH.offen
      });
      if (V.full) {
        V.full = false;
        toast(t('sp2.wieder'));
      }
      return true;
    } catch (e) {
      /* Speicher voll (QuotaExceededError): sichtbar warnen statt still Daten zu verlieren */
      if (!V.full) {
        V.full = true;
        ask(t('sp2.vollT'), t('sp2.vollText'), t('sp2.verstanden'));
      }
      return false;
    }
  }
  /** Änderung mit Rückgängig, Hörprotokoll, Erfolgen und Abgleich
   * @param fn @param msg */
  change(fn: () => void, msg?: string | (() => string)) {
    this.verlauf.merken(this.schnappschuss());
    const before = new Map(S.books.map(b => [b.id, JSON.stringify(b)]));
    fn();
    for (const b of S.books) Book.adopt(b); /* neu angelegte einfache Objekte zur Klasse machen */
    wishFix();
    const newIds = buchAenderungen(before);
    this.diffWrite(before);
    render();
    const extra = nachAenderungMeldung(before, newIds);
    if (newIds.length) EREIGNISSE.melden(new BuchFertigEvent(newIds, today()));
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
    const o = this.verlauf.zurueck<Schnappschuss | any[]>() as any;
    if (!o) return;
    const before = new Map(S.books.map(b => [b.id, JSON.stringify(b)]));
    const h0 = sum(S.books, heardOf);
    if (Array.isArray(o)) S.books = o.map(mk);
    else {
      S.books = o.b.map(mk);
      const p0 = JSON.stringify(paceOut());
      loadPace(o.p);
      if (JSON.stringify(paceOut()) !== p0) ABGLEICH.offen = true;
    }
    if (o && o.s && typeof o.s === 'object' && !Array.isArray(o)) {
      if (JSON.stringify(o.s) !== JSON.stringify(S.serSt)) {
        const t = Date.now(),
          n = {} as Record<string, {st: string; t: number; abo?: '' | 'merk' | 'wunsch'}>;
        /* zurückgenommene Reihen-Änderungen mit neuer Zeit, damit der Abgleich sie übernimmt */
        for (const k of new Set([...Object.keys(o.s), ...Object.keys(S.serSt)]))
          n[k] = {st: (o.s[k] && o.s[k].st) || '', t, ...(o.s[k] && o.s[k].abo ? {abo: o.s[k].abo} : {})};
        S.serSt = n;
        ABGLEICH.offen = true;
      }
    }
    /* eigene Listen zurücknehmen: geänderte Einträge mit neuer Zeit, damit der Abgleich sie übernimmt */
    if (o && o.ls && typeof o.ls === 'object' && !Array.isArray(o)) {
      const alt = Listenverzeichnis.aus(o.ls),
        t = Date.now(),
        n = {...S.ls};
      for (const k of new Set([...Object.keys(alt), ...Object.keys(S.ls)])) {
        const a = alt[k],
          j = S.ls[k];
        if (JSON.stringify(a ? a.json() : null) === JSON.stringify(j ? j.json() : null)) continue;
        /* ↶ ist bewusst: eine gelöschte Liste kommt zurück (neu), ein zurückgenommener Name bleibt als früherer gemerkt */
        n[k] = new EigeneListe(
          a
            ? {
                ...a.json(),
                t,
                a: [...(a.a || []), ...(j ? [...(j.a || []), j.n] : [])],
                ...(j && j.del && !a.del ? {neu: t} : {})
              }
            : {...(j as EigeneListe).json(), del: true, t}
        );
      }
      S.ls = n;
      ABGLEICH.offen = true;
    }
    /* Etappe 63: „Gekauft“ zurückgenommen – Eintrag und eingelöstes Guthaben auch */
    const k = kaeufeZurueck(S.buchungen, id => S.books.some(b => b.id === id && b.owned), Date.now());
    if (k.geaendert) {
      S.buchungen = k.neu;
      if (k.guthaben) S.cred = {...S.cred, n: Math.min(99, S.cred.n + k.guthaben)};
      ABGLEICH.offen = true;
    }
    if (o && o.l && typeof o.l === 'object' && !Array.isArray(o)) {
      if (JSON.stringify(o.l) !== JSON.stringify(S.log)) {
        S.log = o.l;
        ABGLEICH.offen = true;
      }
    } else {
      const dl = sum(S.books, heardOf) - h0;
      if (dl < 0) logDelta(dl);
    }
    this.diffWrite(before);
    render();
    toast(t('sp2.undo'));
  }
  schedule() {
    clearTimeout(V.ftimer);
    V.ftimer = setTimeout(() => this.flush(), 600);
  }
  /* Gespeichert wird immer lokal (saveLocal); mit Google Drive wird zusätzlich abgeglichen */
  flush() {
    driveGeaendert();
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
  const drv = driveAn(),
    n = SP.bk.n,
    tx = tn(drv ? 'sp2.bkD' : 'sp2.bk', n, {n});
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'bkbar';
    bar.className = 'upd';
    bar.setAttribute('role', 'status');
    bar.innerHTML = `<span></span><span class="bkb"><button type="button" id="bkgo">${t(drv ? 'sp2.abgleichen' : 'sp2.sichern')}</button><button type="button" id="bklater" class="sec">${t('allg.spaeter')}</button></span>`;
    document.body.appendChild(bar);
  }
  bar.querySelector('span').textContent = tx;
}
export const schedule = () => SP.schedule();
anschliessen({saveLocal: () => saveLocal(), schedule});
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
      if (driveAn()) driveAbgleich(true);
      else bkDownload();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) bkCheck();
  });
  try {
    const d = SP.lesen() as any;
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
      if (d.dirty === true) ABGLEICH.offen = true;
    }
  } catch (e) {}
}
