/* BuchZeit – tempostrategie (OOP-Etappe 4): wie das Tagestempo fürs Umplanen bestimmt wird.
   Gemessenes Tempo (mit Korrektur), fester Wert oder Zieldatum – je eine Strategie mit unveränderlichem
   Ergebnis. Kein Bildschirmtext: die Beschriftung („gemessen über 4 Wochen …“) baut die Oberfläche. */

/** Ergebnis einer Strategie (eingefroren) */
export interface TempoErgebnis {
  readonly art: 'meas' | 'own' | 'goal';
  /** Minuten pro Tag (bei Hörgeschwindigkeit > 1 schon umgerechnet) */ readonly d: number;
  /** gemessenes Tempo mit genug Daten (nur meas) */ readonly measured?: boolean;
  /** Zielmonat (nur goal) */ readonly goal?: number;
  /** Ziel nicht erreichbar – es gilt das gemessene Tempo (nur goal) */ readonly fail?: boolean;
}
/** was eine Strategie braucht */
export interface TempoKontext {
  /** gemessenes Tempo und ob genug gemessen ist */ gemessen: {d: number; measured: boolean};
  /** Korrektur in Prozent */ corr: number;
  /** eigener Wert (Minuten am Tag, ohne Geschwindigkeit) */ perDay: number;
  /** Hörgeschwindigkeit */ speed: number;
  /** Zielmonat (−1: Planende) */ goal: number;
  /** neues Planende, wenn mit Tempo d umgeplant wird */ planEnde: (d: number) => number;
  /** bisheriges Planende (ohne Umplanen), Ziel bei „kein Monat gewählt“ */ planEndeAlt: (d: number) => number;
}
export interface TempoStrategie {
  art: TempoErgebnis['art'];
  tempo(k: TempoKontext): TempoErgebnis;
}
export class GemessenesTempo implements TempoStrategie {
  art = 'meas' as const;
  tempo(k: TempoKontext): TempoErgebnis {
    return Object.freeze({art: this.art, d: k.gemessen.d * (1 + k.corr / 100), measured: k.gemessen.measured});
  }
}
export class FesterWert implements TempoStrategie {
  art = 'own' as const;
  tempo(k: TempoKontext): TempoErgebnis {
    return Object.freeze({art: this.art, d: k.perDay * k.speed});
  }
}
export class Zieldatum implements TempoStrategie {
  art = 'goal' as const;
  /** kleinstes Tempo (Minuten/Tag, bis 1440), mit dem das Planende spätestens im Monat G liegt; null: unmöglich
   * @param G @param planEnde */
  static noetig(G: number, planEnde: (d: number) => number) {
    if (planEnde(1440) > G) return null;
    let lo = 1,
      hi = 1440;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (planEnde(mid) <= G) hi = mid;
      else lo = mid;
    }
    return hi;
  }
  tempo(k: TempoKontext): TempoErgebnis {
    const G = k.goal >= 0 ? k.goal : k.planEndeAlt(k.gemessen.d),
      r = Zieldatum.noetig(G, k.planEnde);
    return Object.freeze(r ? {art: this.art, d: r, goal: G} : {art: this.art, d: k.gemessen.d, goal: G, fail: true});
  }
}
export const TEMPO_STRATEGIEN: Record<TempoErgebnis['art'], TempoStrategie> = {
  meas: new GemessenesTempo(),
  own: new FesterWert(),
  goal: new Zieldatum()
};
