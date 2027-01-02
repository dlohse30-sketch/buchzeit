/* BuchZeit – erkennung (OOP-Etappe 4): Screenshot-Erkennung als Pipeline aus drei austauschbaren Teilen.
   BildVorverarbeitung (Bild vorbereiten) → TexterkennungAdapter (Bild → Text, auf dem Gerät) → QuellParser
   (Text → Bücher, Hörstand, Sammelband-Teile oder Zitat). So lässt sich z. B. der Parser für eine neue Quelle
   ergänzen oder die Texterkennung tauschen, ohne die anderen Teile anzufassen. Kein Bildschirmtext. */
import {extrakt} from './screenshotextrakt.js';
import type {ScreenshotExtrakt} from './screenshotextrakt.js';
import {ocrImage, ocrPlan} from './ocr.js';
import {parseBooksParts, parseBooksText, parseColText, parseCredits, parseStandText} from './text.js';
import {covFromFile} from './cover.js';

/** Stufe 1: Bild vorbereiten (Größe, Graustufen, Kontrast) */
export interface BildVorverarbeitung {
  vorbereiten(f: File): Promise<File>;
}
/** Stufe 2: Bild → Text */
export interface TexterkennungAdapter {
  erkennen(f: File): Promise<string>;
}
/** Stufe 3: Texte (je Bild) → Ergebnis einer Quelle */
export interface QuellParser<R> {
  art: string;
  auswerten(texte: string[], bilder: File[]): Promise<R> | R;
}

/** unverändert durchreichen (Rückfall, Tests) */
export class OhneVorverarbeitung implements BildVorverarbeitung {
  async vorbereiten(f: File) {
    return f;
  }
}
/** Ergebnis der letzten Vorbereitung (für Tests und Fehlersuche) */
export interface VorbereitungsInfo {
  art: 'vorbereitet' | 'original';
  breite: number;
  hoehe: number;
  /** warum das Original genommen wurde */ grund?: string;
}
/** Bild vorbereiten: auf eine gut lesbare Breite skalieren (kleine Bilder bis 3× größer, sehr große kleiner),
 * Graustufen und Kontrast strecken (dunkelste 2 % → schwarz, hellste 2 % → weiß). Klappt etwas nicht
 * (kein Bild, kein Canvas, nicht lesbar), geht das Original unverändert weiter. */
export class KontrastVorverarbeitung implements BildVorverarbeitung {
  zuletzt: VorbereitungsInfo | null = null;
  constructor(
    readonly minBreite = 1000,
    readonly maxBreite = 2400
  ) {}
  /** Zielgröße @param w @param h @param min @param max */
  static masse(w: number, h: number, min: number, max: number) {
    const f = w < min ? Math.min(3, min / w) : w > max ? max / w : 1;
    return {w: Math.max(1, Math.round(w * f)), h: Math.max(1, Math.round(h * f)), faktor: f};
  }
  /** Graustufen und Kontrast strecken, direkt in den Pixeldaten (RGBA) @param d */
  static kontrast(d: Uint8ClampedArray) {
    const n = d.length / 4,
      hist = new Array(256).fill(0),
      g = new Uint8ClampedArray(n);
    for (let i = 0; i < n; i++) {
      const v = Math.round(0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]);
      g[i] = v;
      hist[v]++;
    }
    const grenze = n * 0.02;
    let lo = 0,
      hi = 255,
      s = 0;
    while (lo < 255 && (s += hist[lo]) < grenze) lo++;
    s = 0;
    while (hi > 0 && (s += hist[hi]) < grenze) hi--;
    const spanne = hi > lo ? hi - lo : 0;
    for (let i = 0; i < n; i++) {
      const v = spanne ? ((g[i] - lo) * 255) / spanne : g[i];
      d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v;
    }
    return {lo, hi};
  }
  async vorbereiten(f: File) {
    const original = (grund: string, w = 0, h = 0) => {
      this.zuletzt = {art: 'original', breite: w, hoehe: h, grund};
      return f;
    };
    if (!f || !/^image\//.test(f.type)) return original('kein Bild');
    try {
      const bmp = await createImageBitmap(f),
        m = KontrastVorverarbeitung.masse(bmp.width, bmp.height, this.minBreite, this.maxBreite);
      if (m.w * m.h > 40e6) return original('zu groß', bmp.width, bmp.height);
      const c = document.createElement('canvas');
      c.width = m.w;
      c.height = m.h;
      const x = c.getContext('2d', {willReadFrequently: true});
      if (!x) return original('kein Canvas', bmp.width, bmp.height);
      x.imageSmoothingQuality = 'high';
      x.drawImage(bmp, 0, 0, m.w, m.h);
      if (bmp.close) bmp.close();
      const px = x.getImageData(0, 0, m.w, m.h);
      KontrastVorverarbeitung.kontrast(px.data);
      x.putImageData(px, 0, 0);
      const blob: Blob | null = await new Promise(ok => c.toBlob(ok, 'image/png'));
      if (!blob) return original('nicht gespeichert', m.w, m.h);
      this.zuletzt = {art: 'vorbereitet', breite: m.w, hoehe: m.h};
      return new File([blob], (f.name || 'bild').replace(/\.\w+$/, '') + '.png', {type: 'image/png'});
    } catch (e) {
      return original('nicht lesbar');
    }
  }
}
/** Tesseract auf dem Gerät (Sprachdaten je Oberfläche; in Tests ein vorgegebener Text) */
export class TesseractAdapter implements TexterkennungAdapter {
  async erkennen(f: File) {
    return String((await ocrImage(f)) || '');
  }
}

/** erkannte Bücher (Bibliothek, Merkzettel, Detailseite) mit Audible-Guthaben */
export type BuecherErgebnis = any[] & {credits?: ReturnType<typeof parseCredits>};
/** Audible: Bibliothek, Merkzettel oder Detailseite; Guthaben; bei einer Detailseite das Cover */
export class AudibleListenParser implements QuellParser<BuecherErgebnis> {
  art = 'audible-liste';
  async auswerten(texte: string[], bilder: File[]) {
    const items: BuecherErgebnis = parseBooksParts(texte, ocrPlan(false));
    items.credits = parseCredits(texte.join('\n'));
    /* Detailseite = ein Bild mit genau einem Buch samt Länge: Cover dazu ausschneiden */
    for (let i = 0; i < texte.length; i++) {
      const one = parseBooksText(texte[i], ocrPlan(false));
      if (one.length !== 1 || !one[0].lengthMin) continue;
      const it = items.find(x => x.title === one[0].title);
      if (!it || it.cov) continue;
      try {
        it.cov = await covFromFile(bilder[i]);
      } catch (e) {}
    }
    return items;
  }
}
/** Player-Screenshot (Audible; Spotify experimentell): Buch und Restzeit für den Hörstand */
export class PlayerParser implements QuellParser<ReturnType<typeof parseStandText> & {extrakt: ScreenshotExtrakt}> {
  art = 'player';
  auswerten(texte: string[]) {
    const text = '\n' + texte.join('\n'),
      d = parseStandText(text, ocrPlan(true));
    return {...d, extrakt: extrakt(text, d.remainingMin)};
  }
}
/** Sammelband: Einzelbücher mit Längen aus dem Inhaltsverzeichnis */
export class SammelbandParser implements QuellParser<ReturnType<typeof parseColText>> {
  art = 'sammelband';
  auswerten(texte: string[]) {
    return parseColText(texte.map(x => '\n' + x).join(''));
  }
}
/** Buchseite für ein Zitat: der rohe Text (Aufbereitung macht das Zitat-Fenster) */
export class BuchseiteParser implements QuellParser<string> {
  art = 'buchseite';
  auswerten(texte: string[]) {
    return texte.join('\n');
  }
}

/** die Bildvorbereitung aller Pipelines */
export const VORBEREITUNG = new KontrastVorverarbeitung();
/** Fehler „abgebrochen“ (wie bisher: {code: 'cancelled'}) */
const ABGEBROCHEN = {code: 'cancelled'};

export class ErkennungsPipeline<R> {
  constructor(
    readonly parser: QuellParser<R>,
    readonly texterkennung: TexterkennungAdapter = new TesseractAdapter(),
    readonly vorverarbeitung: BildVorverarbeitung = VORBEREITUNG
  ) {}
  /** Bilder nacheinander erkennen und auswerten; mit signal abbrechbar. Der ganze Text liegt danach in
   * window.lastOcrText (Anzeige „erkannter Text“, Fehlersuche). @param bilder @param signal */
  async lauf(bilder: File[], signal?: AbortSignal): Promise<R> {
    const texte: string[] = [];
    for (const f of bilder) {
      if (signal && signal.aborted) throw ABGEBROCHEN;
      texte.push(await this.texterkennung.erkennen(await this.vorverarbeitung.vorbereiten(f)));
    }
    if (signal && signal.aborted) throw ABGEBROCHEN;
    if (typeof window !== 'undefined') window.lastOcrText = texte.map(x => '\n' + x).join('');
    return this.parser.auswerten(texte, bilder);
  }
}
/* die Pipelines der App */
export const ERKENNUNG = {
  buecher: new ErkennungsPipeline(new AudibleListenParser()),
  stand: new ErkennungsPipeline(new PlayerParser()),
  sammelband: new ErkennungsPipeline(new SammelbandParser()),
  buchseite: new ErkennungsPipeline(new BuchseiteParser())
};
