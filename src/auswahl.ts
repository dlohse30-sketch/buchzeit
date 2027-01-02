/* BuchZeit – auswahl: Mehrfachauswahl von Büchern (Etappe 52). Ohne DOM und ohne Texte.
   Die Auswahl merkt sich Kennungen und bleibt beim Filtern erhalten: Ausgeblendetes verliert sein Häkchen nicht. */
export class Auswahl {
  private s: Set<string>;
  constructor(vor: Iterable<string> = []) {
    this.s = new Set(vor);
  }
  hat(id: string) {
    return this.s.has(id);
  }
  umschalten(id: string, an = !this.s.has(id)) {
    if (an) this.s.add(id);
    else this.s.delete(id);
    return an;
  }
  /** alle sichtbaren dazunehmen bzw. – wenn schon alle gewählt sind – herausnehmen */
  alle(sichtbar: readonly string[]) {
    const an = !this.alleGewaehlt(sichtbar);
    for (const id of sichtbar) this.umschalten(id, an);
    return an;
  }
  alleGewaehlt(sichtbar: readonly string[]) {
    return sichtbar.length > 0 && sichtbar.every(id => this.s.has(id));
  }
  get anzahl() {
    return this.s.size;
  }
  get ids() {
    return [...this.s];
  }
}
