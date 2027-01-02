/* BuchZeit – grundlagen */
import {AehnlichPruefer} from './aehnlich.js';
import {MonatKey} from './werte.js';
import {qMerge} from './anschluss.js';
import {saveLocal, schedule} from './anschluss.js';
import {ABGLEICH, GERAET} from './ablage.js';
import type {Buchartig} from './typen.js';
import {V} from './zustand.js';
import {inAllenSprachen, locale, t, tn, zahl} from './sprache.js';
import type {Schluessel} from './lang/de.js';
import {Book, WY, WM} from './modell.js';
import {Bibliothek} from './bibliothek.js';

export const $ = (s: string) => document.querySelector(s);
export const esc = (s: string) =>
  String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
export const MN: string[] = [];
export const MS: string[] = [];
/* Monatsnamen aus der Sprachdatei (Etappe 20) – beim Sprachwechsel neu gefüllt */
export function monateFuellen() {
  MN.splice(0, 12, ...Array.from({length: 12}, (_, i) => t(('m.' + (i + 1)) as Schluessel)));
  MS.splice(0, 12, ...Array.from({length: 12}, (_, i) => t(('ms.' + (i + 1)) as Schluessel)));
  try {
    quellenFuellen();
  } catch (e) {}
}
monateFuellen();
export const ST = [
  ['open', 'st.open'],
  ['run', 'st.run'],
  ['pause', 'st.pause'],
  ['done', 'st.done'],
  ['dnf', 'st.dnf']
];
export const FI = [
  ['all', 'h.alle'],
  ['open', 'st.open'],
  ['run', 'st.run'],
  ['pause', 'st.pause'],
  ['done', 'st.done'],
  ['owned', 'fi.owned'],
  ['aud', 'fi.aud'],
  ['spo', 'fi.spo'],
  ['dnf', 'st.dnf'],
  ['chk', 'chip.pruefen']
];
/* Probemodus: Beispieldaten unter eigenem Schlüssel, nur für diese Sitzung – der eigene Plan bleibt unberührt */
export const DEMO = (() => {
  try {
    if (sessionStorage.getItem('bzDemo') === '1' && GERAET.text('buchzeit.demo')) return true;
    GERAET.entfernen('buchzeit.demo');
    sessionStorage.removeItem('bzDemo');
  } catch (e) {}
  return false;
})();
export const LS = DEMO ? 'buchzeit.demo' : 'buchzeit.v1';

/* neues Buch mit geprüften Feldern – siehe Book in modell.js */
export const mk = (o?: Record<string, any>) => new Book(o);

/* der ganze gespeicherte Stand – siehe Bibliothek in bibliothek.js */
export const S = new Bibliothek();
/* Einstellungen laden: Bibliothek.laden, dazu die Monatsaufgaben */
export function loadExtra(d: Record<string, any>) {
  if (!d) return;
  S.laden(d);
  if (d.qst && typeof qMerge === 'function')
    try {
      qMerge(d.qst);
    } catch (e) {}
}
export const logFixMerge = (f: Record<string, {v: number; t: number}>) => S.logFixMerge(f);
export const logFixApply = () => S.logFixApply();
/* Reihen-Status lesen: '' (aktiv), 'pause' oder 'end' */
/* Anteil des Monats, der bis heute gehört sein sollte. Im Monat der Einrichtung zählt erst ab diesem Tag. */
export function expFrac(k: number, day: number, dim: number) {
  const o = S.onbAt;
  if (o && +o.slice(0, 4) * 12 + +o.slice(5, 7) - 1 === k) {
    const s0 = +o.slice(8, 10);
    if (s0 > 1) return Math.max(0, day - s0) / (dim - s0 + 1);
  }
  return day / dim;
}
/* Suche: Titel, Autor, Sprecher, Reihe, Genre, Notiz, Geschenk von */
export const qHit = (b: Buchartig, q: string) =>
  !q ||
  [b.title, b.author, b.narrator, b.series, b.genre, genreName(b.genre), b.note, b.giftFrom]
    .join(' ')
    .toLowerCase()
    .includes(q);
/* Einfacher Modus: gewählt oder (ohne Wahl) eine ganz neue, leere App */
export const simple = () => S.simple();
export const serState = (k: string) => S.serState(k);
export const extraOut = () => S.extras();
export const loadPace = (d: Record<string, any>) => d && S.ladeTempo(d);

export const C = () => (V.rp ? V.rp.d : S);
export const dimK = (k: number) => new Date(Math.floor(k / 12), (k % 12) + 1, 0).getDate();
export const facK = (k: number) => +C().seas[(k % 12) + 1] || 1;
export const paceOut = () => S.tempo();
export const T = new Date();
export const view = {y: T.getFullYear(), m: T.getMonth() + 1};

export const store = {mode: 'loading'};
export const pending = new Map();
export const pf = new Map();
export function markSet(id: string) {
  pending.set(id, 'set');
  pf.delete(id);
}
export function markDel(id: string) {
  pending.set(id, 'del');
  pf.delete(id);
}
export function markUpd(id: string, fields: Iterable<string>) {
  const p = pending.get(id);
  if (p === 'set' || p === 'del') return;
  pending.set(id, 'upd');
  const x = pf.get(id) || new Set();
  for (const f of fields) x.add(f);
  pf.set(id, x);
}
export const pendOut = () => [...pending].map(([id, op]) => [id, op, op === 'upd' ? [...(pf.get(id) || [])] : null]);

/** Monatsschlüssel wie MonatKey.k (hier ohne Objekt, weil der Planer das sehr oft rechnet) */
export const ymi = (y: number, m: number) => y * 12 + m - 1;
export const curK = () => {
  const t = new Date();
  return ymi(t.getFullYear(), t.getMonth() + 1);
};
export const kOf = (b: Buchartig) => ymi(b.year, b.month);
export const serKey = (b: Buchartig) => {
  const s = ((b && b.series) || '').trim(),
    k = s
      .replace(/\s*\([^)]*\)\s*$/, '')
      .replace(/[\s,:–-]*(?:band|bd\.?|teil|buch|vol\.?|nr\.?)?\s*\d+(?:[.,]\d+)?\s*$/i, '')
      .trim();
  return k || s;
};
export const rootOf = (b: Buchartig) => b.reOf || b.id;
export const preferOpen = <T extends Buchartig>(b: T): T | Book => {
  if (!b || isOpen(b)) return b;
  const r = rootOf(b);
  return S.books.find(x => isOpen(x) && rootOf(x) === r) || b;
};
/* Merkliste: Bücher ohne Monat. Gespeichert im Platzhalter-Monat Dezember 2199 und fest (pinned) –
   so schiebt auch eine ältere App-Version sie nie in einen echten Monat. Sie zählen nirgends als geplant. */
export const WK = WY * 12 + WM - 1;
/* frühere Funktionen: rufen die Methoden von Book auf (gehen auch für einfache Objekte) */
const P = Book.prototype;
export const isWish = (b: Buchartig) => !!b && P.isWish.call(b);
export const isOpen = (b: Buchartig) => P.isOpen.call(b);
export const isOpenW = (b: Buchartig) => P.isOpenW.call(b);
export const wishList = () => S.wishList();
export const SRC = [
  ['aud', 'Audible', 'AUD'],
  ['spo', 'Spotify', 'SPO'],
  ['oth', 'Andere', 'AND']
];
/* Quellen fürs Lesen (Etappe 14a) */
export const SRC_LESEN = [
  ['kauf', 'Gekauft', 'GEK'],
  ['ku', 'Kindle Unlimited', 'KU'],
  ['abo', 'Abo', 'ABO'],
  ['bib', 'Bücherei', 'BÜC'],
  ['leih', 'Geliehen', 'LEI'],
  ['oth', 'Andere', 'AND']
];
/* Anzeigenamen der Quellen in der gewählten Sprache (Kürzel bleiben gleich) */
function quellenFuellen() {
  for (const q of [...SRC, ...SRC_LESEN]) q[1] = t(('src.' + q[0]) as Schluessel);
}
quellenFuellen();
/** Quellen passend zum Medium des Buchs */
export const srcListe = (b?: Buchartig) => (b && b.medium === 'lese' ? SRC_LESEN : SRC);
/** Eintrag der Quelle eines Buchs ([Kürzel, Name, Abkürzung]) */
export const srcVon = (b: Buchartig) => srcListe(b).find(x => x[0] === b.src);
export const srcName = (k: string) => ([...SRC, ...SRC_LESEN].find(x => x[0] === k) || [, ''])[1];
/* Spotify-Kontingent: zählt nur Hörbuch+ (nicht Album, nicht gekauft) */
export const spoPlus = (b: Buchartig) => b.src === 'spo' && !b.owned && b.spoT !== 'album';
export const spoNeed = (k: number) =>
  sum(
    S.books.filter(b => kOf(b) === k && spoPlus(b) && b.status !== 'dnf'),
    planOf
  );
/* Sammelband: nur einmal kaufen – beim ersten offenen Teil, solange keiner gekauft ist */
export const audBuy = (b: Buchartig) =>
  b.src === 'aud' && !b.owned && isOpen(b) && (!b.cid || typeof colBuyer !== 'function' || colBuyer(b.cid) === b);
export const persist = () => {
  ABGLEICH.offen = true;
  saveLocal();
  schedule();
};
export const today = () => {
  const t = new Date();
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
};
export const rem = (b: Buchartig) => P.rest.call(b);
export const heardOf = (b: Buchartig) => P.fortschritt.call(b);
export const planOf = (b: Buchartig) => P.planUmfang.call(b);
export const sum = <T>(a: T[], f: (b: T) => number): number => a.reduce((s, b) => s + f(b), 0);
export const fmt = (x: number) => {
  x = Math.round(x);
  const h = Math.floor(x / 60),
    m = x % 60;
  const S_ = t('e.h'),
    M_ = t('e.min');
  return h ? (m ? `${h} ${S_} ${m} ${M_}` : `${h} ${S_}`) : `${m} ${M_}`;
};
export const hm = (x: number) => {
  x = Math.round(x);
  return Math.floor(x / 60) + ':' + String(x % 60).padStart(2, '0');
};
export const hrs = (x: number) => zahl(x / 60, {maximumFractionDigits: x < 600 ? 1 : 0}) + ' ' + t('e.std');
export const spT = () => S.speed.toLocaleString(locale(), {minimumFractionDigits: 1, maximumFractionDigits: 2}) + '×';
export const find = (id: string) => S.find(id);
export const inMonth = (y: number, m: number) =>
  S.books.filter(b => b.year === y && b.month === m).sort((a, b) => a.order - b.order);
export const endOrder = (y: number, m: number, ex?: string) => {
  const o = inMonth(y, m)
    .filter(b => b.id !== ex)
    .map(b => b.order);
  return (o.length ? Math.max(...o) : 0) + 1000;
};
/** Notiz einer geschätzten oder fehlenden Länge (in jeder Sprache) */
export const isEst = (n?: string) =>
  [...inAllenSprachen('est.geschaetzt'), ...inAllenSprachen('est.fehlt')].some(w => (n || '').includes(w));
export const dayNum = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 864e5);
};
export const serNum = (b: Buchartig) => {
  const m = String((b && b.series) || '').match(/(\d+(?:[.,]\d+)?)\s*\)?\s*$/);
  return m ? parseFloat(m[1].replace(',', '.')) : NaN;
};
export function seqIssue(b: Buchartig) {
  const n = serNum(b);
  if (!(n >= 1) || b.reOf || !isOpen(b)) return null;
  const s = serKey(b),
    k = kOf(b);
  if (serState(s)) return null; /* pausierte oder beendete Reihe: keine Hinweise */
  let w = null;
  for (const x of S.books) {
    if (x === b || x.reOf || !isOpen(x) || serKey(x) !== s) continue;
    const m = serNum(x);
    if (!(m >= 1 && m < n)) continue;
    const kx = kOf(x);
    if (kx > k || (kx === k && x.order > b.order)) {
      if (w === null || m < w) w = m;
    }
  }
  return w;
}
export function issues(b: Buchartig) {
  const r = {lvl: 0, est: false, noLen: false, stale: false, over: false, seq: null as number | null};
  if (b.status === 'done' || b.status === 'dnf') return r;
  const cur = curK(),
    k = kOf(b),
    near = k <= cur + 1;
  r.noLen = !b.umfang;
  r.est = !r.noLen && isEst(b.note);
  r.stale = b.status === 'run' && (!b.upd || dayNum(today()) - dayNum(b.upd) > 7);
  r.over = k < cur;
  r.seq = seqIssue(b);
  if (r.seq !== null || r.stale || r.over || ((r.noLen || r.est) && near)) r.lvl = 2;
  else if (r.noLen || r.est) r.lvl = 1;
  return r;
}
export const fdate = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(locale());
};

/* ---------- Doppelte Bücher erkennen ---------- */
export const dupKey = (t: string) =>
  String(t || '')
    .toLowerCase()
    .replace(/[([].*?[)\]]/g, ' ')
    .replace(/\b(band|bd|teil|folge|buch)\.?\s*\d+(?:[.,]\d+)?\b/g, ' ')
    .replace(/[^a-z0-9äöüß]+/g, ' ')
    .trim();
export const lastName = (a?: string) => {
  const p = String(a || '')
    .toLowerCase()
    .split(/[,&]|\bund\b/)[0]
    .trim()
    .split(/\s+/);
  return p[p.length - 1] || '';
};
export function findDup(c: Buchartig, exId?: string) {
  const k = dupKey(c.title),
    sk = c.series ? serKey(c) : '',
    sn = c.series ? serNum(c) : NaN,
    la = lastName(c.author);
  let best = null;
  for (const x of S.books) {
    if (x.id === exId || x.reOf) continue;
    const kx = dupKey(x.title),
      ln = lastName(x.author),
      authOk = !la || !ln || la === ln;
    const tMatch =
      k && kx && (k === kx || (Math.min(k.length, kx.length) >= 8 && (k.startsWith(kx) || kx.startsWith(k)) && authOk));
    const sMatch = sk && x.series && serKey(x) === sk && !isNaN(sn) && serNum(x) === sn && authOk;
    if (tMatch || sMatch) {
      if (!best || (isOpen(x) && !isOpen(best))) best = x;
    }
  }
  return best;
}
export const dupText = (x: Buchartig) =>
  isWish(x)
    ? t('dup.merk', {t: x.title})
    : t('dup.plan', {
        t: x.title,
        m: mLabel(kOf(x)),
        s:
          t((x.status === 'done' && x.medium === 'lese' ? 'stn.doneL' : 'stn.' + x.status) as Schluessel) +
          (x.status === 'done' && x.done ? ' ' + fdate(x.done) : '')
      });
/** ähnliches Buch, auch deutsch/englisch (Etappe 61) */
export const AEHNLICH = new AehnlichPruefer<Buchartig>({reihe: serKey, band: serNum, nachname: lastName});

export const dayKeyAgo = (n: number) => {
  const t = new Date();
  t.setDate(t.getDate() - n);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
};

/* Vorgeschlagene Genres: Schlüssel in der Sprachdatei. Gespeichert wird der Name, den man wählt;
   bekannte Genres werden in jeder Sprache erkannt und in der gewählten Sprache angezeigt. */
export const GENRE_KEYS = [
  'gn.fantasy',
  'gn.scifi',
  'gn.krimi',
  'gn.hist',
  'gn.abenteuer',
  'gn.klassiker',
  'gn.kinder',
  'gn.gegenwart',
  'gn.liebe',
  'gn.horror',
  'gn.humor',
  'gn.bio',
  'gn.sach',
  /* Etappe 64 */ 'gn.ratgeber',
  'gn.comic',
  'gn.lyrik'
] as const;
/** Schlüssel eines bekannten Genres (in jeder Sprache), sonst '' @param g */
export const genreKey = (g: string) => {
  const s = String(g || '')
    .trim()
    .toLowerCase();
  return s ? GENRE_KEYS.find(k => inAllenSprachen(k).some(x => x.toLowerCase() === s)) || '' : '';
};
/** Genre zum Anzeigen: bekannte in der gewählten Sprache, eigene unverändert @param g */
export const genreName = (g: string) => {
  const k = genreKey(g);
  return k ? t(k) : g;
};
/** Vergleichswert: dasselbe Genre ist in jeder Sprache gleich („Krimi & Thriller“ = „Crime & thriller“) @param g */
export const genreGleich = (g: string) =>
  genreKey(g) ||
  String(g || '')
    .trim()
    .toLowerCase();
/* ---------- Wortwahl je Medium (Etappe 14b) ---------- */
/** Art einer Bücherliste: nur Hörbücher, nur Bücher zum Lesen oder gemischt */
export const medienArt = (L: Buchartig[]): 'hoer' | 'lese' | 'beide' =>
  L.length && L.every(b => b.medium === 'lese') ? 'lese' : L.some(b => b.medium === 'lese') ? 'beide' : 'hoer';
/** „gehört“ / „gelesen“ / „geschafft“ */
export const getan = (L: Buchartig[]) => t(('gt.' + medienArt(L)) as Schluessel);
/** „Hörbuch“/„Hörbücher“ bzw. „Buch“/„Bücher“ */
export const buchWort = (L: Buchartig[], n = L.length) => tn(medienArt(L) === 'hoer' ? 'bw.hb' : 'bw.b', n);
/** Länge einer Liste: Stunden für Hörbücher, Seiten für Bücher zum Lesen – getrennt */
export const laengeText = (L: Buchartig[]) => {
  const h = L.filter(b => b.medium !== 'lese').reduce((s, b) => s + (b.umfang || 0), 0),
    p = L.filter(b => b.medium === 'lese').reduce((s, b) => s + (b.umfang || 0), 0);
  return [h ? hrs(h) : '', p ? p.toLocaleString(locale()) + ' ' + t('e.s') : ''].filter(Boolean).join(' + ') || hrs(0);
};
export const colKids = (cid: string) => S.books.filter(b => b.cid === cid).sort((a, b) => a.ci - b.ci);
export function colBuyer(cid: string) {
  const k = colKids(cid);
  if (k.some(b => b.owned)) return null;
  return k.filter(isOpen).sort((a: Buchartig, b: Buchartig) => kOf(a) - kOf(b) || a.ci - b.ci)[0] || null;
}
/* ---------- Geschwindigkeit mitschreiben ---------- */
export function speedLog() {
  const td = today(),
    H = S.spdH,
    last = H[H.length - 1];
  if (last && last[1] === S.speed) return;
  if (last && last[0] === td) last[1] = S.speed;
  else H.push([td, S.speed]);
  if (H.length > 400) H.splice(0, H.length - 400);
}
/* Erlaubte Tage fürs Nachtragen: heute bis 60 Tage zurück */
export function okLogDay(k: string) {
  if (typeof k !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(k)) return false;
  const n = dayNum(k),
    t = dayNum(today());
  return n <= t && n >= t - 60;
}
export function logDelta(d: number, k?: string) {
  if (!d) return;
  if (!okLogDay(k)) k = today();
  S.log[k] = Math.max(0, (S.log[k] || 0) + Math.round(d));
  /* korrigierter Tag: die Korrektur wächst mit, damit spätere Hörstände nicht verloren gehen */
  if (S.logFix[k]) S.logFix[k] = {v: S.log[k], t: Date.now()};
  if (!S.log[k]) delete S.log[k];
  const ks = Object.keys(S.log).sort();
  while (ks.length > 420) delete S.log[ks.shift()];
  ABGLEICH.offen = true;
}
export const mLabel = (k: number) => MS[k % 12] + ' ' + Math.floor(k / 12);
export const mShort = (k: number) => MS[k % 12] + ' ' + String(Math.floor(k / 12)).slice(2);
/* OOP 1: Monatsfeld „JJJJ-MM“ ⇄ Schlüssel über MonatKey (ungültige Monate wie „2026-13“ ergeben null) */
export const ymStr = (k: number) => MonatKey.von(k).text;
export const splitNar = (s: string) =>
  String(s || '')
    .split(/\s*(?:,|;|&|\bund\b|\/)\s*/)
    .map(x => x.trim())
    .filter(x => x && x.length > 1);
export const norm = (x: string) =>
  String(x || '')
    .toLowerCase()
    .replace(/[^a-z0-9äöüß]+/g, ' ')
    .trim();
export const wishEnd = () => {
  const o = wishList().map(b => b.order);
  return (o.length ? Math.max(...o) : 0) + 1000;
};
export function toWish(b: Book) {
  b.year = WY;
  b.month = WM;
  b.order = wishEnd();
  b.pinned = true;
}
export function fromWish(b: Book, k: number) {
  const y = Math.floor(k / 12),
    m = (k % 12) + 1,
    o = S.books.filter(x => x.year === y && x.month === m && x !== b).map(x => x.order);
  b.year = y;
  b.month = m;
  b.order = (o.length ? Math.max(...o) : 0) + 1000;
  b.pinned = false;
}
export const dkey = (x: Date) =>
  `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
