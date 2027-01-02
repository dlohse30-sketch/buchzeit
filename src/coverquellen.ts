/* BuchZeit – coverquellen: Cover-Kandidaten aus freien Katalogen (Etappe 52, CoverQuellenClient). Ohne DOM, ohne Texte.
   Stufe 1: zur ISBN (Open Library, Google Books über die vorhandene QuellenKette). Stufe 2: Titel + Autor (+ Sprache).
   Ohne Apple/iTunes. Alle Abfragen laufen nur auf Tipp, mit der Frist aus buchquellen.ts. */
import {GoogleBooksQuelle, KETTE, Treffer, holeMitFrist} from './buchquellen.js';
import type {QuellenKette} from './buchquellen.js';

export type CoverFrage = {title: string; author?: string; isbn?: string; lang?: string; medium?: string};
export type CoverFund = {url: string; quelle: string; titel: string; autor: string; jahr: string};

const klein = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[([].*?[)\]]/g, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
/** passt der gefundene Titel zum gesuchten? (gleich, oder einer beginnt mit dem anderen – Untertitel, Reihenzusatz) */
export function titelPasst(a: string, b: string) {
  const x = klein(a),
    y = klein(b);
  if (!x || !y) return false;
  return x === y || (Math.min(x.length, y.length) >= 4 && (x.startsWith(y + ' ') || y.startsWith(x + ' ')));
}
const nachname = (a = '') => {
  const t = klein(a.split(/[,&;]/)[0]).split(' ');
  return t[t.length - 1] || '';
};

export class CoverQuellenClient {
  constructor(private kette: QuellenKette = KETTE) {}
  /** Stufe 1: Cover zu einer ISBN */
  async zurIsbn(isbn: string, titel = ''): Promise<CoverFund[]> {
    const i = Treffer.isbn(isbn);
    if (!i) return [];
    const ol = {
      url: `https://covers.openlibrary.org/b/isbn/${i}-M.jpg?default=false`,
      quelle: 'openlibrary',
      titel,
      autor: '',
      jahr: ''
    };
    const andere = await Promise.all(
      this.kette.quellen.map(async q => {
        if (!q.cover) return null;
        try {
          const url = Treffer.cover(await q.cover(i));
          return url ? {url, quelle: q.name, titel, autor: '', jahr: ''} : null;
        } catch (e) {
          return null;
        }
      })
    );
    return CoverQuellenClient.ohneDoppelte([ol, ...andere.filter((x): x is CoverFund => !!x)]);
  }
  /** Stufe 2: Titel + Autor + Sprache; nur Funde, deren Titel passt */
  async zumTitel(f: CoverFrage): Promise<CoverFund[]> {
    const n = nachname(f.author),
      L = await Promise.all([this.google(f, n), this.openLibrary(f, n)]);
    return CoverQuellenClient.ohneDoppelte(L.flat().filter(x => titelPasst(x.titel, f.title)));
  }
  private async google(f: CoverFrage, n: string): Promise<CoverFund[]> {
    try {
      const q = `intitle:"${f.title.replace(/"/g, '')}"${n ? ` inauthor:${n}` : ''}`;
      const j = await holeMitFrist(
        `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}&maxResults=10&printType=books${f.lang ? `&langRestrict=${f.lang}` : ''}`
      );
      return ((j.items || []) as {volumeInfo: unknown}[])
        .map(x => GoogleBooksQuelle.treffer(x.volumeInfo))
        .filter((t): t is Treffer => !!t && !!t.cover)
        .map(t => ({url: t.cover, quelle: 'google', titel: t.title, autor: t.author, jahr: t.jahr}));
    } catch (e) {
      return [];
    }
  }
  private async openLibrary(f: CoverFrage, n: string): Promise<CoverFund[]> {
    try {
      const j = await holeMitFrist(
        `https://openlibrary.org/search.json?title=${encodeURIComponent(f.title)}${n ? `&author=${encodeURIComponent(n)}` : ''}&limit=6&fields=title,author_name,cover_i,first_publish_year`
      );
      return (
        (j.docs || []) as {title?: string; author_name?: string[]; cover_i?: number; first_publish_year?: number}[]
      )
        .filter(d => d.cover_i && d.title)
        .map(d => ({
          url: `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg`,
          quelle: 'openlibrary',
          titel: d.title as string,
          autor: (d.author_name || [])[0] || '',
          jahr: Treffer.jahr(d.first_publish_year)
        }));
    } catch (e) {
      return [];
    }
  }
  static ohneDoppelte(L: CoverFund[]) {
    const g = new Set<string>();
    return L.filter(x => !g.has(x.url) && !!g.add(x.url));
  }
}
