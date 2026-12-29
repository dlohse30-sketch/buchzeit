/* BuchZeit – vorschau (OOP-Etappe 4): einheitliche Import-Vorschau „schon da · neu · geändert“ für alle Wege
   hinein (Screenshot, eigene Tabelle, Goodreads/StoryGraph/ComicGeeks). Unveränderlich, ohne Bildschirmtext. */

/** Art einer Vorschau-Zeile (Screenshot-Import): new = neu, upd/col = ändert etwas, same = schon da,
 * cred/pr = Guthaben bzw. Player-Stand (zählen nicht als Buch) */
export type ZeilenArt = 'new' | 'upd' | 'col' | 'same' | 'cred' | 'pr';

export class ImportVorschau {
  readonly schonDa: number;
  readonly neu: number;
  readonly geaendert: number;
  constructor(schonDa: number, neu: number, geaendert: number) {
    this.schonDa = schonDa;
    this.neu = neu;
    this.geaendert = geaendert;
    Object.freeze(this);
  }
  /** aus einem Import-Plan (Tabellen) @param p */
  static ausPlan(p: {gleich: readonly unknown[]; neu: readonly unknown[]; geaendert: readonly unknown[]}) {
    return new ImportVorschau(p.gleich.length, p.neu.length, p.geaendert.length);
  }
  /** aus Vorschau-Zeilen (Screenshot) @param rows */
  static ausZeilen(rows: readonly {kind: string}[]) {
    const n = (...k: string[]) => rows.filter(r => k.includes(r.kind)).length;
    return new ImportVorschau(n('same'), n('new'), n('upd', 'col'));
  }
  /** gibt es etwas zu übernehmen? */
  get etwasNeu() {
    return this.neu + this.geaendert > 0;
  }
  get summe() {
    return this.schonDa + this.neu + this.geaendert;
  }
}
