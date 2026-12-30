/* BuchZeit – kientwurf (ki-mvp): Fachklassen der optionalen KI-Hilfe, ohne Bildschirm und ohne Netz.
   KiSchluessel: Schalter und eigener Gemini-Key (BYOK) – nur im Gerätespeicher bzw. nur für diese Sitzung,
     nie in Sicherung, Drive-Abgleich oder Export (eigene Schlüssel außerhalb von buchzeit.v1).
   KiAntwort: Antwort der API → strenger JSON-Entwurf (Titel, Autor, ISBN, Seiten, Reihe, Band, Jahr), geprüft.
   KiFehler: HTTP-Status und Netzfehler → Fehlerart (für verständliche Meldungen, kein Endlos-Wiederholen).
   Keine Oberflächentexte; das Netz steckt in ki.ts, das nur bei Bedarf nachgeladen wird. */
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
  constructor(
    private lokal: Ablage | null = fenster('localStorage'),
    private sitzung: Ablage | null = fenster('sessionStorage')
  ) {}
  /** Schalter an? (Standard: aus) */
  get an() {
    try {
      return !!this.lokal && this.lokal.getItem(KiSchluessel.SCHALTER) === '1';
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
  /** Schalter an und Key vorhanden */
  get bereit() {
    return this.an && !!this.key;
  }
  /** Form prüfen: ohne Leerzeichen, 20–200 Zeichen aus Buchstaben, Ziffern, - und _ @param k */
  static gueltig(k: unknown) {
    return /^[A-Za-z0-9_-]{20,200}$/.test(String(k ?? ''));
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
  static text(art: string) {
    return (
      'ki.f.' +
      (['key', 'modell', 'limit', 'ueberlastet', 'netz', 'frist', 'antwort', 'leer', 'blockiert', 'bild'].includes(art)
        ? art
        : 'http')
    );
  }
}

export const KI_SCHLUESSEL = new KiSchluessel();
