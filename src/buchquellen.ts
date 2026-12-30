/* BuchZeit – buchquellen: Buchdaten zu einer ISBN aus freien Quellen ohne Schlüssel (30.12.).
   Jede Quelle ist eine eigene Klasse (BuchQuelle); die QuellenKette fragt sie der Reihe nach:
   Open Library → Google Books → DNB (Deutsche Nationalbibliothek, SRU, letzter Rückfall für deutsche Ausgaben).
   Alle Abfragen haben eine Frist (Standard 6 s, Tests: window.__bzSuchFrist), alle Treffer laufen durch Treffer.normal().
   Keine Oberflächentexte: Anzeige und Meldungen bleiben in scanner.ts. */
import {Isbn} from './werte.js';

export type Treffer = {title: string; author: string; umfang: number; isbn: string; cover: string; jahr: string};

/** Rohdaten einer Quelle, bevor sie vereinheitlicht werden */
export type RohTreffer = {
  title?: unknown;
  untertitel?: unknown;
  author?: unknown;
  umfang?: unknown;
  isbn?: unknown;
  cover?: unknown;
  jahr?: unknown;
};

/** Vorgabe-Frist je Abfrage in Millisekunden */
export const FRIST_MS = 6000;
export const frist = (): number => {
  const w = typeof window !== 'undefined' ? (window as unknown as {__bzSuchFrist?: number}).__bzSuchFrist : undefined;
  return typeof w === 'number' && w > 0 ? w : FRIST_MS;
};

/** Abfrage mit Frist: bricht nach ms ab (AbortController); Fehler, Zeitüberschreitung und HTTP-Fehler werfen
 * @param url Adresse @param art json | text @param ms Frist */
export async function holeMitFrist(url: string, art: 'json' | 'text' = 'json', ms = frist()): Promise<any> {
  const ac = new AbortController(),
    z = setTimeout(() => ac.abort(), ms);
  try {
    const r = await fetch(url, {
      signal: ac.signal,
      headers: {Accept: art === 'json' ? 'application/json' : 'application/xml'}
    });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return art === 'json' ? await r.json() : await r.text();
  } finally {
    clearTimeout(z);
  }
}

const text = (v: unknown) =>
  String(v ?? '')
    .replace(/\s+/g, ' ')
    .trim();

/** Einheitliche Form für Treffer aller Quellen */
export const Treffer = {
  /** Titel: „Titel : Untertitel / Verantwortliche“ (DNB) → „Titel: Untertitel“; Untertitel aus eigenem Feld angehängt */
  titel(t: unknown, u?: unknown): string {
    let s = text(t).split(' / ')[0].trim();
    s = s.replace(/\s+:\s+/g, ': ');
    const ut = text(u);
    if (ut && !s.toLowerCase().includes(ut.toLowerCase())) s += ': ' + ut;
    return s.replace(/[\s:;,./]+$/, '');
  },
  /** Person: „Lynch, Scott [Verfasser]“ → „Scott Lynch“; Rollen in Klammern entfallen */
  person(a: unknown): string {
    const s = text(a)
      .replace(/\s*\[[^\]]*\]/g, '')
      .replace(/\s*\([^)]*\)$/, '')
      .trim();
    /* nur „Nachname, Vorname“ drehen (Nachname ein Wort), nicht „Martin Luther King, Jr.“ */
    const m = s.match(/^([^,\s]+(?:-[^,\s]+)?),\s*([^,]+)$/);
    return m ? `${m[2]} ${m[1]}`.trim() : s;
  },
  /** Seiten: Zahl oder „848 S.“ / „XII, 848 Seiten“ → 848 */
  seiten(u: unknown): number {
    if (typeof u === 'number') return u > 0 && u < 100000 ? Math.round(u) : 0;
    const m = text(u).match(/(\d{1,5})\s*(S\.|Seiten|p\.|pages)/i) || text(u).match(/^(\d{1,5})$/);
    return m ? +m[1] : 0;
  },
  /** Jahr: erste vierstellige Jahreszahl */
  jahr(j: unknown): string {
    const m = text(j).match(/\b(1[5-9]\d\d|20\d\d)\b/);
    return m ? m[1] : '';
  },
  /** ISBN als ISBN-13 (ISBN-10 umgerechnet); ungültig → '' */
  isbn(i: unknown): string {
    const z = text(i).match(/[\dXx][\d\sXx-]{8,16}[\dXx]/);
    const x = Isbn.aus(z ? z[0] : '');
    return x && x.art !== 'upc' ? x.isbn13 || '' : '';
  },
  /** Cover: nur https (http wird https), Google-Wellen-Rand entfernt */
  cover(c: unknown): string {
    const s = text(c)
      .replace(/^http:\/\//, 'https://')
      .replace(/&edge=curl/, '');
    return /^https:\/\/[^\s"'<>]+$/.test(s) ? s : '';
  },
  /** Rohdaten → Treffer; ohne Titel null @param r @param isbn bekannte ISBN der Anfrage */
  normal(r: RohTreffer | null | undefined, isbn = ''): Treffer | null {
    if (!r) return null;
    const title = Treffer.titel(r.title, r.untertitel);
    if (!title) return null;
    return {
      title,
      author: Treffer.person(r.author),
      umfang: Treffer.seiten(r.umfang),
      isbn: Treffer.isbn(r.isbn) || Treffer.isbn(isbn),
      cover: Treffer.cover(r.cover),
      jahr: Treffer.jahr(r.jahr)
    };
  }
};

/** Eine Quelle für Buchdaten zu einer ISBN */
export interface BuchQuelle {
  readonly name: string;
  /** Treffer oder null (nicht gefunden); Netzfehler und Frist werfen */
  isbn(isbn: string): Promise<Treffer | null>;
  /** nur ein Cover zur ISBN ('' = keins) */
  cover?(isbn: string): Promise<string>;
}

export class OpenLibraryQuelle implements BuchQuelle {
  readonly name = 'openlibrary';
  async isbn(isbn: string) {
    const j = await holeMitFrist(`https://openlibrary.org/api/books?bibkeys=ISBN:${isbn}&format=json&jscmd=data`);
    const b = j && j[`ISBN:${isbn}`];
    if (!b) return null;
    return Treffer.normal(
      {
        title: b.title,
        untertitel: b.subtitle,
        author: ((b.authors || [])[0] || {}).name,
        umfang: +b.number_of_pages || 0,
        cover: (b.cover || {}).medium,
        jahr: b.publish_date
      },
      isbn
    );
  }
}

export class GoogleBooksQuelle implements BuchQuelle {
  readonly name = 'google';
  async isbn(isbn: string) {
    const j = await holeMitFrist(`https://www.googleapis.com/books/v1/volumes?q=isbn:${isbn}&maxResults=1`);
    return GoogleBooksQuelle.treffer(j && j.items && j.items[0] && j.items[0].volumeInfo, isbn);
  }
  async cover(isbn: string) {
    const t = await this.isbn(isbn);
    return t ? t.cover : '';
  }
  /** volumeInfo → Treffer (auch für die Titelsuche) */
  static treffer(v: any, isbn = ''): Treffer | null {
    if (!v) return null;
    return Treffer.normal(
      {
        title: v.title,
        untertitel: v.subtitle,
        author: (v.authors || [])[0],
        umfang: +v.pageCount || 0,
        isbn: ((v.industryIdentifiers || []).find((i: any) => i.type === 'ISBN_13') || {}).identifier,
        cover: (v.imageLinks || {}).thumbnail,
        jahr: v.publishedDate
      },
      isbn
    );
  }
}

/** DNB über SRU (ohne Token), Format oai_dc; liefert kein Cover */
export class DnbQuelle implements BuchQuelle {
  readonly name = 'dnb';
  static url = (isbn: string) =>
    `https://services.dnb.de/sru/dnb?version=1.1&operation=searchRetrieve&query=num%3D${isbn}&recordSchema=oai_dc&maximumRecords=1`;
  async isbn(isbn: string) {
    const xml = await holeMitFrist(DnbQuelle.url(isbn), 'text');
    return Treffer.normal(DnbQuelle.lesen(String(xml || '')), isbn);
  }
  /** erster Datensatz aus der SRU-Antwort (ohne DOM, damit auch ohne Browser prüfbar) @param xml */
  static lesen(xml: string): RohTreffer | null {
    if (!/<numberOfRecords>\s*[1-9]/.test(xml)) return null;
    const feld = (tag: string) => {
      const m = xml.match(new RegExp(`<dc:${tag}\\b[^>]*>([\\s\\S]*?)</dc:${tag}>`));
      return m ? DnbQuelle.ent(m[1]) : '';
    };
    const alle = (tag: string) =>
      [...xml.matchAll(new RegExp(`<dc:${tag}\\b([^>]*)>([\\s\\S]*?)</dc:${tag}>`, 'g'))].map(m => ({
        a: m[1],
        v: DnbQuelle.ent(m[2])
      }));
    const autor = alle('creator').find(c => /\[Verfasser\]|\[Autor\]/.test(c.v)) || alle('creator')[0];
    const isbn = alle('identifier').find(i => /ISBN/.test(i.a));
    return {
      title: feld('title'),
      author: autor ? autor.v : '',
      umfang: feld('format'),
      isbn: isbn ? isbn.v : '',
      jahr: feld('date')
    };
  }
  static ent = (s: string) =>
    s
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&amp;/g, '&')
      .normalize('NFC');
}

/** Ergebnis der Kette mit Protokoll je Quelle (für Tests und Fehlersuche) */
export type KettenErgebnis = {treffer: Treffer | null; quelle: string; protokoll: {q: string; ergebnis: string}[]};

/** Quellen der Reihe nach fragen; fehlt dem Treffer das Cover, die übrigen Quellen nur nach dem Cover fragen */
export class QuellenKette {
  constructor(readonly quellen: BuchQuelle[]) {}
  async suche(isbn: string): Promise<KettenErgebnis> {
    const protokoll: KettenErgebnis['protokoll'] = [];
    for (let i = 0; i < this.quellen.length; i++) {
      const q = this.quellen[i];
      let t: Treffer | null = null;
      try {
        t = await q.isbn(isbn);
        protokoll.push({q: q.name, ergebnis: t ? 'treffer' : 'nichts'});
      } catch (e) {
        protokoll.push({q: q.name, ergebnis: QuellenKette.fehler(e)});
      }
      if (!t) continue;
      for (const w of this.quellen.slice(i + 1)) {
        if (t.cover || !w.cover) continue;
        try {
          t.cover = Treffer.cover(await w.cover(isbn));
          protokoll.push({q: w.name, ergebnis: t.cover ? 'cover' : 'kein cover'});
        } catch (e) {
          protokoll.push({q: w.name, ergebnis: QuellenKette.fehler(e)});
        }
      }
      return {treffer: t, quelle: q.name, protokoll};
    }
    return {treffer: null, quelle: '', protokoll};
  }
  /** Fehlerart: frist (abgebrochen) oder netz (auch CORS, für Skripte nicht unterscheidbar) oder HTTP-Status */
  static fehler(e: unknown): string {
    const n = e && (e as {name?: string}).name,
      m = String((e && (e as {message?: string}).message) || '');
    if (n === 'AbortError') return 'frist';
    if (/^HTTP \d+/.test(m)) return m.toLowerCase();
    return 'netz';
  }
}

/** Die Kette der App */
export const KETTE = new QuellenKette([new OpenLibraryQuelle(), new GoogleBooksQuelle(), new DnbQuelle()]);
