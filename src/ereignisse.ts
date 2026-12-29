/* BuchZeit – ereignisse (.44, OOP-Etappe 3: typisierte Domänen-Events).
   Statt dass z. B. die Bücherliste nach dem Abhaken selbst die Tier-Listen aufruft, meldet sie ein
   BuchAbgehaktEvent; wer sich dafür interessiert, hört auf genau diese Klasse. Ereignisse tragen nur Daten
   (IDs, Tag, Medium) – keinen Bildschirmtext; Meldungen baut jeder Zuhörer selbst aus der Sprachdatei. */

/** Ein Buch wurde in der Liste abgehakt (nicht beim Wieder-Öffnen) */
export class BuchAbgehaktEvent {
  constructor(
    readonly bookId: string,
    /** Tag JJJJ-MM-TT */ readonly datum: string,
    readonly medium: 'hoer' | 'lese'
  ) {
    Object.freeze(this);
  }
}
/** Nach einer Änderung sind Bücher neu fertig (Abhaken, Stand, Import …) */
export class BuchFertigEvent {
  constructor(
    readonly ids: readonly string[],
    readonly datum: string
  ) {
    Object.freeze(this);
  }
}
/** Ein Reiter oder Unterpunkt wurde gezeichnet bzw. geöffnet */
export class AnsichtGezeigtEvent {
  constructor(
    readonly tab: string,
    /** Unterpunkt (Statistik), sonst '' */ readonly sub = ''
  ) {
    Object.freeze(this);
  }
}
/** Es sind neue Bereiche sichtbar (von Einfach umgestellt oder eine Gruppe eingeschaltet) */
export class ModusErweitertEvent {
  constructor(/** eingeschaltete Gruppe, '' = ganzer Modus */ readonly gruppe = '') {
    Object.freeze(this);
  }
}
/** Die Einrichtung ist abgeschlossen (ohne Drive-Anmeldung) */
export class EinrichtungFertigEvent {
  constructor() {
    Object.freeze(this);
  }
}
export type DomaenenEreignis =
  BuchAbgehaktEvent | BuchFertigEvent | AnsichtGezeigtEvent | ModusErweitertEvent | EinrichtungFertigEvent;
type Klasse<E> = new (...a: never[]) => E;

class Ereignisse {
  private z = new Map<Klasse<DomaenenEreignis>, ((e: DomaenenEreignis) => void)[]>();
  /** auf eine Ereignis-Klasse hören; gibt eine Funktion zum Abmelden zurück */
  an<E extends DomaenenEreignis>(k: Klasse<E>, f: (e: E) => void) {
    const l = this.z.get(k) || [];
    l.push(f as (e: DomaenenEreignis) => void);
    this.z.set(k, l);
    return () => this.aus(k, f);
  }
  aus<E extends DomaenenEreignis>(k: Klasse<E>, f: (e: E) => void) {
    this.z.set(
      k,
      (this.z.get(k) || []).filter(x => x !== f)
    );
  }
  /** melden: alle Zuhörer der Klasse der Reihe nach; ein Fehler bei einem hält die anderen nicht auf */
  melden(e: DomaenenEreignis) {
    const k = e.constructor as Klasse<DomaenenEreignis>;
    for (const f of [...(this.z.get(k) || [])])
      try {
        f(e);
      } catch (x) {
        console.error('Ereignis ' + k.name, x);
      }
  }
  /** wie viele hören zu (für Tests) */
  anzahl(k: Klasse<DomaenenEreignis>) {
    return (this.z.get(k) || []).length;
  }
}
/** Die eine Nachrichten-Zentrale der App */
export const EREIGNISSE = new Ereignisse();
