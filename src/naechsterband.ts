/* BuchZeit – naechsterband (30.12., „Nächster Band – Stufe 1“): den nächsten Band einer Reihe im Katalog finden.
   Nur Kataloge ohne Schlüssel (Google Books, Open Library, DNB SRU), nur auf Klick, keine KI.
   ReihenAnfrage beschreibt, was gesucht wird; BandErkennung liest Bandnummern und bewertet Treffer (ohne Netz);
   je Katalog eine ReihenQuelle; NaechsterBandSuche führt zusammen; KatalogPruefungen merkt sich, wann zuletzt geprüft
   wurde (nur auf diesem Gerät). Keine Oberflächentexte. */
import {Isbn} from './werte.js';
import {Treffer, holeMitFrist, QuellenKette} from './buchquellen.js';
import type {RohTreffer} from './buchquellen.js';
import {GERAET} from './ablage.js';

export type Sprache = 'de' | 'en' | '';

/** Was gesucht wird: Band n der Reihe k */
export class ReihenAnfrage {
  constructor(
    readonly reihe: string,
    readonly nummer: number,
    readonly autor: string,
    readonly medium: string,
    readonly sprache: Sprache,
    readonly vorhandeneIsbn: readonly string[],
    readonly vorhandeneTitel: readonly string[]
  ) {}
  /** Nachname des Autors (für Kataloge, die nach Personen suchen) */
  get nachname() {
    const a = this.autor.trim();
    if (!a) return '';
    if (a.includes(',')) return a.split(',')[0].trim();
    const t = a.split(/\s+/);
    return t[t.length - 1];
  }
  /** Sprache aus den vorhandenen Bänden: Kennzeichen „englisch“ der App, sonst ISBN-Gruppe (3 = deutsch, 0/1 = englisch)
   * @param baende Bände mit lang und isbn */
  static spracheAus(baende: readonly {lang?: string; isbn?: string}[]): Sprache {
    const n = baende.length;
    if (!n) return '';
    if (baende.filter(b => b.lang === 'en').length * 2 > n) return 'en';
    let de = 0,
      en = 0;
    for (const b of baende) {
      const i = Isbn.aus(b.isbn || '');
      const d = i && i.art !== 'upc' ? i.isbn13 || '' : '';
      if (/^9783/.test(d)) de++;
      else if (/^978[01]/.test(d)) en++;
    }
    return de > en ? 'de' : en > de ? 'en' : '';
  }
}

/** ein möglicher nächster Band */
export class BandKandidat {
  constructor(
    readonly treffer: Treffer,
    /** erkannte Bandnummer (NaN = keine) */ readonly nummer: number,
    /** Erscheinungsdatum JJJJ-MM-TT, wenn der Katalog es genau kennt */ readonly datum: string,
    readonly sprache: Sprache,
    readonly quelle: string,
    readonly punkte: number,
    readonly gruende: readonly string[]
  ) {}
  /** erscheint erst noch? @param heute JJJJ-MM-TT */
  erscheintNoch(heute: string) {
    return !!this.datum && this.datum > heute;
  }
}

/** Rohdaten einer Reihen-Quelle: wie RohTreffer, dazu Reihentext, Band, Datum, Sprache */
export type RohKandidat = RohTreffer & {reihentext?: string; band?: unknown; datum?: unknown; sprache?: unknown};

const klein = (s: unknown) =>
  String(s ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/** Bandnummern lesen und Treffer bewerten (ohne Netz) */
export class BandErkennung {
  /** Mindestpunkte für die Anzeige */
  static readonly MIN = 4;
  /** Bandnummer aus Text: „Band 4“, „Bd. 4“, „Teil 4“, „Book 4“, „Vol. 4“, „#4“, „Книга 4“, „Том 4“, „<Reihe> 4“
   * @param text @param reihe Reihenname (für „<Reihe> 4“) */
  static nummer(text: unknown, reihe = ''): number {
    const s = String(text ?? '');
    const m = s.match(
      /(?:^|[\s(,.:;–-])(?:band|bd\.?|teil|buch|book|vol\.?|volume|tome|tom|том|книга|часть|folge|#)\s*(\d{1,3})(?!\d)/i
    );
    if (m) return +m[1];
    if (/^\s*\d{1,3}\s*$/.test(s)) return +s.trim();
    const r = klein(reihe);
    if (r) {
      const k = klein(s);
      const i = k.indexOf(r);
      if (i >= 0) {
        const nach = k.slice(i + r.length).match(/^\s*(\d{1,3})(?!\d)/);
        if (nach) return +nach[1];
      }
    }
    return NaN;
  }
  /** Datum JJJJ-MM-TT aus Katalogangaben („2027-03-15“; nur Jahr/Monat → '') @param d */
  static datum(d: unknown): string {
    const m = String(d ?? '').match(/\b(\d{4})-(\d\d)-(\d\d)\b/);
    return m ? `${m[1]}-${m[2]}-${m[3]}` : '';
  }
  /** Sprache aus Katalogangaben (de, ger, deu, en, eng) @param s */
  static sprache(s: unknown): Sprache {
    const x = String(s ?? '').toLowerCase();
    if (/^(de|ger|deu)\b/.test(x)) return 'de';
    if (/^(en|eng)\b/.test(x)) return 'en';
    return '';
  }
  /** Rohdaten einer Quelle bewerten; null = passt sicher nicht (andere Reihe, anderer Band, schon vorhanden)
   * @param a Anfrage @param r Rohdaten @param quelle Name der Quelle */
  static bewerten(a: ReihenAnfrage, r: RohKandidat, quelle: string): BandKandidat | null {
    /* Untertitel, der nur die Reihe nennt („Die Sturmlicht-Chroniken 4“), gehört zum Reihentext, nicht in den Titel */
    if (r.untertitel && klein(r.untertitel).includes(klein(a.reihe)))
      r = {...r, reihentext: [r.reihentext, r.untertitel].filter(Boolean).join(' · '), untertitel: ''};
    const t = Treffer.normal(r);
    if (!t) return null;
    const gruende: string[] = [];
    let p = 0;
    const alles = [t.title, r.untertitel, r.reihentext].map(x => String(x ?? '')).join(' · ');
    /* Reihenname muss vorkommen */
    if (!klein(alles).includes(klein(a.reihe))) return null;
    p += 2;
    gruende.push('reihe');
    /* Band: genau n+1 zählt, ein anderer Band schließt aus, keiner ist schwach */
    let n = BandErkennung.nummer(r.band, a.reihe);
    if (isNaN(n)) n = BandErkennung.nummer(alles, a.reihe);
    if (!isNaN(n) && n !== a.nummer) return null;
    if (n === a.nummer) {
      p += 3;
      gruende.push('band');
    }
    /* Autor */
    const nn = klein(a.nachname);
    if (nn) {
      if (klein(t.author).includes(nn)) {
        p += 2;
        gruende.push('autor');
      } else if (t.author) p -= 2;
    }
    /* schon vorhanden? */
    if (t.isbn && a.vorhandeneIsbn.includes(t.isbn)) return null;
    const titel = [klein(t.title), klein(Treffer.titel(r.title))];
    if (a.vorhandeneTitel.some(v => titel.includes(klein(v)))) return null;
    /* Sprache */
    const sp = BandErkennung.sprache(r.sprache);
    if (a.sprache && sp) {
      if (sp === a.sprache) {
        p += 1;
        gruende.push('sprache');
      } else p -= 3;
    }
    return new BandKandidat(t, n, BandErkennung.datum(r.datum), sp, quelle, p, gruende);
  }
}

/** ein Katalog, der Bände einer Reihe sucht */
export interface ReihenQuelle {
  readonly name: string;
  /** Rohdaten möglicher Bände; Netzfehler und Frist werfen */
  suche(a: ReihenAnfrage): Promise<RohKandidat[]>;
}

export class GoogleBooksReihe implements ReihenQuelle {
  readonly name = 'google';
  static url(a: ReihenAnfrage) {
    const q = [`intitle:"${a.reihe}"`, a.nachname ? `inauthor:"${a.nachname}"` : ''].filter(Boolean).join('+');
    return `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q).replace(/%2B/g, '+')}&maxResults=20&printType=books${a.sprache ? '&langRestrict=' + a.sprache : ''}`;
  }
  async suche(a: ReihenAnfrage) {
    const j = await holeMitFrist(GoogleBooksReihe.url(a));
    return ((j && j.items) || []).map((x: any) => GoogleBooksReihe.roh(x.volumeInfo || {}));
  }
  static roh(v: any): RohKandidat {
    const s = (v.seriesInfo && v.seriesInfo.bookDisplayNumber) || '';
    return {
      title: v.title,
      untertitel: v.subtitle,
      author: (v.authors || [])[0],
      umfang: +v.pageCount || 0,
      isbn: ((v.industryIdentifiers || []).find((i: any) => i.type === 'ISBN_13') || {}).identifier,
      cover: (v.imageLinks || {}).thumbnail,
      jahr: v.publishedDate,
      datum: v.publishedDate,
      sprache: v.language,
      band: s
    };
  }
}

export class OpenLibraryReihe implements ReihenQuelle {
  readonly name = 'openlibrary';
  static url(a: ReihenAnfrage) {
    return `https://openlibrary.org/search.json?q=${encodeURIComponent(a.reihe)}${a.nachname ? '&author=' + encodeURIComponent(a.nachname) : ''}${a.sprache === 'de' ? '&language=ger' : a.sprache === 'en' ? '&language=eng' : ''}&limit=20&fields=title,subtitle,author_name,first_publish_year,isbn,cover_i,language,number_of_pages_median`;
  }
  async suche(a: ReihenAnfrage) {
    const j = await holeMitFrist(OpenLibraryReihe.url(a));
    return ((j && j.docs) || []).map((d: any): RohKandidat => ({
      title: d.title,
      untertitel: d.subtitle,
      author: (d.author_name || [])[0],
      umfang: +d.number_of_pages_median || 0,
      isbn: (d.isbn || []).find((x: string) => /^97[89]\d{10}$/.test(x)),
      cover: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg` : '',
      jahr: d.first_publish_year,
      sprache: (d.language || []).length === 1 ? d.language[0] : ''
    }));
  }
}

/** DNB SRU, Format MARC21-xml: 245 Titel, 490 Reihe mit Band ($v), 100 Person, 264/260 Jahr, 020 ISBN, 041 Sprache */
export class DnbReihe implements ReihenQuelle {
  readonly name = 'dnb';
  static url(a: ReihenAnfrage) {
    const q = [`tit=${a.reihe}`, a.nachname ? `per=${a.nachname}` : ''].filter(Boolean).join(' and ');
    return `https://services.dnb.de/sru/dnb?version=1.1&operation=searchRetrieve&query=${encodeURIComponent(q)}&recordSchema=MARC21-xml&maximumRecords=20`;
  }
  async suche(a: ReihenAnfrage) {
    return DnbReihe.lesen(String((await holeMitFrist(DnbReihe.url(a), 'text')) || ''));
  }
  /** Datensätze aus MARC21-xml lesen (ohne DOM) @param xml */
  static lesen(xml: string): RohKandidat[] {
    const recs = xml.split(/<leader\b[^>]*>/).slice(1); /* jeder MARC-Datensatz hat genau einen leader */
    return recs.map(r => {
      const feld = (tag: string, code: string) => {
        const f = r.match(new RegExp(`<datafield[^>]*tag="${tag}"[^>]*>([\\s\\S]*?)</datafield>`));
        if (!f) return '';
        const s = f[1].match(new RegExp(`<subfield code="${code}">([\\s\\S]*?)</subfield>`));
        return s ? DnbReihe.ent(s[1]) : '';
      };
      /* mehrteilige Werke: 245 a = Reihe, n = Band, p = Titel des Bandes */
      const teil = feld('245', 'p');
      return {
        title: teil || feld('245', 'a'),
        untertitel: feld('245', 'b'),
        author: feld('100', 'a'),
        umfang: feld('300', 'a'),
        isbn: feld('020', 'a') || feld('020', '9'),
        jahr: feld('264', 'c') || feld('260', 'c'),
        sprache: feld('041', 'a'),
        reihentext: [teil ? feld('245', 'a') : '', feld('490', 'a'), feld('490', 'v')].filter(Boolean).join(' · '),
        band: feld('490', 'v') || feld('245', 'n')
      };
    });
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

/** Ergebnis einer Suche */
export type BandErgebnis = {
  kandidaten: BandKandidat[];
  protokoll: {q: string; ergebnis: string}[];
  /** keine Quelle erreichbar (alle Netz/Frist/HTTP) */ gestoert: boolean;
  am: string;
};

/** Quellen nacheinander fragen, zusammenführen (gleiche ISBN oder gleicher Titel), nach Punkten ordnen */
export class NaechsterBandSuche {
  constructor(readonly quellen: ReihenQuelle[]) {}
  async suche(a: ReihenAnfrage, heute: string): Promise<BandErgebnis> {
    const protokoll: BandErgebnis['protokoll'] = [];
    const alle: BandKandidat[] = [];
    let erreicht = 0;
    for (const q of this.quellen) {
      try {
        const roh = await q.suche(a);
        erreicht++;
        const k = roh.map(r => BandErkennung.bewerten(a, r, q.name)).filter((x): x is BandKandidat => !!x);
        protokoll.push({q: q.name, ergebnis: k.length ? 'treffer ' + k.length : 'nichts'});
        alle.push(...k);
      } catch (e) {
        protokoll.push({q: q.name, ergebnis: QuellenKette.fehler(e)});
      }
    }
    return {kandidaten: NaechsterBandSuche.zusammen(alle), protokoll, gestoert: !erreicht, am: heute};
  }
  /** Dubletten zusammenführen (bester behält fehlende Angaben der anderen), nach Punkten, höchstens 5
   * @param L Kandidaten */
  static zusammen(L: BandKandidat[]): BandKandidat[] {
    const schluessel = (k: BandKandidat) => k.treffer.isbn || klein(k.treffer.title);
    const g = new Map<string, BandKandidat[]>();
    for (const k of L.filter(k => k.punkte >= BandErkennung.MIN)) {
      const s = schluessel(k);
      g.set(s, [...(g.get(s) || []), k]);
    }
    const out = [...g.values()].map(gr => {
      const [b, ...rest] = gr.sort((x, y) => y.punkte - x.punkte);
      const t = {...b.treffer};
      for (const r of rest) {
        if (!t.cover) t.cover = r.treffer.cover;
        if (!t.umfang) t.umfang = r.treffer.umfang;
        if (!t.isbn) t.isbn = r.treffer.isbn;
      }
      const datum = b.datum || rest.map(r => r.datum).find(Boolean) || '';
      return new BandKandidat(
        t,
        b.nummer,
        datum,
        b.sprache,
        [b.quelle, ...rest.map(r => r.quelle)].join(', '),
        b.punkte,
        b.gruende
      );
    });
    return out
      .sort((x, y) => y.punkte - x.punkte || (y.treffer.jahr || '').localeCompare(x.treffer.jahr || ''))
      .slice(0, 5);
  }
}

/** wann eine Reihe zuletzt im Katalog geprüft wurde (nur auf diesem Gerät, nicht in Sicherung oder Drive) */
export type Pruefung = {am: string; n: number; anzahl: number};
export class KatalogPruefungen {
  static readonly KEY = 'buchzeit.katalog';
  private lesen(): Record<string, Pruefung> {
    const d = GERAET.lesen<Record<string, Pruefung>>(KatalogPruefungen.KEY);
    return d && typeof d === 'object' ? d : {};
  }
  von(reihe: string): Pruefung | null {
    const p = this.lesen()[reihe];
    return p && typeof p.am === 'string' ? p : null;
  }
  merken(reihe: string, p: Pruefung) {
    const d = this.lesen();
    d[reihe] = p;
    GERAET.schreiben(KatalogPruefungen.KEY, d);
  }
}

export const BAND_SUCHE = new NaechsterBandSuche([new GoogleBooksReihe(), new OpenLibraryReihe(), new DnbReihe()]);
export const PRUEFUNGEN = new KatalogPruefungen();
