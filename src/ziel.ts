/* BuchZeit – ziel (Etappe 53): wohin ein neues Buch kommt – Monat (Jahr*12+Monat-1) oder Merkliste */
export type BuchZiel = number | 'merk';
/** einmaliger Merker für die Import-Vorschau: aus dem Fenster „Buch hinzufügen“ mit Ziel Merkliste gestartet */
export const IMPORT_ZIEL = {
  merk: false,
  /** lesen und zurücksetzen */
  nehmen() {
    const m = this.merk;
    this.merk = false;
    return m;
  }
};
