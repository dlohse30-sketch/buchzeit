/* BuchZeit – ablage (.46): die reine Datenhaltung, ohne Geschäftslogik und ohne Bildschirm.
   GeraeteAblage = Text/JSON im Gerätespeicher (localStorage), BildAblage = Cover im Bildspeicher (IndexedDB),
   Verlauf = Schnappschüsse für „Rückgängig“ (↶), Abgleich = „noch nicht mit Drive abgeglichen“.
   Schlüssel und Formate sind dieselben wie vorher – alte Daten auf dem Gerät passen unverändert. */

/** Gerätespeicher: lesen/schreiben als JSON; voller Speicher wird gemeldet statt still verschluckt */
export class GeraeteAblage {
  /** JSON lesen (fehlend oder kaputt: null) @param key */
  lesen<T = unknown>(key: string): T | null {
    try {
      const s = localStorage.getItem(key);
      return s == null ? null : (JSON.parse(s) as T);
    } catch (e) {
      return null;
    }
  }
  /** Text lesen @param key */
  text(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch (e) {
      return null;
    }
  }
  /** JSON schreiben; false, wenn der Speicher voll ist (QuotaExceededError) oder fehlt @param key @param wert */
  schreiben(key: string, wert: unknown): boolean {
    try {
      localStorage.setItem(key, JSON.stringify(wert));
      return true;
    } catch (e) {
      return false;
    }
  }
  /** wie schreiben, aber Fehler weiterreichen (für Aufrufer, die selbst warnen) @param key @param wert */
  schreibenOderFehler(key: string, wert: unknown) {
    localStorage.setItem(key, JSON.stringify(wert));
  }
  /** Text schreiben (null: entfernen); false bei vollem Speicher @param key @param v */
  textSetzen(key: string, v: string | null): boolean {
    try {
      if (v == null) localStorage.removeItem(key);
      else localStorage.setItem(key, v);
      return true;
    } catch (e) {
      return false;
    }
  }
  entfernen(key: string) {
    try {
      localStorage.removeItem(key);
    } catch (e) {}
  }
}

/** der eine Gerätespeicher der App */
export const GERAET = new GeraeteAblage();

/** Bildspeicher (IndexedDB) mit einem Bereich „c“: Schlüssel = Buch-ID, Wert = {d: Daten-URL, t: Zeit} */
export class BildAblage {
  name: string;
  /** alter Name, der nach dem Öffnen gelöscht wird (Umbenennung Hörplan → BuchZeit) */ alt: string;
  private db: Promise<IDBDatabase> | null = null;
  constructor(name: string, alt = '') {
    this.name = name;
    this.alt = alt;
  }
  oeffnen() {
    if (!this.db)
      this.db = new Promise<IDBDatabase>((ok, no) => {
        try {
          const r = indexedDB.open(this.name, 1);
          r.onupgradeneeded = () => r.result.createObjectStore('c');
          r.onsuccess = () => {
            if (this.alt)
              try {
                indexedDB.deleteDatabase(this.alt);
              } catch (e) {}
            ok(r.result);
          };
          r.onerror = () => no(r.error);
        } catch (e) {
          no(e);
        }
      }).catch(e => {
        this.db = null;
        throw e;
      });
    return this.db;
  }
  /** alle Einträge lesen @param je für jeden Eintrag */
  async alle(je: (key: string, wert: unknown) => void) {
    const db = await this.oeffnen();
    await new Promise<void>((ok, no) => {
      const rq = db.transaction('c', 'readonly').objectStore('c').openCursor();
      rq.onsuccess = () => {
        const c = rq.result;
        if (!c) return ok();
        je(String(c.key), c.value);
        c.continue();
      };
      rq.onerror = () => no(rq.error);
    });
  }
  /** einen Eintrag schreiben @param key @param wert */
  async setzen(key: string, wert: unknown) {
    const db = await this.oeffnen();
    await new Promise<void>((ok, no) => {
      const tx = db.transaction('c', 'readwrite');
      tx.objectStore('c').put(wert, key);
      tx.oncomplete = () => ok();
      tx.onerror = () => no(tx.error);
    });
  }
}

/** Schnappschüsse für „Rückgängig“ (↶): höchstens max, der älteste fällt heraus */
export class Verlauf {
  private L: string[] = [];
  max: number;
  constructor(max = 40) {
    this.max = max;
  }
  /** Stand merken @param stand (wird als JSON abgelegt, damit spätere Änderungen ihn nicht verändern) */
  merken(stand: unknown) {
    this.L.push(JSON.stringify(stand));
    if (this.L.length > this.max) this.L.shift();
  }
  /** letzten Stand holen (und entfernen); null, wenn keiner da ist */
  zurueck<T = unknown>(): T | null {
    const s = this.L.pop();
    return s ? (JSON.parse(s) as T) : null;
  }
  get anzahl() {
    return this.L.length;
  }
  leeren() {
    this.L.length = 0;
  }
}

/** der Verlauf für ↶ */
export const VERLAUF = new Verlauf(40);

/** „Noch nicht mit Drive abgeglichen“ (Einstellungen, Protokolle …) – früher V.setDirty */
export const ABGLEICH = {offen: false};
