/* BuchZeit – ereignisse (.44): kleine Nachrichten zwischen den Bereichen der App.
   Statt dass z. B. die Bücherliste nach dem Abhaken selbst die Tier-Listen und die Touren aufruft,
   meldet sie nur „Buch abgehakt“; wer sich dafür interessiert, hört zu. So kennen sich die Module
   nicht mehr gegenseitig, und neue Zuhörer lassen sich ergänzen, ohne die Auslöser zu ändern. */

/** Alle Ereignisse mit ihren Daten */
export interface EreignisDaten {
  /** Ein Buch wurde in der Liste abgehakt (nicht beim Wieder-Öffnen) */ 'buch:abgehakt': {id: string; meldung: string};
  /** Es sind neue Bereiche sichtbar (von Einfach umgestellt oder eine Gruppe eingeschaltet) */ 'modus:mehr': null;
  /** Ein Reiter oder Unterpunkt wurde gezeichnet bzw. geöffnet */ 'ansicht:gezeigt': null;
  /** Die Einrichtung ist abgeschlossen (ohne Drive-Anmeldung) */ 'einrichtung:fertig': null;
}
export type Ereignis = keyof EreignisDaten;
type Zuhoerer<E extends Ereignis> = (d: EreignisDaten[E]) => void;

class Ereignisse {
  private z = new Map<Ereignis, Zuhoerer<Ereignis>[]>();
  /** Zuhören; gibt eine Funktion zum Abmelden zurück */
  an<E extends Ereignis>(e: E, f: Zuhoerer<E>) {
    const l = this.z.get(e) || [];
    l.push(f as Zuhoerer<Ereignis>);
    this.z.set(e, l);
    return () => this.aus(e, f);
  }
  aus<E extends Ereignis>(e: E, f: Zuhoerer<E>) {
    this.z.set(
      e,
      (this.z.get(e) || []).filter(x => x !== f)
    );
  }
  /** Melden: alle Zuhörer der Reihe nach; ein Fehler bei einem hält die anderen nicht auf */
  melden<E extends Ereignis>(e: E, d: EreignisDaten[E]) {
    for (const f of [...(this.z.get(e) || [])])
      try {
        f(d);
      } catch (x) {
        console.error('Ereignis ' + e, x);
      }
  }
  /** Wie viele hören zu (für Tests) */
  anzahl(e: Ereignis) {
    return (this.z.get(e) || []).length;
  }
}
/** Die eine Nachrichten-Zentrale der App */
export const EREIGNISSE = new Ereignisse();
