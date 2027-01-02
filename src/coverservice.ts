/* BuchZeit – coverservice: Cover finden, speichern, zeichnen (Etappe 52). Keine Oberflächentexte.
   CoverSpeicher – Fund laden (lokal kopierbar oder „nur online“) und am Buch speichern;
   KiAuflagenHelfer – auf Tipp andere ISBNs, Auflagen und Originaltitel von der KI, nie ein Bild;
   PlatzhalterZeichner – schlichtes Bild aus Titel, Autor und Format, ohne KI;
   CoverService – setzt den Ablauf zusammen: ISBN → Titel + Autor → (auf Tipp) KI-Vorschläge → wieder die Kataloge. */
import {CSIZE, covAusUrl, covSet, covUrlOk} from './cover.js';
import {frist} from './buchquellen.js';
import {CoverQuellenClient} from './coverquellen.js';
import type {CoverFrage, CoverFund} from './coverquellen.js';
import {KI_SCHLUESSEL} from './kientwurf.js';
import type {KiAuflagen} from './kientwurf.js';

/** geladener Fund: bild = eigene Bilddaten; ohne bild nur als Webadresse nutzbar („nur online“) */
export type CoverKandidat = CoverFund & {bild: string | null};
type CoverBuch = CoverFrage & {id: string};
/** höchstens so viele Kacheln */
const MAX = 8;

export class CoverSpeicher {
  /** lässt sich die Adresse wenigstens anzeigen? */
  private anzeigbar(url: string): Promise<boolean> {
    return new Promise(ok => {
      const i = new Image(),
        z = setTimeout(() => ok(false), frist());
      i.onload = () => (clearTimeout(z), ok(i.naturalWidth >= 20));
      i.onerror = () => (clearTimeout(z), ok(false));
      i.referrerPolicy = 'no-referrer';
      i.src = url;
    });
  }
  /** Funde laden; lokal speicherbare zuerst, nicht ladbare entfallen */
  async laden(L: CoverFund[]): Promise<CoverKandidat[]> {
    const K = await Promise.all(
      L.slice(0, MAX).map(async (f): Promise<CoverKandidat | null> => {
        const bild = await covAusUrl(f.url);
        if (bild) return {...f, bild};
        return covUrlOk(f.url) && (await this.anzeigbar(f.url)) ? {...f, bild: null} : null;
      })
    );
    const da = K.filter((x): x is CoverKandidat => !!x),
      g = new Set<string>();
    return [...da.filter(x => x.bild && !g.has(x.bild) && !!g.add(x.bild)), ...da.filter(x => !x.bild)];
  }
  /** gewähltes Cover ans Buch; bei Hörbüchern als Cover der Buchausgabe gekennzeichnet */
  async uebernehmen(b: CoverBuch, k: CoverKandidat) {
    await covSet(b.id, k.bild || k.url, b.medium === 'lese' ? {} : {ba: true});
  }
  async platzhalter(b: CoverBuch, bild: string) {
    await covSet(b.id, bild, {ph: true});
  }
}

export class KiAuflagenHelfer {
  /** Schalter an, Alter bestätigt, Schlüssel da */
  get bereit() {
    return KI_SCHLUESSEL.bereit;
  }
  /** eine Anfrage pro Tipp; Fehler (KiFehler) gehen an den Aufrufer */
  async vorschlaege(b: CoverFrage): Promise<KiAuflagen> {
    const m = await import('./ki.js');
    return m.GEMINI.auflagen(b.title, b.author || '', KI_SCHLUESSEL.key);
  }
}

export class PlatzhalterZeichner {
  /** Zeilen umbrechen (reine Rechnung) @param breite misst einen Text @param max Breite @param n höchstens n Zeilen */
  static zeilen(text: string, breite: (s: string) => number, max: number, n: number) {
    const L: string[] = [];
    let z = '';
    for (const w of text.split(/\s+/).filter(Boolean)) {
      const v = z ? z + ' ' + w : w;
      if (!z || breite(v) <= max) z = v;
      else {
        L.push(z);
        z = w;
      }
    }
    if (z) L.push(z);
    const kuerzen = (s: string, immer: boolean) => {
      if (!immer && breite(s) <= max) return s;
      while (s && breite(s + '…') > max) s = s.slice(0, -1);
      return s.trimEnd() + '…';
    };
    return L.slice(0, n).map((s, i) => kuerzen(s, i === n - 1 && L.length > n));
  }
  /** @returns Bilddaten (JPEG) */
  zeichnen(b: CoverFrage): string {
    const c = document.createElement('canvas'),
      x = c.getContext('2d') as CanvasRenderingContext2D;
    c.width = c.height = CSIZE;
    let h = 0;
    for (const z of b.title) h = (h * 31 + z.charCodeAt(0)) >>> 0;
    x.fillStyle = `hsl(${h % 360} 35% 32%)`;
    x.fillRect(0, 0, CSIZE, CSIZE);
    x.fillStyle = 'rgba(255,255,255,.14)';
    x.fillRect(0, 0, 8, CSIZE);
    x.fillStyle = '#fff';
    x.textBaseline = 'top';
    const breite = (s: string) => x.measureText(s).width;
    x.font = '700 19px Manrope, system-ui, sans-serif';
    PlatzhalterZeichner.zeilen(b.title, breite, CSIZE - 30, 4).forEach((s, i) => x.fillText(s, 18, 14 + i * 23));
    x.font = '500 13px Manrope, system-ui, sans-serif';
    PlatzhalterZeichner.zeilen(b.author || '', breite, CSIZE - 56, 2).forEach((s, i) =>
      x.fillText(s, 18, 116 + i * 16)
    );
    x.font = '18px system-ui, sans-serif';
    x.fillText(b.medium === 'lese' ? '📖' : '🎧', CSIZE - 32, CSIZE - 30);
    return c.toDataURL('image/jpeg', 0.85);
  }
}

export class CoverService {
  constructor(
    readonly quellen = new CoverQuellenClient(),
    readonly speicher = new CoverSpeicher(),
    readonly ki = new KiAuflagenHelfer(),
    readonly zeichner = new PlatzhalterZeichner()
  ) {}
  /** Stufe 1 (ISBN), bei weniger als zwei Bildern dazu Stufe 2 (Titel + Autor) */
  async suchen(b: CoverFrage): Promise<CoverKandidat[]> {
    const A = b.isbn ? await this.speicher.laden(await this.quellen.zurIsbn(b.isbn, b.title)) : [];
    if (A.length >= 2) return A;
    return this.mischen(A, await this.speicher.laden(await this.quellen.zumTitel(b)));
  }
  /** KI nennt andere Auflagen; gesucht wird wieder nur in den Katalogen */
  async suchenMitKi(b: CoverFrage): Promise<CoverKandidat[]> {
    const v = await this.ki.vorschlaege(b),
      L = await Promise.all([
        ...v.isbns.map(i => this.quellen.zurIsbn(i, b.title)),
        ...v.titel.map(title => this.quellen.zumTitel({...b, title, lang: undefined}))
      ]);
    return this.speicher.laden(CoverQuellenClient.ohneDoppelte(L.flat()));
  }
  private mischen(A: CoverKandidat[], B: CoverKandidat[]) {
    const g = new Set<string>();
    const L = [...A, ...B].filter(x => !g.has(x.bild || x.url) && !!g.add(x.bild || x.url));
    return [...L.filter(x => x.bild), ...L.filter(x => !x.bild)].slice(0, MAX);
  }
}
export const COVER_SERVICE = new CoverService();
