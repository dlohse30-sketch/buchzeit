/* BuchZeit – bildoption (Etappe 63): ein Häkchen für Teilen-Bilder („QR-Code“, „Titel und Autor“), gemerkt auf dem Gerät.
   Ein TeilenFenster bekommt seine Optionen als Liste, zeichnet die Häkchen und danach das Bild neu. */
import {GERAET} from './ablage.js';
import {t} from './sprache.js';
import type {Schluessel} from './lang/de.js';

export class BildOption {
  /** @param id Kennung des Häkchens @param speicher Schlüssel im Gerätespeicher @param text Beschriftung
   * @param standard Wert, solange nichts gewählt ist */
  constructor(
    readonly id: string,
    private speicher: string,
    private text: Schluessel,
    private standard = false
  ) {}
  get an() {
    const w = GERAET.text(this.speicher);
    return w === null ? this.standard : w === '1';
  }
  set an(x: boolean) {
    GERAET.textSetzen(this.speicher, x ? '1' : '0');
  }
  feld() {
    return `<label class="chk"><input type="checkbox" id="${this.id}" data-bildoption${this.an ? ' checked' : ''}> ${t(this.text)}</label>`;
  }
}
/** QR-Code zur App, gilt für alle Teilen-Bilder gemeinsam */
export const QR_OPTION = new BildOption('exqr', 'buchzeit.qr', 'ex.qr');
/** Titel und Autor unter den Covern der Monats-Collage */
export const TITEL_OPTION = new BildOption('cltitel', 'buchzeit.collage', 'cl.mitTitel', true);
