/* BuchZeit – scanner: Strichcode scannen, ISBN und Titel suchen (Etappe 14d).
   Erkennen: eingebauter BarcodeDetector (Android/Chrome), sonst zxing aus vendor/scan/ (iPhone).
   Buchdaten: QuellenKette in buchquellen.ts (Open Library → Google Books → DNB), Titelsuche Google Books / Open Library. UPC-Codes (US-Comics) → Titelsuche + Links zu Metron/Comic Geeks. */
import {schonHTML} from './planhelfer.js';
import {wishEnd} from './grundlagen.js';
import {openSheet} from './anschluss.js';
import {render} from './anschluss.js';
import type {BuchZiel} from './ziel.js';
import {t} from './sprache.js';
import {MN, $, S, esc, endOrder, mk, view} from './grundlagen.js';
import {WM, WY} from './modell.js';
import {closeSheet2, openSheet2, sheetOnly, toast} from './fenster.js';
import {change} from './speichern.js';

import {glLists} from './wunsch.js';

import {PF} from './plattform.js';

import {covAusUrl, covCut, covFromFile, covSet, covUrlOk} from './cover.js';

import {GoogleBooksQuelle, KETTE, Treffer, holeMitFrist} from './buchquellen.js';
import type {KettenErgebnis} from './buchquellen.js';
export type {Treffer} from './buchquellen.js';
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
/** Buch zu einer ISBN über die QuellenKette (Open Library → Google Books → DNB) @param isbn ISBN-13 */
export async function isbnSuche(isbn: string): Promise<Treffer | null> {
  const st = stub();
  if (st && st.isbn) return st.isbn(isbn);
  const e = await KETTE.suche(isbn);
  letzteSuche = e;
  return e.treffer;
}
/** Protokoll der letzten ISBN-Suche (welche Quelle was lieferte; für Tests und Fehlersuche) */
export let letzteSuche: KettenErgebnis | null = null;
/** Titelsuche (Titel, Autor, Heft): Google Books, ersatzweise Open Library (ohne DNB) @param q Suchtext */
export async function titelSuche(q: string): Promise<Treffer[]> {
  const st = stub();
  if (st && st.titel) return st.titel(q);
  try {
    const j = await holeMitFrist(
      `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}&maxResults=8&printType=books`
    );
    const L = ((j.items || []) as {volumeInfo: unknown}[])
      .map(x => GoogleBooksQuelle.treffer(x.volumeInfo))
      .filter((t): t is Treffer => !!t);
    if (L.length) return L;
  } catch (e) {}
  try {
    const j = await holeMitFrist(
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
      .map(d =>
        Treffer.normal({
          title: d.title,
          author: (d.author_name || [])[0],
          umfang: +d.number_of_pages_median || 0,
          isbn: (d.isbn || []).find(x => /^97[89]\d{10}$/.test(x)),
          cover: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg` : '',
          jahr: d.first_publish_year
        })
      )
      .filter((t): t is Treffer => !!t);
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
/** Zusätze im Fenster „Buch suchen“ (ki-mvp): andere Module hängen Knöpfe über einen Rückruf ein, ohne dass diese
 * Datei sie importiert (z. B. „🤖 Entwurf aus Bild“ der optionalen KI-Hilfe) */
export class SuchZusaetze {
  private L: {f: () => string; ort: 'oben' | 'unten'}[] = [];
  /** @param f liefert HTML @param ort 'oben' = über dem Suchfeld, 'unten' = direkt unter dem Suchfeld (30.7) */
  anmelden(f: () => string, ort: 'oben' | 'unten' = 'oben') {
    if (!this.L.some(x => x.f === f)) this.L.push({f, ort});
  }
  html(ort: 'oben' | 'unten' = 'oben') {
    return this.L.filter(x => x.ort === ort)
      .map(({f}) => {
        try {
          return f();
        } catch (e) {
          return '';
        }
      })
      .join('');
  }
}
export const SUCHE_ZUSAETZE = new SuchZusaetze();
/** gewähltes Medium im Fenster „Buch suchen“ */
export const suchMedium = () => medium;
/** wohin ein Treffer kommt: im Fenster „Buch hinzufügen“ gewählt, sonst der gezeigte Monat */
let sucheZiel: BuchZiel | null = null;
const zielJM = () =>
  typeof sucheZiel === 'number' ? {y: Math.floor(sucheZiel / 12), m: (sucheZiel % 12) + 1} : {y: view.y, m: view.m};
export function openSuche(ziel: BuchZiel | null = null) {
  sucheZiel = ziel;
  sheetOnly('suche');
  treffer = [];
  upc = '';
  openSheet2(`<h3>${t('sc.titel')}</h3>
  <div class="acts"><button type="button" class="btn pri" id="scanb">📷 ${t('sc.scannen')}</button><label class="btn filebtn">🖼 ${t('sc.foto')}<input type="file" id="scanf" accept="image/*" capture="environment" aria-label="${t('sc.foto')}"></label></div>
${SUCHE_ZUSAETZE.html()}
  <div id="scanw" class="scanw hide"><video id="scanv" playsinline muted aria-label="${t('sc.kamerabild')}"></video><div class="scanl" aria-hidden="true"></div><button type="button" class="btn" id="scanx">${t('allg.abbrechen')}</button></div>
  <label class="f" for="sq">${t('sc.feld')}</label>
  <div class="row2"><input id="sq" type="search" inputmode="search" enterkeyhint="search" autocomplete="off" placeholder="${t('sc.feldPh')}"><button type="button" class="btn" id="sqb">${t('sc.suchen')}</button></div>
${SUCHE_ZUSAETZE.html('unten')}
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
  const merk = sucheZiel === 'merk',
    {y, m} = zielJM();
  const ziel = (i: number) => {
    const L = glLists();
    return `<div class="acts"><button type="button" class="btn${merk ? '' : ' pri'}" data-sadd="monat" data-i="${i}">${m === new Date().getMonth() + 1 && y === new Date().getFullYear() ? t('sc.dieser') : t('sc.inMonat', {m: MN[m - 1] + ' ' + y})}</button><button type="button" class="btn${merk ? ' pri' : ''}" data-sadd="merk" data-i="${i}">${t('f.aufMerk')}</button>${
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
    const {y, m} = zielJM();
    o.year = y;
    o.month = m;
    o.order = endOrder(y, m);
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
  coverUebernehmen(b.id, t).then(ok => {
    if (!ok && b.medium === 'lese') coverFehlt(b.id, b.title);
  });
  return b;
}
/* ---------- Cover-Rückfall (30.12.): keine Quelle hatte ein Cover → Foto oder Screenshot/Bild ----------
   Nur Lesebücher (gedruckt, E-Book, Kindle); Hörbücher nicht. Das Buch ist schon gespeichert; das Bild läuft über
   die Cover-Vorbereitung (covFromFile: Cover erkennen, sonst Standard-Ausschnitt). Nicht lesbar → ohne Cover. */
let covFehltId = '';
export function coverFehltHTML(titel: string) {
  return `<h2>${t('sc.covFehlt')}</h2><p class="meta">${t('sc.covFehltInfo', {t: esc(titel)})}</p>
  <div class="acts scovw"><span class="btn pri filebtn">${t('sc.covFoto')}<input type="file" id="scovfoto" accept="image/*" capture="environment" aria-label="${t('sc.covFoto')}"></span><span class="btn filebtn">${t('sc.covBild')}<input type="file" id="scovbild" accept="image/*" aria-label="${t('sc.covBild')}"></span><button type="button" class="btn" id="scovohne">${t('sc.covOhne')}</button></div>`;
}
export function coverFehlt(id: string, titel: string) {
  covFehltId = id;
  openSheet2(coverFehltHTML(titel));
}
/** gewähltes Foto/Bild als Cover des wartenden Buchs @param f Datei */
export async function coverAusBild(f: File) {
  const id = covFehltId;
  covFehltId = '';
  if (!id) return false;
  try {
    const c = await covFromFile(f);
    await covSet(id, covCut(c.img, c.r));
    render();
    closeSheet2();
    toast(t(c.auto ? 'sc.covOk' : 'm.covUnsicher'));
    return true;
  } catch (e) {
    closeSheet2();
    toast(t('sc.covNichtLesbar'));
    return false;
  }
}
export function init() {
  document.addEventListener('click', (e: MouseEvent) => {
    const tg = e.target as HTMLElement;
    if (tg.id === 'scovohne') {
      covFehltId = '';
      closeSheet2();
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
      const {y, m} = zielJM();
      openSheet(null, {
        title: treffer[0].title,
        medium,
        year: sucheZiel === 'merk' ? WY : y,
        month: sucheZiel === 'merk' ? WM : m
      });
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
    if ((t.id === 'scovfoto' || t.id === 'scovbild') && t.files && t.files[0]) {
      const f = t.files[0];
      t.value = '';
      coverAusBild(f);
      return;
    }
    if (t.id === 'scanf' && t.files && t.files[0]) {
      const f = t.files[0];
      t.value = '';
      fotoScan(f);
    }
  });
}
