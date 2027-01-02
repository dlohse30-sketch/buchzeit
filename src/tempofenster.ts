/* BuchZeit – tempofenster (Etappe 61): Tempo der letzten 14 oder 30 Tage, unabhängig vom gewählten Jahr.
   Reine Rechnung über Tageswerte (Minuten oder Seiten) mit Datum – auch über den Jahreswechsel hinweg.
   Kaltstart-Schutz: Bei weniger als 7 Tagen oder zu kleiner Menge gibt es keinen Termin, nur „noch zu wenig Daten“. */
export const TEMPO_TAGE = [14, 30] as const;
/** kleinste Menge für eine Prognose: 2 Stunden bzw. 60 Seiten */
export const MIN_MENGE = {hoer: 120, lese: 60};
export interface TempoFenster {
  /** Menge pro Tag */ jeTag: number;
  /** Tage, durch die geteilt wurde (kürzer als das Fenster, wenn die Aufzeichnung jünger ist) */ tage: number;
  summe: number;
  /** genug für einen Termin */ genug: boolean;
}
/** @param logs Menge je Tag (Tagesnummer) @param heute Tagesnummer @param o Fenster, Mindesttage, Mindestmenge */
export function berechneTempo(
  logs: Readonly<Record<string, number>>,
  heute: number,
  o: {fensterTage: number; minTage?: number; minMenge?: number}
): TempoFenster {
  const von = heute - o.fensterTage + 1;
  let erster = Infinity,
    summe = 0;
  for (const k in logs) {
    const d = +k,
      v = +logs[k];
    if (!(v > 0) || !Number.isFinite(d) || d > heute) continue;
    if (d < erster) erster = d;
    if (d >= von) summe += v;
  }
  const tage = erster === Infinity ? 0 : Math.min(o.fensterTage, heute - erster + 1);
  return {
    jeTag: tage ? summe / tage : 0,
    tage,
    summe,
    genug: tage >= (o.minTage ?? 7) && summe >= (o.minMenge ?? MIN_MENGE.hoer)
  };
}
/** Termin, an dem der Rest bei diesem Tempo geschafft ist (Tagesnummer), null ohne genug Daten */
export const terminAus = (f: TempoFenster, rest: number, heute: number) =>
  f.genug && f.jeTag > 0 ? heute + Math.ceil(rest / f.jeTag) : null;
