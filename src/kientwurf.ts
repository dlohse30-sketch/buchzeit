/* BuchZeit – kientwurf (ki-mvp): Fachklassen der optionalen KI-Hilfe, ohne Bildschirm und ohne Netz.
   KiSchluessel: Schalter und eigener Gemini-Key (BYOK) – nur im Gerätespeicher bzw. nur für diese Sitzung,
     nie in Sicherung, Drive-Abgleich oder Export (eigene Schlüssel außerhalb von buchzeit.v1).
   KiAntwort: Antwort der API → strenger JSON-Entwurf (Titel, Autor, ISBN, Seiten, Reihe, Band, Jahr), geprüft.
   KiFehler: HTTP-Status und Netzfehler → Fehlerart (für verständliche Meldungen, kein Endlos-Wiederholen).
   Keine Oberflächentexte; das Netz steckt in ki.ts, das nur bei Bedarf nachgeladen wird. */
import type {ScreenshotExtrakt} from './screenshotextrakt.js';
import {Treffer} from './buchquellen.js';

/** kleinster gemeinsamer Nenner von localStorage/sessionStorage (für Tests ersetzbar) */
export interface Ablage {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}
const fenster = (art: 'localStorage' | 'sessionStorage'): Ablage | null => {
  try {
    return typeof window !== 'undefined' ? window[art] : null;
  } catch (e) {
    return null;
  }
};

/** Schalter „KI-Hilfe“ und eigener Key */
export class KiSchluessel {
  static readonly SCHALTER = 'buchzeit.ki';
  static readonly KEY = 'buchzeit.kikey';
  /** 30.9: Bestätigung „mindestens 18“ (Vorgabe von Google für die Gemini API), nur auf diesem Gerät */
  static readonly ALTER = 'buchzeit.ki18';
  constructor(
    private lokal: Ablage | null = fenster('localStorage'),
    private sitzung: Ablage | null = fenster('sessionStorage')
  ) {}
  /** Volljährigkeit bestätigt? Ohne Bestätigung bleibt die KI-Hilfe aus, auch wenn sie vorher an war */
  get alterOk() {
    try {
      return !!this.lokal && this.lokal.getItem(KiSchluessel.ALTER) === '1';
    } catch (e) {
      return false;
    }
  }
  setzeAlter(ok: boolean) {
    try {
      if (!this.lokal) return;
      if (ok) this.lokal.setItem(KiSchluessel.ALTER, '1');
      else this.lokal.removeItem(KiSchluessel.ALTER);
    } catch (e) {}
  }
  /** Schalter an? (Standard: aus; nur mit bestätigtem Alter) */
  get an() {
    try {
      return this.alterOk && !!this.lokal && this.lokal.getItem(KiSchluessel.SCHALTER) === '1';
    } catch (e) {
      return false;
    }
  }
  setzeAn(an: boolean) {
    try {
      if (!this.lokal) return;
      if (an) this.lokal.setItem(KiSchluessel.SCHALTER, '1');
      else this.lokal.removeItem(KiSchluessel.SCHALTER);
    } catch (e) {}
  }
  /** Key aus Sitzung (Vorrang) oder Gerät; '' = keiner */
  get key(): string {
    for (const a of [this.sitzung, this.lokal])
      try {
        const v = a && a.getItem(KiSchluessel.KEY);
        if (v) return v;
      } catch (e) {}
    return '';
  }
  /** liegt der Key nur in dieser Sitzung? */
  get nurSitzung() {
    try {
      return !!(this.sitzung && this.sitzung.getItem(KiSchluessel.KEY));
    } catch (e) {
      return false;
    }
  }
  /** Stand für die Statuszeile: aus · ohneKey · sitzung · gespeichert */
  get stand(): 'aus' | 'ohneKey' | 'sitzung' | 'gespeichert' {
    if (!this.an) return 'aus';
    if (!this.key) return 'ohneKey';
    return this.nurSitzung ? 'sitzung' : 'gespeichert';
  }
  /** Schalter an und Key vorhanden */
  get bereit() {
    return this.an && !!this.key;
  }
  /** Form prüfen, bewusst locker (Google hat mehrere Key-Formate, z. B. „AIza…“ und die neueren „AQ.…“): getrimmt
   * nicht leer, 20–300 sichtbare ASCII-Zeichen (für den HTTP-Header), keine Leerzeichen oder Zeilenumbrüche.
   * Ob der Key wirklich gilt, zeigt erst „Testen“ bzw. die Antwort der API. @param k */
  static gueltig(k: unknown) {
    return /^[\x21-\x7e]{20,300}$/.test(String(k ?? '').trim());
  }
  /** speichern (vorher immer beide Orte leeren); false = Form ungültig oder kein Speicher
   * @param k Key @param nurSitzung nur sessionStorage */
  setzen(k: string, nurSitzung = false): boolean {
    const v = String(k || '').trim();
    if (!KiSchluessel.gueltig(v)) return false;
    this.loeschen();
    const a = nurSitzung ? this.sitzung : this.lokal;
    if (!a) return false;
    try {
      a.setItem(KiSchluessel.KEY, v);
      return true;
    } catch (e) {
      return false;
    }
  }
  /** Key überall entfernen */
  loeschen() {
    for (const a of [this.sitzung, this.lokal])
      try {
        if (a) a.removeItem(KiSchluessel.KEY);
      } catch (e) {}
  }
  /** zum Anzeigen: nur die letzten 4 Zeichen */
  get maskiert() {
    const k = this.key;
    return k ? '•'.repeat(8) + k.slice(-4) : '';
  }
}

/** geprüfter Entwurf aus einem Bild */
export type KiDaten = {
  title: string;
  author: string;
  isbn: string;
  seiten: number | null;
  reihe: string;
  band: number | null;
  jahr: number | null;
};
export type KiErgebnis = {ok: true; daten: KiDaten; hinweise: string[]} | {ok: false; fehler: string};

/** Schema für die strukturierte Ausgabe (Gemini responseSchema, OpenAPI-Teilmenge) */
export const KI_SCHEMA = {
  type: 'OBJECT',
  properties: {
    title: {type: 'STRING', nullable: true},
    author: {type: 'STRING', nullable: true},
    isbn: {type: 'STRING', nullable: true},
    seiten: {type: 'INTEGER', nullable: true},
    reihe: {type: 'STRING', nullable: true},
    band: {type: 'NUMBER', nullable: true},
    jahr: {type: 'INTEGER', nullable: true}
  },
  required: ['title', 'author', 'isbn', 'seiten', 'reihe', 'band', 'jahr']
};
export const KI_PROMPT =
  'Read the book data from this image (front cover, spine or back cover blurb). ' +
  'Answer only with JSON that matches the schema. Use null for anything that is not clearly printed in the image. ' +
  'Do not guess: an ISBN only if its digits are printed; pages only if printed; ' +
  'reihe = series name without the volume number, band = volume number in the series. ' +
  'Keep title and author in the language printed on the book.';

const kurz = (v: unknown, max = 300) =>
  typeof v === 'string'
    ? v
        .replace(/[\u0000-\u001f]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, max)
    : '';
const ganz = (v: unknown, min: number, max: number) =>
  typeof v === 'number' && Number.isFinite(v) && Number.isInteger(v) && v >= min && v <= max ? v : null;

/** Antwort der API lesen und prüfen */
export class KiAntwort {
  /** Text aus der Gemini-Antwort (candidates[0].content.parts[].text); blockiert/leer → Fehlerart */
  static text(j: unknown): {text: string} | {fehler: string} {
    const o = j as any;
    if (!o || typeof o !== 'object') return {fehler: 'antwort'};
    if (o.promptFeedback && o.promptFeedback.blockReason) return {fehler: 'blockiert'};
    const c = Array.isArray(o.candidates) ? o.candidates[0] : null;
    if (!c) return {fehler: 'leer'};
    if (c.finishReason && !['STOP', 'MAX_TOKENS'].includes(c.finishReason)) return {fehler: 'blockiert'};
    const parts = c.content && Array.isArray(c.content.parts) ? c.content.parts : [];
    const text = parts
      .map((p: any) => (p && typeof p.text === 'string' ? p.text : ''))
      .join('')
      .trim();
    return text ? {text} : {fehler: 'leer'};
  }
  /** JSON-Text streng lesen: genau ein Objekt (Code-Zaun ```json erlaubt), Typen geprüft, Rest verworfen
   * @param text @param jetzt aktuelles Jahr (für die Jahresgrenze) */
  static lesen(text: string, jetzt = new Date().getFullYear()): KiErgebnis {
    const s = String(text || '')
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '');
    let o: any;
    try {
      o = JSON.parse(s);
    } catch (e) {
      return {ok: false, fehler: 'antwort'};
    }
    if (!o || typeof o !== 'object' || Array.isArray(o)) return {ok: false, fehler: 'antwort'};
    const hinweise: string[] = [];
    const isbnRoh = kurz(o.isbn, 40);
    const isbn = isbnRoh ? Treffer.isbn(isbnRoh) : '';
    if (isbnRoh && !isbn) hinweise.push('isbn');
    const band = typeof o.band === 'number' && Number.isFinite(o.band) && o.band > 0 && o.band < 1000 ? o.band : null;
    const daten: KiDaten = {
      title: Treffer.titel(kurz(o.title)),
      author: Treffer.person(kurz(o.author, 200)),
      isbn,
      seiten: ganz(o.seiten, 1, 20000),
      reihe: kurz(o.reihe, 200),
      band,
      jahr: ganz(o.jahr, 1450, jetzt + 2)
    };
    if (o.seiten != null && daten.seiten === null) hinweise.push('seiten');
    if (o.jahr != null && daten.jahr === null) hinweise.push('jahr');
    if (!daten.title && !daten.isbn) return {ok: false, fehler: 'leer'};
    return {ok: true, daten, hinweise};
  }
  /** Gesamte API-Antwort → Ergebnis @param j */
  static aus(j: unknown, jetzt?: number): KiErgebnis {
    const t = KiAntwort.text(j);
    if ('fehler' in t) return {ok: false, fehler: t.fehler};
    return KiAntwort.lesen(t.text, jetzt);
  }
  /** Vorlage für das Buchformular (nichts wird gespeichert) @param d @param medium lese | hoer */
  static formular(d: KiDaten, medium: string) {
    const lese = medium !== 'hoer';
    return {
      title: d.title,
      author: d.author,
      medium: lese ? 'lese' : 'hoer',
      ...(lese && d.seiten ? {umfang: d.seiten} : {}),
      ...(lese && d.isbn ? {isbn: d.isbn} : {}),
      ...(d.reihe ? {series: d.band ? `${d.reihe} ${d.band}` : d.reihe} : {})
    };
  }
}

/* ---------- Web-Suche (ki-web-suche): Gemini + Grounding mit Google Search ----------
   Mit dem Werkzeug google_search lässt die API kein responseMimeType application/json zu – das JSON wird deshalb nur im
   Prompt verlangt und hier tolerant gelesen (erstes {…} im Text); klappt das nicht, bleibt der Rohtext. Quellen kommen
   ausschließlich aus groundingMetadata.groundingChunks, nie aus dem Fließtext. */
export type KiWebDaten = {
  titelOriginal: string;
  titelDe: string;
  reihe: string;
  band: string;
  status: string;
  terminEn: string;
  terminDe: string;
  formate: {print: string; ebook: string; hoerbuch: string};
  hinweis: string;
};
export type KiQuelle = {titel: string; uri: string};
export type KiWebErgebnis =
  | {
      ok: true;
      /** null = kein lesbares JSON, dann gilt roh */ daten: KiWebDaten | null;
      roh: string;
      quellen: KiQuelle[];
      /** Google-Suchvorschläge (Pflicht bei Grounding), HTML aus searchEntryPoint.renderedContent */ vorschlaege: string;
    }
  | {ok: false; fehler: string};

export const KI_WEB_PROMPT = (frage: string, medium: string, sprache: string) =>
  'Search the web for the current state of this book or book series: "' +
  frage.replace(/["\\]/g, ' ').slice(0, 200) +
  '". The reader mainly uses: ' +
  (medium === 'hoer' ? 'audiobooks' : 'print books and e-books') +
  '. If it is a series, report the newest published volume and the next announced one. ' +
  'Answer with exactly one JSON object and nothing else, with these keys: ' +
  '"titel": {"original": string, "de": string or null}, ' +
  '"reihe": {"name": string or null, "band": string or null}, ' +
  '"status": one of "erschienen", "angekündigt", "in Arbeit", "unbekannt", ' +
  '"erscheinungsterminEn": string or null, "erscheinungsterminDe": string or null, ' +
  '"formate": {"print": string or null, "ebook": string or null, "hoerbuch": string or null} ' +
  '(short notes on paperback/hardcover, e-book and audiobook, e.g. different dates or German split volumes), ' +
  '"hinweis": string or null (short note if there is no official date yet). ' +
  'Dates as YYYY-MM-DD, YYYY-MM or YYYY. Use null when unknown, do not guess. Write notes in ' +
  (sprache === 'en' ? 'English' : sprache === 'ru' ? 'Russian' : 'German') +
  '.';

const txt = (v: unknown, max = 400) => kurz(typeof v === 'number' ? String(v) : v, max);

/** Antwort der Web-Suche lesen */
export class KiWebAntwort {
  /** Quellen nur aus groundingChunks (web.uri https, web.title), ohne Dubletten, höchstens 8 @param c Kandidat */
  static quellen(c: any): KiQuelle[] {
    const L =
      (c &&
        c.groundingMetadata &&
        Array.isArray(c.groundingMetadata.groundingChunks) &&
        c.groundingMetadata.groundingChunks) ||
      [];
    const out: KiQuelle[] = [];
    for (const g of L) {
      const w = g && g.web;
      const uri = w && typeof w.uri === 'string' ? w.uri.trim() : '';
      if (!/^https:\/\/[^\s"'<>]+$/.test(uri) || out.some(q => q.uri === uri)) continue;
      let host = uri;
      try {
        host = new URL(uri).hostname;
      } catch (e) {}
      out.push({titel: txt(w.title, 120) || host, uri});
      if (out.length >= 8) break;
    }
    return out;
  }
  /** erstes JSON-Objekt im Text (auch in ```json-Zäunen); null, wenn keins lesbar @param text */
  static json(text: string): any | null {
    const s = String(text || '');
    const zaun = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
    for (const k of [zaun ? zaun[1] : '', s]) {
      const a = k.indexOf('{'),
        e = k.lastIndexOf('}');
      if (a < 0 || e <= a) continue;
      try {
        const o = JSON.parse(k.slice(a, e + 1));
        if (o && typeof o === 'object' && !Array.isArray(o)) return o;
      } catch (err) {}
    }
    return null;
  }
  /** geprüfte Felder; null, wenn nichts Verwertbares @param o */
  static daten(o: any): KiWebDaten | null {
    if (!o || typeof o !== 'object') return null;
    const t = o.titel,
      r = o.reihe,
      f = o.formate && typeof o.formate === 'object' ? o.formate : {};
    const d: KiWebDaten = {
      titelOriginal: txt(t && typeof t === 'object' ? t.original : t, 200),
      titelDe: txt(t && typeof t === 'object' ? t.de : '', 200),
      reihe: txt(r && typeof r === 'object' ? r.name : r, 200),
      band: txt(r && typeof r === 'object' ? r.band : '', 20),
      status: txt(o.status, 40),
      terminEn: txt(o.erscheinungsterminEn, 40),
      terminDe: txt(o.erscheinungsterminDe, 40),
      formate: {print: txt(f.print), ebook: txt(f.ebook), hoerbuch: txt(f.hoerbuch)},
      hinweis: txt(o.hinweis, 600)
    };
    const leer = !d.titelOriginal && !d.titelDe && !d.reihe && !d.status && !d.terminEn && !d.terminDe && !d.hinweis;
    return leer ? null : d;
  }
  /** gesamte API-Antwort → Ergebnis @param j */
  static aus(j: unknown): KiWebErgebnis {
    const t = KiAntwort.text(j);
    if ('fehler' in t) return {ok: false, fehler: t.fehler};
    const c = (j as any).candidates[0];
    const se = c && c.groundingMetadata && c.groundingMetadata.searchEntryPoint;
    return {
      ok: true,
      daten: KiWebAntwort.daten(KiWebAntwort.json(t.text)),
      roh: t.text.slice(0, 4000),
      quellen: KiWebAntwort.quellen(c),
      vorschlaege: se && typeof se.renderedContent === 'string' ? se.renderedContent.slice(0, 20000) : ''
    };
  }
}

/** Fehlerarten: key (ungültig/keine Rechte), modell (404), limit (429), ueberlastet (5xx), http, netz, frist,
 * antwort (kein gültiges JSON), leer (nichts erkannt), blockiert, bild (Bild nicht lesbar) */
export class KiFehler extends Error {
  constructor(readonly art: string) {
    super('ki:' + art);
  }
  /** aus HTTP-Status (und ggf. Fehlertext der API) @param status @param body */
  static ausStatus(status: number, body = ''): KiFehler {
    if (status === 401 || status === 403) return new KiFehler('key');
    if (status === 400 && /API_KEY_INVALID|API key not valid|PERMISSION_DENIED/i.test(body)) return new KiFehler('key');
    if (status === 404) return new KiFehler('modell');
    if (status === 429) return new KiFehler('limit');
    if (status >= 500) return new KiFehler('ueberlastet');
    return new KiFehler('http');
  }
  /** aus einer geworfenen Ausnahme (fetch, AbortController) @param e */
  static aus(e: unknown): KiFehler {
    if (e instanceof KiFehler) return e;
    if (e && (e as {name?: string}).name === 'AbortError') return new KiFehler('frist');
    return new KiFehler('netz');
  }
  /** Schlüssel des Meldungstexts @param art */
  static text(art: string, web = false) {
    if (web && art === 'limit') return 'ki.f.limitWeb';
    return (
      'ki.f.' +
      (['key', 'modell', 'limit', 'ueberlastet', 'netz', 'frist', 'antwort', 'leer', 'blockiert', 'bild'].includes(art)
        ? art
        : 'http')
    );
  }
}

export const KI_SCHLUESSEL = new KiSchluessel();

/* ---------- Stand aus einem Player-Screenshot (Etappe 57): nur Rückfall, nur auf Tipp ---------- */
export type KiStand = {
  title: string;
  remainingMin: number | null;
  lengthMin: number | null;
  extrakt: ScreenshotExtrakt;
};
export const KI_STAND_SCHEMA = {
  type: 'OBJECT',
  properties: {
    titel: {type: 'STRING', nullable: true},
    restMinuten: {type: 'INTEGER', nullable: true},
    laengeMinuten: {type: 'INTEGER', nullable: true},
    kapitel: {type: 'INTEGER', nullable: true},
    kapitelGesamt: {type: 'INTEGER', nullable: true},
    minutenImKapitel: {type: 'INTEGER', nullable: true}
  }
};
export const KI_STAND_PROMPT =
  'This is a screenshot of an audiobook player (Audible or Spotify). Read only what is visible and answer with JSON that ' +
  'matches the schema: titel = book title, restMinuten = minutes left in the whole book, laengeMinuten = total length, ' +
  'kapitel = number of the current chapter or track, kapitelGesamt = number of chapters, minutenImKapitel = elapsed ' +
  'minutes in the current chapter. Use null for everything that is not visible. Do not guess.';
export class KiStandAntwort {
  static aus(j: unknown): KiStand {
    const r = KiAntwort.text(j);
    if ('fehler' in r) throw new KiFehler(r.fehler);
    let o: Record<string, unknown> | null;
    try {
      o = JSON.parse(r.text.replace(/^```(?:json)?\s*|\s*```$/g, ''));
    } catch (e) {
      throw new KiFehler('antwort');
    }
    const z = (x: unknown, max: number) =>
        typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= max ? Math.round(x) : null,
      rest = z(o && o.restMinuten, 20000),
      e: ScreenshotExtrakt = {},
      k = z(o && o.kapitel, 9999),
      g = z(o && o.kapitelGesamt, 9999),
      m = z(o && o.minutenImKapitel, 6000);
    if (k) e.kapitel = k;
    if (g) e.tracksGesamt = g;
    if (m !== null) e.trackMinuten = m;
    if (rest !== null) e.restMinuten = rest;
    if (rest === null && !k) throw new KiFehler('leer');
    return {
      title: o && typeof o.titel === 'string' ? o.titel.replace(/\s+/g, ' ').trim().slice(0, 200) : '',
      remainingMin: rest,
      lengthMin: z(o && o.laengeMinuten, 20000) || null,
      extrakt: e
    };
  }
}

/* ---------- andere Auflagen für die Cover-Suche (Etappe 52) ---------- */
export type KiAuflagen = {isbns: string[]; titel: string[]};
export const KI_AUFLAGEN_SCHEMA = {
  type: 'OBJECT',
  properties: {
    isbns: {type: 'ARRAY', items: {type: 'STRING'}},
    titel: {type: 'ARRAY', items: {type: 'STRING'}}
  },
  required: ['isbns', 'titel']
};
export const KI_AUFLAGEN_PROMPT = (title: string, author: string) =>
  `Book: "${title.slice(0, 200)}"${author ? ` by ${author.slice(0, 120)}` : ''}. ` +
  'List ISBN-13 numbers of other editions of exactly this book (any publisher, print or e-book) and alternative titles ' +
  '(original title, translated titles). Answer only with JSON that matches the schema. ' +
  'At most 6 ISBNs and 3 titles. Leave a list empty if you are not sure. Do not invent numbers.';
/** Antwort prüfen: nur ISBNs mit gültiger Prüfziffer, kurze Titel – alles wird danach in den Katalogen nachgeschlagen */
export class KiAuflagenAntwort {
  static aus(j: unknown): KiAuflagen {
    const r = KiAntwort.text(j);
    if ('fehler' in r) throw new KiFehler(r.fehler);
    let o: any;
    try {
      o = JSON.parse(r.text.replace(/^```(?:json)?\s*|\s*```$/g, ''));
    } catch (e) {
      throw new KiFehler('antwort');
    }
    const L = (x: unknown) => (Array.isArray(x) ? x.filter((y): y is string => typeof y === 'string') : []);
    return {
      isbns: [
        ...new Set(
          L(o && o.isbns)
            .map(x => Treffer.isbn(x))
            .filter(Boolean)
        )
      ].slice(0, 6),
      titel: [
        ...new Set(
          L(o && o.titel)
            .map(x => x.replace(/\s+/g, ' ').trim().slice(0, 200))
            .filter(Boolean)
        )
      ].slice(0, 3)
    };
  }
}
