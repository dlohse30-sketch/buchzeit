/* BuchZeit – erkennung (OOP-Etappe 4): Screenshot-Erkennung als Pipeline aus drei austauschbaren Teilen.
   BildVorverarbeitung (Bild vorbereiten) → TexterkennungAdapter (Bild → Text, auf dem Gerät) → QuellParser
   (Text → Bücher, Hörstand, Sammelband-Teile oder Zitat). So lässt sich z. B. der Parser für eine neue Quelle
   ergänzen oder die Texterkennung tauschen, ohne die anderen Teile anzufassen. Kein Bildschirmtext. */
import {ocrImage, ocrPlan} from './ocr.js';
import {parseBooksParts, parseBooksText, parseColText, parseCredits, parseStandText} from './text.js';
import {covFromFile} from './cover.js';

/** Stufe 1: Bild vorbereiten (heute unverändert durchreichen; Platz für Zuschneiden/Kontrast) */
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

/** unverändert durchreichen */
export class OhneVorverarbeitung implements BildVorverarbeitung {
  async vorbereiten(f: File) {
    return f;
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
export class PlayerParser implements QuellParser<ReturnType<typeof parseStandText>> {
  art = 'player';
  auswerten(texte: string[]) {
    return parseStandText('\n' + texte.join('\n'), ocrPlan(true));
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

/** Fehler „abgebrochen“ (wie bisher: {code: 'cancelled'}) */
const ABGEBROCHEN = {code: 'cancelled'};

export class ErkennungsPipeline<R> {
  constructor(
    readonly parser: QuellParser<R>,
    readonly texterkennung: TexterkennungAdapter = new TesseractAdapter(),
    readonly vorverarbeitung: BildVorverarbeitung = new OhneVorverarbeitung()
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
