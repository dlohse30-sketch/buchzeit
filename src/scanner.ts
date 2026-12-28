/* BuchZeit – scanner: Strichcode scannen, ISBN und Titel suchen (Etappe 14d).
   Erkennen: eingebauter BarcodeDetector (Android/Chrome), sonst zxing aus vendor/scan/ (iPhone).
   Buchdaten: Open Library, ersatzweise Google Books. UPC-Codes (US-Comics) → Titelsuche + Links zu Metron/Comic Geeks. */
import {t} from './sprache.js';
import {$, S, esc, endOrder, mk, view} from './grundlagen.js';
import {WM, WY} from './modell.js';
import {closeSheet2, openSheet2, sheetOnly, toast} from './fenster.js';
import {change} from './speichern.js';
import {wishEnd} from './merkliste.js';
import {glLists} from './wunsch.js';
import {render, schonHTML} from './ansichten.js';
import {PF} from './plattform.js';
import {openSheet} from './bearbeiten.js';
import {covAusUrl, covSet, covUrlOk} from './cover.js';

export type Treffer = {title: string; author: string; umfang: number; isbn: string; cover: string; jahr: string};
export type Code = {art: 'isbn' | 'upc'; code: string};

/** Prüfziffer ISBN-13/EAN-13 @param d12 die ersten 12 Ziffern */
export function pruef13(d12: string) {
  let s = 0;
  for (let i = 0; i < 12; i++) s += +d12[i] * (i % 2 ? 3 : 1);
  return String((10 - (s % 10)) % 10);
}
/** gescannten oder getippten Code einordnen: ISBN (978/979, auch ISBN-10) oder UPC/EAN (z. B. Comic-Heft) */
export function codeAus(roh: string): Code | null {
  const z = String(roh || '')
    .toUpperCase()
    .replace(/[^0-9X]/g, '');
  if (/^\d{9}[\dX]$/.test(z)) {
    let s = 0;
    for (let i = 0; i < 10; i++) s += (z[i] === 'X' ? 10 : +z[i]) * (10 - i);
    if (s % 11 === 0) {
      const d = '978' + z.slice(0, 9);
      return {art: 'isbn', code: d + pruef13(d)};
    }
    return null;
  }
  if (/^97[89]\d{10}$/.test(z)) return pruef13(z.slice(0, 12)) === z[12] ? {art: 'isbn', code: z} : null;
  /* UPC-A (12), EAN-13 ohne 978/979, mit 2- oder 5-stelligem Zusatz (Heftnummer) */
  if (/^\d{12}$|^\d{13}$|^\d{14,18}$/.test(z) && !/^97[89]/.test(z)) return {art: 'upc', code: z};
  return null;
}

/* ---------- Suche im Netz (Tests: window.__bzSuche) ---------- */
type Stub = {isbn?: (c: string) => Treffer | null; titel?: (q: string) => Treffer[]};
const stub = (): Stub | null =>
  (typeof window !== 'undefined' && (window as unknown as {__bzSuche?: Stub}).__bzSuche) || null;
async function holeJson(url: string) {
  const r = await fetch(url, {headers: {Accept: 'application/json'}});
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}
type OlBuch = {
  title?: string;
  subtitle?: string;
  authors?: {name?: string}[];
  number_of_pages?: number;
  publish_date?: string;
  cover?: {medium?: string};
};
type GbBuch = {
  title?: string;
  authors?: string[];
  pageCount?: number;
  publishedDate?: string;
  imageLinks?: {thumbnail?: string};
  industryIdentifiers?: {type?: string; identifier?: string}[];
};
const ausGb = (v: GbBuch): Treffer => ({
  title: String(v.title || '').trim(),
  author: (v.authors || [])[0] || '',
  umfang: +v.pageCount || 0,
  isbn: ((v.industryIdentifiers || []).find(i => i.type === 'ISBN_13') || {}).identifier || '',
  cover: String((v.imageLinks || {}).thumbnail || '')
    .replace(/^http:/, 'https:')
    .replace(/&edge=curl/, ''),
  jahr: String(v.publishedDate || '').slice(0, 4)
});
/** Buch zu einer ISBN: zuerst Open Library, dann Google Books @param isbn ISBN-13 */
export async function isbnSuche(isbn: string): Promise<Treffer | null> {
  const st = stub();
  if (st && st.isbn) return st.isbn(isbn);
  try {
    const j = await holeJson(`https://openlibrary.org/api/books?bibkeys=ISBN:${isbn}&format=json&jscmd=data`);
    const b: OlBuch = j[`ISBN:${isbn}`];
    if (b && b.title && !(b.cover && b.cover.medium)) {
      /* Open Library kennt das Buch, hat aber kein Cover: Google Books fragen (z. B. viele deutsche Ausgaben) */
      let cv = '';
      try {
        const g = await holeJson(`https://www.googleapis.com/books/v1/volumes?q=isbn:${isbn}&maxResults=1`);
        const v: GbBuch = g.items && g.items[0] && g.items[0].volumeInfo;
        if (v) cv = ausGb(v).cover;
      } catch (e) {}
      b.cover = {medium: cv};
    }
    if (b && b.title)
      return {
        title: b.title + (b.subtitle ? ': ' + b.subtitle : ''),
        author: ((b.authors || [])[0] || {}).name || '',
        umfang: +b.number_of_pages || 0,
        isbn,
        cover: (b.cover && b.cover.medium) || '',
        jahr: (String(b.publish_date || '').match(/\d{4}/) || [''])[0]
      };
  } catch (e) {}
  try {
    const j = await holeJson(`https://www.googleapis.com/books/v1/volumes?q=isbn:${isbn}&maxResults=1`);
    const v: GbBuch = j.items && j.items[0] && j.items[0].volumeInfo;
    if (v && v.title) return {...ausGb(v), isbn};
  } catch (e) {}
  return null;
}
/** Titelsuche (Titel, Autor, Heft): Google Books, ersatzweise Open Library @param q Suchtext */
export async function titelSuche(q: string): Promise<Treffer[]> {
  const st = stub();
  if (st && st.titel) return st.titel(q);
  try {
    const j = await holeJson(
      `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}&maxResults=8&printType=books`
    );
    const L = ((j.items || []) as {volumeInfo: GbBuch}[]).map(x => ausGb(x.volumeInfo)).filter(t => t.title);
    if (L.length) return L;
  } catch (e) {}
  try {
    const j = await holeJson(
      `https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=8&fields=title,author_name,number_of_pages_median,isbn,cover_i,first_publish_year`
    );
    return (
      (j.docs || []) as {
        title?: string;
        author_name?: string[];
        number_of_pages_median?: number;
        isbn?: string[];
        cover_i?: number;
        first_publish_year?: number;
      }[]
    )
      .map(d => ({
        title: String(d.title || ''),
        author: (d.author_name || [])[0] || '',
        umfang: +d.number_of_pages_median || 0,
        isbn: (d.isbn || []).find(x => /^97[89]\d{10}$/.test(x)) || '',
        cover: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg` : '',
        jahr: d.first_publish_year ? String(d.first_publish_year) : ''
      }))
      .filter(t => t.title);
  } catch (e) {}
  return [];
}

/* ---------- Strichcode erkennen ---------- */
type Detektor = {detect(src: CanvasImageSource | ImageBitmap | Blob): Promise<{rawValue: string}[]>};
const FORMATE = ['ean_13', 'upc_a', 'ean_8', 'upc_e'];
let detektorP: Promise<Detektor> | null = null;
export function detektor(): Promise<Detektor> {
  if (!detektorP)
    detektorP = (async () => {
      const W = window as unknown as {
        BarcodeDetector?: {new (o: {formats: string[]}): Detektor; getSupportedFormats?: () => Promise<string[]>};
        BarcodeDetectionAPI?: {
          BarcodeDetector: new (o: {formats: string[]}) => Detektor;
          setZXingModuleOverrides: (o: {locateFile: (p: string, pre: string) => string}) => void;
        };
      };
      if (W.BarcodeDetector) {
        try {
          const f = W.BarcodeDetector.getSupportedFormats ? await W.BarcodeDetector.getSupportedFormats() : FORMATE;
          if (f.includes('ean_13')) return new W.BarcodeDetector({formats: FORMATE.filter(x => f.includes(x))});
        } catch (e) {}
      }
      if (!W.BarcodeDetectionAPI) await PF.skript('vendor/scan/barcode-detector.js');
      const base = new URL('vendor/scan/', location.href).href;
      W.BarcodeDetectionAPI.setZXingModuleOverrides({locateFile: (p: string) => base + p});
      return new W.BarcodeDetectionAPI.BarcodeDetector({formats: FORMATE});
    })().catch(e => {
      detektorP = null;
      throw e;
    });
  return detektorP;
}
let strom: MediaStream | null = null,
  laeuft = false;
export function kameraAus() {
  laeuft = false;
  if (strom) strom.getTracks().forEach(t => t.stop());
  strom = null;
  const w = document.getElementById('scanw');
  if (w) w.classList.add('hide');
}
async function kameraAn() {
  const w = $('#scanw'),
    v = $('#scanv') as HTMLVideoElement;
  try {
    const d = await detektor();
    strom = await navigator.mediaDevices.getUserMedia({video: {facingMode: 'environment'}, audio: false});
    v.srcObject = strom;
    await v.play();
    w.classList.remove('hide');
    laeuft = true;
    const runde = async () => {
      if (!laeuft) return;
      if (!document.getElementById('scanv')) return kameraAus(); /* Fenster geschlossen */
      try {
        const r = v.readyState >= 2 ? await d.detect(v) : [];
        const c = r.map(x => codeAus(x.rawValue)).find(Boolean);
        if (c) {
          kameraAus();
          if (navigator.vibrate) navigator.vibrate(60);
          codeGefunden(c);
          return;
        }
      } catch (e) {}
      setTimeout(runde, 250);
    };
    runde();
  } catch (e) {
    kameraAus();
    toast(t('sc.keineKamera'));
  }
}
/** Strichcode aus einem Foto lesen (auch fürs Buch-Fenster) @returns Code oder null */
export async function codeAusFoto(f: File): Promise<Code | null> {
  try {
    const d = await detektor(),
      bm = await createImageBitmap(f);
    const r = await d.detect(bm);
    return r.map(x => codeAus(x.rawValue)).find(Boolean) || null;
  } catch (e) {
    return null;
  }
}
async function fotoScan(f: File) {
  try {
    const d = await detektor(),
      bm = await createImageBitmap(f);
    const r = await d.detect(bm);
    const c = r.map(x => codeAus(x.rawValue)).find(Boolean);
    if (c) codeGefunden(c);
    else toast(t('sc.keinCode'));
  } catch (e) {
    toast(t('sc.nichtHier'));
  }
}

/* ---------- Fenster „Buch suchen“ ---------- */
let treffer: Treffer[] = [],
  medium: 'lese' | 'hoer' = 'lese',
  upc = '';
export function openSuche() {
  sheetOnly('suche');
  treffer = [];
  upc = '';
  openSheet2(`<h3>${t('sc.titel')}</h3>
  <div class="acts"><button type="button" class="btn pri" id="scanb">📷 ${t('sc.scannen')}</button><label class="btn filebtn">🖼 ${t('sc.foto')}<input type="file" id="scanf" accept="image/*" capture="environment" aria-label="${t('sc.foto')}"></label></div>
  <div id="scanw" class="scanw hide"><video id="scanv" playsinline muted aria-label="${t('sc.kamerabild')}"></video><div class="scanl" aria-hidden="true"></div><button type="button" class="btn" id="scanx">${t('allg.abbrechen')}</button></div>
  <label class="f" for="sq">${t('sc.feld')}</label>
  <div class="row2"><input id="sq" type="search" inputmode="search" enterkeyhint="search" autocomplete="off" placeholder="${t('sc.feldPh')}"><button type="button" class="btn" id="sqb">${t('sc.suchen')}</button></div>
  <div id="sres" aria-live="polite"></div>
  <p class="meta">${t('sc.info')}</p>`);
}
function upcHTML(code: string) {
  return `<div class="box"><b>${t('sc.upc')}</b><p class="meta">${t('sc.upcInfo')}</p>
  <div class="acts"><a class="btn" id="upcm" href="https://metron.cloud/issue/?upc=${esc(code)}" target="_blank" rel="noopener">${t('sc.metron')}</a><a class="btn" id="upcg" href="https://leagueofcomicgeeks.com/search?keyword=${esc(code)}" target="_blank" rel="noopener">${t('sc.geeks')}</a></div></div>`;
}
function ergebnisZeigen(kopf = '') {
  const el = document.getElementById('sres');
  if (!el) return;
  const ziel = (i: number) => {
    const L = glLists();
    return `<div class="acts"><button type="button" class="btn pri" data-sadd="monat" data-i="${i}">${t(view.m === new Date().getMonth() + 1 && view.y === new Date().getFullYear() ? 'sc.dieser' : 'sc.den')}</button><button type="button" class="btn" data-sadd="merk" data-i="${i}">${t('f.aufMerk')}</button>${
      L.length
        ? L.map(
            ([id, l]) =>
              `<button type="button" class="btn" data-sadd="wunsch" data-gl="${esc(id)}" data-i="${i}">🎁 ${esc(l.n)}</button>`
          ).join('')
        : `<button type="button" class="btn" data-sadd="wunsch" data-i="${i}">🎁 ${t('m.wl1')}</button>`
    }</div>`;
  };
  const med = `<div class="seg" id="smedw" role="group" aria-label="${t('csv.h.medium')}"><button type="button" class="chip" data-smed="lese" aria-pressed="${medium === 'lese'}">${t('h.lesen')}</button><button type="button" class="chip" data-smed="hoer" aria-pressed="${medium === 'hoer'}">🎧 ${t('csv.hoerbuch')}</button></div>`;
  el.innerHTML =
    kopf +
    (treffer.length
      ? med +
        (treffer[0] ? schonHTML(treffer[0].title, treffer[0].isbn) : '') +
        `<ul class="dl sres">${treffer
          .map(
            (tr, i) =>
              `<li>${tr.cover ? `<img class="scov" src="${esc(tr.cover)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}<div><b>${esc(tr.title)}</b>${tr.author ? ` – ${esc(tr.author)}` : ''}<div class="meta">${[tr.umfang ? tr.umfang + ' ' + t('e.seiten') : '', tr.jahr, tr.isbn ? 'ISBN ' + tr.isbn : ''].filter(Boolean).join(' · ')}</div>${ziel(i)}</div></li>`
          )
          .join('')}</ul>`
      : '');
}
/** Code aus Scan oder Eingabe weiterverarbeiten @param c */
export async function codeGefunden(c: Code) {
  const q = document.getElementById('sq') as HTMLInputElement;
  if (q) q.value = c.code;
  const el = document.getElementById('sres');
  if (el) el.innerHTML = `<p class="meta">${t('sc.suche')}</p>`;
  if (c.art === 'isbn') {
    upc = '';
    const tf = await isbnSuche(c.code);
    treffer = tf ? [tf] : [];
    if (!tf) {
      ergebnisZeigen(
        `<div class="box"><b>${t('sc.isbnNichts', {c: esc(c.code)})}</b><p class="meta">${t('sc.isbnTipp')}</p></div>`
      );
      return;
    }
    ergebnisZeigen();
    return;
  }
  /* UPC: automatisch weiter zur Titelsuche (manche Hefte kennt Google Books am Code), dazu Links */
  upc = c.code;
  treffer = await titelSuche(c.code);
  ergebnisZeigen(upcHTML(c.code));
  if (!treffer.length && q) {
    q.value = '';
    q.placeholder = t('sc.heftPh');
    q.focus();
  }
}
async function sucheStarten() {
  const q = (document.getElementById('sq') as HTMLInputElement).value.trim();
  if (!q) return;
  const c = codeAus(q);
  if (c && /^[\d\s-X]+$/i.test(q)) return codeGefunden(c);
  const el = document.getElementById('sres');
  if (el) el.innerHTML = `<p class="meta">${t('sc.suche')}</p>`;
  treffer = await titelSuche(q);
  ergebnisZeigen((upc ? upcHTML(upc) : '') + (treffer.length ? '' : `<p class="meta">${t('sc.nichts')}</p>`));
}
/** Cover des Treffers ans Buch: erst das gefundene Bild, sonst das Open-Library-Cover zur ISBN (Fehler aus dem Alltag:
 * Bücher aus der Suche kamen ohne Bild an) @param id Buch @param tr Treffer */
export async function coverUebernehmen(id: string, tr: Treffer) {
  const L = [tr.cover, tr.isbn ? `https://covers.openlibrary.org/b/isbn/${tr.isbn}-M.jpg?default=false` : ''].filter(
    Boolean
  );
  for (const u of L) {
    const d = await covAusUrl(u);
    if (d) {
      await covSet(id, d);
      render();
      return true;
    }
  }
  /* Server erlaubt das Kopieren nicht (CORS): die Adresse des gefundenen Covers merken – angezeigt wird es trotzdem */
  if (tr.cover && covUrlOk(tr.cover)) {
    await covSet(id, tr.cover);
    render();
    return true;
  }
  return false;
}
/** Treffer als Buch anlegen @param t @param ziel monat | merk | wunsch @param gl Wunschliste */
export function trefferAnlegen(t: Treffer, ziel: string, gl?: string) {
  const o: Record<string, string | number | boolean> = {
    title: t.title,
    author: t.author,
    medium,
    umfang: medium === 'lese' ? t.umfang : 0,
    isbn: t.isbn || (upc && /^\d{8,18}$/.test(upc) ? upc : ''),
    src: medium === 'lese' ? '' : S.defSrc
  };
  if (ziel === 'monat') {
    o.year = view.y;
    o.month = view.m;
    o.order = endOrder(view.y, view.m);
  } else {
    o.year = WY;
    o.month = WM;
    o.pinned = true;
    o.order = wishEnd();
    if (ziel === 'wunsch') o.gift = true;
  }
  const b = mk(o);
  change(() => {
    S.books.push(b);
    if (ziel === 'wunsch' && gl && S.gl[gl]) S.gl[gl].add(b.id);
  });
  coverUebernehmen(b.id, t);
  return b;
}
export function init() {
  document.addEventListener('click', (e: MouseEvent) => {
    const tg = e.target as HTMLElement;
    if (tg.id === 'fabsuch') {
      closeSheet2();
      openSuche();
      return;
    }
    if (!document.getElementById('sres')) return;
    if (tg.id === 'scanb') kameraAn();
    else if (tg.id === 'scanx') kameraAus();
    else if (tg.id === 'sqb') sucheStarten();
    else if (tg.id === 'sneu') {
      e.preventDefault();
      const q = (document.getElementById('sq') as HTMLInputElement).value.trim();
      treffer = [{title: codeAus(q) ? '' : q, author: '', umfang: 0, isbn: '', cover: '', jahr: ''}];
      kameraAus();
      closeSheet2();
      openSheet(null, {title: treffer[0].title, medium, year: view.y, month: view.m});
    } else {
      const m = tg.closest('[data-smed]') as HTMLElement;
      if (m) {
        medium = m.dataset.smed === 'hoer' ? 'hoer' : 'lese';
        for (const x of document.querySelectorAll('#smedw [data-smed]'))
          x.setAttribute('aria-pressed', String((x as HTMLElement).dataset.smed === medium));
        return;
      }
      const a = tg.closest('[data-sadd]') as HTMLElement;
      if (a) {
        const tr = treffer[+a.dataset.i];
        if (!tr) return;
        const ziel = a.dataset.sadd;
        trefferAnlegen(tr, ziel, a.dataset.gl);
        kameraAus();
        closeSheet2();
        toast(t(ziel === 'monat' ? 'sc.okMonat' : ziel === 'merk' ? 'sc.okMerk' : 'sc.okWunsch', {t: tr.title}));
      }
    }
  });
  document.addEventListener('keydown', (e: KeyboardEvent) => {
    if ((e.target as HTMLElement).id === 'sq' && e.key === 'Enter') sucheStarten();
  });
  document.addEventListener('change', (e: Event) => {
    const t = e.target as HTMLInputElement;
    if (t.id === 'scanf' && t.files && t.files[0]) {
      const f = t.files[0];
      t.value = '';
      fotoScan(f);
    }
  });
}
