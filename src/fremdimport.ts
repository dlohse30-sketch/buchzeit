/* BuchZeit – fremdimport: Tabellen aus StoryGraph, Goodreads und League of Comic Geeks übernehmen (Etappe 14c).
   Erkennt das Format an den Spaltennamen, prüft auf Dubletten und zeigt vorher „x vorhanden · y neu · z geändert“. */
import {wishEnd} from './grundlagen.js';
import {t} from './sprache.js';
import {S, mk, today} from './grundlagen.js';
import {WM, WY} from './modell.js';
import type {Book} from './modell.js';
type Wert = string | number | boolean;
type Aend = Record<string, Wert>;
import {ask, toast} from './fenster.js';
import {change} from './speichern.js';

import {HeftCode, Isbn} from './werte.js';
import {ImportVorschau} from './vorschau.js';

export type Quelle = 'goodreads' | 'storygraph' | 'locg';
export const QUELLE_NAME: Record<Quelle, string> = {
  goodreads: 'Goodreads',
  storygraph: 'StoryGraph',
  locg: 'League of Comic Geeks'
};
export type Eintrag = {
  title: string;
  author: string;
  series: string;
  medium: 'hoer' | 'lese';
  fmt: '' | 'ebook';
  umfang: number;
  status: 'open' | 'run' | 'done' | 'dnf' | '';
  done: string;
  rating: number;
  owned: boolean | undefined;
  rel: string;
  isbn: string;
  wish: boolean;
};

const kl = (s: string) =>
  String(s || '')
    .trim()
    .toLowerCase();
/** Format an den Spaltennamen erkennen @param kopf erste Zeile der Tabelle */
export function quelleErkennen(kopf: string[]): Quelle | null {
  const H = kopf.map(kl);
  const hat = (n: string) => H.includes(n);
  if (hat('exclusive shelf') || (hat('book id') && hat('my rating'))) return 'goodreads';
  if (hat('read status') && (hat('isbn/uid') || hat('star rating') || hat('authors'))) return 'storygraph';
  if (hat('series') && (hat('issue') || hat('issue #') || hat('issue number') || hat('#'))) return 'locg';
  return null;
}

/** „2024/03/15“, „2024-03-15“, „03/15/2024“ oder „15.03.2024“ → JJJJ-MM-TT */
export function datumAus(v: string) {
  v = String(v || '').trim();
  let m = v.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return `${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`;
  m = v.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return '';
}
const ziffern = (v: string) => String(v || '').replace(/[^0-9X]/gi, '');
/** Goodreads-Titel „Der Weg der Könige (Die Sturmlicht-Chroniken, #1)“ → Titel und Reihe */
export function titelReihe(t: string) {
  const m = String(t || '').match(/^(.*?)\s*\(([^()]+?),?\s*#(\d+(?:[.,]\d+)?)\)\s*$/);
  return m ? {title: m[1].trim(), series: `${m[2].trim()} ${m[3]}`} : {title: String(t || '').trim(), series: ''};
}
/** Format aus „Binding“ (Goodreads) bzw. „Format“ (StoryGraph, Comic Geeks) */
export function formatAus(v: string): {medium: 'hoer' | 'lese'; fmt: '' | 'ebook'} {
  const f = kl(v);
  if (/audio|audible|hörbuch|mp3/.test(f)) return {medium: 'hoer', fmt: ''};
  if (/digital|kindle|e-?book|epub|nook|kobo/.test(f)) return {medium: 'lese', fmt: 'ebook'};
  return {medium: 'lese', fmt: ''};
}

/** Zeilen einer fremden Tabelle in Einträge umwandeln @param rows Tabelle mit Kopfzeile @param q erkanntes Format */
export function eintraegeAus(rows: string[][], q: Quelle): Eintrag[] {
  const H = rows[0].map(kl);
  const sp = (...n: string[]) => {
    for (const x of n) {
      const i = H.indexOf(x);
      if (i >= 0) return i;
    }
    return -1;
  };
  const out: Eintrag[] = [];
  for (const r of rows.slice(1)) {
    const g = (i: number) => (i >= 0 ? String(r[i] ?? '').trim() : '');
    const e: Eintrag = {
      title: '',
      author: '',
      series: '',
      medium: 'lese',
      fmt: '',
      umfang: 0,
      status: '',
      done: '',
      rating: 0,
      owned: undefined,
      rel: '',
      isbn: '',
      wish: false
    };
    if (q === 'goodreads') {
      Object.assign(e, titelReihe(g(sp('title'))));
      e.author = g(sp('author'));
      Object.assign(e, formatAus(g(sp('binding'))));
      e.umfang = e.medium === 'lese' ? parseInt(g(sp('number of pages')), 10) || 0 : 0;
      const sh = kl(g(sp('exclusive shelf')));
      e.status =
        sh === 'read' ? 'done' : sh === 'currently-reading' ? 'run' : sh === 'to-read' ? 'open' : sh ? 'open' : '';
      e.wish = sh === 'to-read';
      e.done = e.status === 'done' ? datumAus(g(sp('date read'))) : '';
      e.rating = Math.max(0, Math.min(5, parseInt(g(sp('my rating')), 10) || 0));
      const oc = g(sp('owned copies'));
      e.owned = oc ? +oc > 0 : undefined;
      /* OOP 1: nur gültige ISBN (Prüfziffer) übernehmen */
      e.isbn = [ziffern(g(sp('isbn13'))), ziffern(g(sp('isbn')))].find(x => Isbn.gueltig(x)) || '';
    } else if (q === 'storygraph') {
      e.title = g(sp('title'));
      e.author = g(sp('authors')).split(',')[0].trim();
      Object.assign(e, formatAus(g(sp('format'))));
      const st = kl(g(sp('read status')));
      e.status =
        st === 'read'
          ? 'done'
          : st === 'currently-reading'
            ? 'run'
            : st === 'did-not-finish'
              ? 'dnf'
              : st === 'to-read'
                ? 'open'
                : st
                  ? 'open'
                  : '';
      e.wish = st === 'to-read';
      e.done = e.status === 'done' || e.status === 'dnf' ? datumAus(g(sp('last date read'))) : '';
      e.rating = Math.max(
        0,
        Math.min(5, Math.round((parseFloat(g(sp('star rating')).replace(',', '.')) || 0) * 2) / 2)
      );
      const ow = kl(g(sp('owned?', 'owned')));
      e.owned = ow ? /^(yes|true|ja|1)$/.test(ow) : undefined;
      const id = ziffern(g(sp('isbn/uid')));
      e.isbn = Isbn.gueltig(id) ? id : '';
    } else {
      /* League of Comic Geeks: Serie und Heftnummer; Titel ggf. aus beidem */
      const ser = g(sp('series', 'series name')),
        nr = g(sp('issue', 'issue #', 'issue number', '#')).replace(/^#/, '');
      const ti = g(sp('title', 'name', 'issue title'));
      e.title = ti && kl(ti) !== kl(ser) ? ti : `${ser}${nr ? ' #' + nr : ''}`;
      e.series = ser ? `${ser}${nr ? ' ' + nr : ''}` : '';
      e.author = g(sp('writer', 'writers', 'creators', 'author'))
        .split(/[,;]/)[0]
        .trim();
      Object.assign(e, formatAus(g(sp('format'))));
      e.rel = datumAus(g(sp('release date', 'date', 'store date', 'cover date')));
      const rd = kl(g(sp('read', 'read status')));
      const gelesen = /^(yes|true|1|read|x)$/.test(rd);
      const wl = kl(g(sp('wish list', 'wishlist', 'wish')));
      e.wish = /^(yes|true|1|x)$/.test(wl);
      e.status = gelesen ? 'done' : 'open';
      e.done = gelesen ? datumAus(g(sp('date read', 'read date'))) : '';
      e.rating = Math.max(
        0,
        Math.min(5, Math.round((parseFloat(g(sp('rating', 'my rating')).replace(',', '.')) || 0) * 2) / 2)
      );
      const ow = kl(g(sp('owned', 'in collection', 'collection')));
      e.owned = ow ? /^(yes|true|1|x)$/.test(ow) : undefined;
      /* eigene Heft-Regel (UPC, UPC mit Heft-Zusatz, ISBN); andere Codes wie bisher, nur ungeprüft */
      const hc = HeftCode.aus(ziffern(g(sp('upc', 'isbn'))));
      e.isbn = hc ? hc.text : '';
    }
    if (e.title) out.push(e);
  }
  return out;
}

const norm = (s: string) =>
  String(s || '')
    .toLowerCase()
    .replace(/[„“"'’.,:;!?()–-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
/** schon vorhandenes Buch zu einem Eintrag suchen (ISBN, Reihe+Band oder Titel+Autor) */
export function passendesBuch(e: Eintrag, belegt: Set<string>) {
  const frei = S.books.filter(b => !b.reOf && !belegt.has(b.id));
  if (e.isbn) {
    const b = frei.find(x => x.isbn && x.isbn === e.isbn);
    if (b) return b;
  }
  if (e.series) {
    const b = frei.find(x => norm(x.series) === norm(e.series) && x.medium === e.medium);
    if (b && (!e.author || !b.author || norm(b.author) === norm(e.author))) return b;
  }
  return (
    frei.find(
      x =>
        norm(x.title) === norm(e.title) &&
        x.medium === e.medium &&
        (!e.author || !x.author || norm(x.author) === norm(e.author))
    ) || null
  );
}
/** Was sich bei einem vorhandenen Buch ändern würde (nur Felder, die die Tabelle kennt und die abweichen) */
export function aenderungen(b: Book, e: Eintrag): Aend {
  const d: Aend = {},
    bb = b as unknown as Record<string, Wert>;
  const set = (k: string, v: Wert) => {
    if (v !== '' && v !== undefined && v !== 0 && bb[k] !== v) d[k] = v;
  };
  /* Status nur nach vorn: gelesen/abgebrochen gewinnt, „offen“ überschreibt nie einen Fortschritt */
  if (e.status === 'done' && b.status !== 'done') d.status = 'done';
  if (e.status === 'dnf' && b.status !== 'done' && b.status !== 'dnf') d.status = 'dnf';
  if (e.status === 'run' && b.status === 'open') d.status = 'run';
  if (e.done && (d.status || b.status === 'done' || b.status === 'dnf') && b.done !== e.done) d.done = e.done;
  set('rating', e.rating);
  if (!b.author) set('author', e.author);
  if (!b.series) set('series', e.series);
  if (!b.umfang) set('umfang', e.umfang);
  if (!b.isbn) set('isbn', e.isbn);
  if (!b.rel) set('rel', e.rel);
  if (e.medium === 'lese' && e.fmt && !b.fmt) set('fmt', e.fmt);
  if (e.owned === true && !b.owned) d.owned = true;
  return d;
}
/** Plan für den Import: neu, geändert, schon vorhanden */
export function importPlan(liste: Eintrag[]) {
  const belegt = new Set<string>(),
    neu: Eintrag[] = [],
    geaendert: {b: Book; e: Eintrag; d: Aend}[] = [],
    gleich: Eintrag[] = [];
  const gesehen = new Set<string>();
  for (const e of liste) {
    const k = e.isbn || norm(e.series) + '|' + norm(e.title) + '|' + norm(e.author);
    if (gesehen.has(k)) continue; /* Dublette innerhalb der Tabelle */
    gesehen.add(k);
    const b = passendesBuch(e, belegt);
    if (!b) {
      neu.push(e);
      continue;
    }
    belegt.add(b.id);
    const d = aenderungen(b, e);
    if (Object.keys(d).length) geaendert.push({b, e, d});
    else gleich.push(e);
  }
  return {neu, geaendert, gleich};
}
/** neuen Eintrag als Buch: gelesen → Monat des Lesedatums, „will ich lesen“ → Merkliste, sonst aktueller Monat */
export function buchAus(e: Eintrag) {
  const t = today(),
    d = e.done || (e.status === 'done' || e.status === 'dnf' ? t : '');
  const o: Record<string, Wert> = {
    title: e.title,
    author: e.author,
    series: e.series,
    medium: e.medium,
    fmt: e.fmt,
    umfang: e.umfang,
    status: e.status || 'open',
    done: d,
    rating: e.rating,
    owned: !!e.owned,
    rel: e.rel,
    isbn: e.isbn
  };
  if (o.status === 'done' && o.umfang) o.stand = o.umfang;
  if (d) {
    o.year = +d.slice(0, 4);
    o.month = +d.slice(5, 7);
  } else if (e.wish || (e.status === 'open' && !e.rel)) {
    o.year = WY;
    o.month = WM;
    o.pinned = true;
    o.order = wishEnd();
  } else if (e.rel && e.rel > t) {
    o.year = +e.rel.slice(0, 4);
    o.month = +e.rel.slice(5, 7);
  }
  if (o.medium === 'lese') o.src = o.owned || e.fmt === 'ebook' ? 'kauf' : '';
  else o.src = 'aud';
  return mk(o);
}

/** Tabelle aus einer anderen App übernehmen; true = erkannt (auch wenn abgebrochen) @param rows @param q */
export async function fremdImport(rows: string[][], q: Quelle): Promise<boolean> {
  const liste = eintraegeAus(rows, q);
  if (!liste.length) {
    toast(t('fi.keine', {q: QUELLE_NAME[q]}));
    return true;
  }
  const P = importPlan(liste),
    VS = ImportVorschau.ausPlan(P); /* OOP 4: einheitliche Vorschau */
  const nL = P.neu.filter(e => e.medium === 'lese').length,
    nH = P.neu.length - nL,
    nW = P.neu.filter(e => !e.done && (e.wish || (e.status === 'open' && !e.rel))).length;
  const bsp = (a: string[]) =>
    a.length ? ` (${t('fi.zB', {x: `${a.slice(0, 3).join(', ')}${a.length > 3 ? ' …' : ''}`})})` : '';
  const msg =
    `${t('fi.stand', {a: VS.schonDa, b: VS.neu, c: VS.geaendert})}\n\n` +
    (P.neu.length
      ? `${t('fi.neu')}${bsp(P.neu.map(e => '„' + e.title + '“'))}: ${nL ? t('fi.nLesen', {n: nL}) : ''}${nL && nH ? ', ' : ''}${nH ? t('fi.nHoer', {n: nH}) : ''}${nW ? `, ${t('fi.davonMerk', {n: nW})}` : ''}. ${t('fi.gelesen')} `
      : '') +
    (P.geaendert.length
      ? `${t('fi.geaendert')}${bsp(P.geaendert.map(x => '„' + x.b.title + '“'))}: ${t('fi.nurLeer')} `
      : '') +
    t('m.undo');
  if (!P.neu.length && !P.geaendert.length) {
    toast(t('fi.alles', {n: P.gleich.length, q: QUELLE_NAME[q]}));
    return true;
  }
  if (!(await ask(t('fi.frage', {q: QUELLE_NAME[q]}), msg, t('allg.uebernehmen')))) return true;
  change(() => {
    for (const e of P.neu) S.books.push(buchAus(e));
    for (const {b, d} of P.geaendert) {
      Object.assign(b, d);
      if (d.status === 'done' && b.umfang) b.stand = b.umfang;
      if (d.done && (b.status === 'done' || b.status === 'dnf')) {
        b.year = +b.done.slice(0, 4);
        b.month = +b.done.slice(5, 7);
        b.pinned = false;
      }
    }
  });
  toast(t('fi.ok', {q: QUELLE_NAME[q], a: P.neu.length, b: P.geaendert.length}));
  return true;
}
