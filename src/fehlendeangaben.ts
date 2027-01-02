/* BuchZeit – fehlendeangaben: welche Angaben fehlen einem Buch? (Etappe 52) Ohne DOM und ohne Texte.
   Regeln: Dauer bei Hörbüchern; Seitenzahl bei gedruckten Büchern und E-Books, außer der Stand wird in Prozent geführt;
   Genre und Cover bei allen; Bewertung nur bei beendeten (abgebrochene brauchen keine). Ein Platzhalter zählt weiter als
   fehlendes Cover. Andere leere Felder sind freiwillig und zählen nie. */
export type FehlArt = 'dauer' | 'seiten' | 'genre' | 'cover' | 'bewertung';
export const FEHL_ARTEN: readonly FehlArt[] = ['dauer', 'seiten', 'genre', 'cover', 'bewertung'];
export type CoverStand = 'echt' | 'platzhalter' | '';
export interface FehlBuch {
  id: string;
  medium?: string;
  umfang?: number;
  pct?: boolean;
  genre?: string;
  status?: string;
  rating?: number;
}
export class FehlendeAngaben {
  /** @param cover Cover-Stand eines Buchs */
  constructor(private cover: (id: string) => CoverStand) {}
  fuer(b: FehlBuch): FehlArt[] {
    const o: FehlArt[] = [];
    if (b.medium === 'lese') {
      if (!b.umfang && !b.pct) o.push('seiten');
    } else if (!b.umfang) o.push('dauer');
    if (!(b.genre || '').trim()) o.push('genre');
    if (this.cover(b.id) !== 'echt') o.push('cover');
    if (b.status === 'done' && !b.rating) o.push('bewertung');
    return o;
  }
  platzhalter(b: {id: string}) {
    return this.cover(b.id) === 'platzhalter';
  }
  /** Anzahl je Art und Bücher mit mindestens einer Lücke */
  zaehlen(B: readonly FehlBuch[]) {
    const je = Object.fromEntries(FEHL_ARTEN.map(k => [k, 0])) as Record<FehlArt, number>;
    let buecher = 0;
    for (const b of B) {
      const F = this.fuer(b);
      if (F.length) buecher++;
      for (const k of F) je[k]++;
    }
    return {je, buecher};
  }
}
