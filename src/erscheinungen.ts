/* BuchZeit – erscheinungen: Fachlogik des Erscheinungskalenders (hardcover-ideen, Teil 3).
   Bündelt kommende Erscheinungstermine aus Plan, Merkliste und gefolgten Reihen nach Monaten. Rein lesend:
   keine Änderung an Büchern, keine Rechenlogik des Plans – die Einordnung „im Plan: Monat“ ist nur Anzeige.
   Keine Abhängigkeit von DOM oder Texten (testbar in Node); die Darstellung steckt in erscheinungsfenster.ts. */

/** was der Kalender von einem Buch braucht */
export interface KalenderBuch {
  id: string;
  title: string;
  status: string;
  rel?: string;
  year?: number;
  month?: number;
  series?: string;
  reOf?: string;
  isWish?: () => boolean;
}
/** ein Eintrag: Buch, Termin und Einordnung in den Plan */
export interface KalenderEintrag<B extends KalenderBuch = KalenderBuch> {
  buch: B;
  /** Erscheinungstag (YYYY-MM-DD) oder '' (ohne Termin) */ termin: string;
  /** eingeplanter Monat oder null (Merkliste / nicht eingeplant) */ plan: {y: number; m: number} | null;
  /** eingeplant für einen Monat vor dem Erscheinen */ zuFrueh: boolean;
}
export interface KalenderMonat<B extends KalenderBuch = KalenderBuch> {
  /** YYYY-MM */ monat: string;
  eintraege: KalenderEintrag<B>[];
}

const TAG = /^\d{4}-\d\d-\d\d$/;

export class Erscheinungskalender<B extends KalenderBuch = KalenderBuch> {
  /**
   * @param buecher alle Bücher
   * @param gefolgt true, wenn das Buch zu einer gefolgten Reihe gehört (für Einträge ohne Termin)
   */
  constructor(
    private buecher: B[],
    private gefolgt: (b: B) => boolean = () => false
  ) {}
  /** noch offen: nicht fertig/abgebrochen, keine Wiederholung */
  static offen(b: KalenderBuch) {
    return !b.reOf && b.status !== 'done' && b.status !== 'dnf';
  }
  static merkliste(b: KalenderBuch) {
    return typeof b.isWish === 'function' ? !!b.isWish() : !b.year;
  }
  private eintrag(b: B, termin: string): KalenderEintrag<B> {
    const plan = !Erscheinungskalender.merkliste(b) && b.year && b.month ? {y: b.year, m: b.month} : null;
    const zuFrueh = !!(plan && termin && plan.y * 12 + plan.m < +termin.slice(0, 4) * 12 + +termin.slice(5, 7));
    return {buch: b, termin, plan, zuFrueh};
  }
  /** Termine ab heute, nach Monat gruppiert; je Monat nach Tag, dann Titel @param heute YYYY-MM-DD */
  monate(heute: string): KalenderMonat<B>[] {
    const L = this.buecher
      .filter(b => Erscheinungskalender.offen(b) && TAG.test(b.rel || '') && (b.rel as string) >= heute)
      .sort((a, b) => (a.rel as string).localeCompare(b.rel as string) || a.title.localeCompare(b.title, 'de'));
    const out: KalenderMonat<B>[] = [];
    for (const b of L) {
      const k = (b.rel as string).slice(0, 7);
      let m = out[out.length - 1];
      if (!m || m.monat !== k) out.push((m = {monat: k, eintraege: []}));
      m.eintraege.push(this.eintrag(b, b.rel as string));
    }
    return out;
  }
  /** ohne Termin: wartende Bände gefolgter Reihen auf der Merkliste (am Ende gebündelt), nach Titel */
  ohneTermin(): KalenderEintrag<B>[] {
    return this.buecher
      .filter(
        b =>
          Erscheinungskalender.offen(b) &&
          !TAG.test(b.rel || '') &&
          Erscheinungskalender.merkliste(b) &&
          !!b.series &&
          this.gefolgt(b)
      )
      .sort((a, b) => a.title.localeCompare(b.title, 'de'))
      .map(b => this.eintrag(b, ''));
  }
  /** Anzahl aller Einträge (mit und ohne Termin) @param heute */
  anzahl(heute: string) {
    return this.monate(heute).reduce((s, m) => s + m.eintraege.length, 0) + this.ohneTermin().length;
  }
}
