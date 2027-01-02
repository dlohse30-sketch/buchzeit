/* BuchZeit – buchentwurf: das Fenster „Buch“: der Entwurf, der gerade bearbeitet wird (Etappe 54, vorher in bearbeiten.ts) */
import {S, mk, view} from './grundlagen.js';
import {Book} from './modell.js';
import {V} from './zustand.js';
/** .46: das Fenster „Buch“ (Anlegen/Bearbeiten) – der Entwurf und wohin ein neues Buch kommt.
 * Liegt im großen Fenster (#ov), nicht im Zusatzfenster; Schließen verwirft den Entwurf. */
export class BuchFenster {
  /** Kopie der Felder des Buchs, die bearbeitet wird (null = zu); Methoden hat nur ein neues Buch */
  entwurf: Book | null = null;
  /** neues Buch neben einem anderen einfügen */ einfuegen: {ref: string; after: boolean} | null = null;
  get offen() {
    return !!this.entwurf;
  }
  /** Entwurf anlegen @param b vorhandenes Buch oder null @param preset Vorgaben für ein neues Buch */
  beginnen(b: Book | null, preset?: any) {
    V.fcov = null;
    V.fcovD = null;
    this.entwurf = b ? ({...b} as Book) : mk({year: view.y, month: view.m, src: S.defSrc, ...(preset || {})});
    this.einfuegen = preset && preset.ref ? {ref: preset.ref, after: preset.after} : null;
  }
  verwerfen() {
    this.entwurf = null;
    this.einfuegen = null;
  }
}
export const BUCH = new BuchFenster();
