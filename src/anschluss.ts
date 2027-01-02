/* BuchZeit – anschluss (Etappe 54): Aufrufe „nach oben“, ohne das andere Modul zu importieren.
   Zeichnen, Speichern, Abgleich und Buch-Fenster werden fast überall gebraucht; früher hielten diese Aufrufe über die
   Hälfte aller Module in einem einzigen Import-Kreis. Das zuständige Modul schließt seine Funktion beim Laden hier an
   (anschliessen), alle anderen rufen sie über dieses Modul auf. Dieses Modul importiert nichts von der App. */
export interface Anschluesse {
  /** sichtbare Ansicht und Kopf neu zeichnen (ansichten) */ render: () => void;
  /** nur den Kopf (ansichten) */ renderHero: () => void;
  /** nur die Liste im Plan (planansicht) */ renderList: () => void;
  /** auf dem Gerät speichern (speichern) */ saveLocal: () => void;
  /** Drive-Abgleich vormerken (speichern) */ schedule: () => void;
  /** Monatsaufgaben zusammenführen (aufgaben) */ qMerge: (o: Record<string, unknown>) => void;
  /** Google Drive eingeschaltet? (drive) */ driveAn: () => boolean;
  /** der eigene Stand hat sich geändert (drive) */ driveGeaendert: () => void;
  /** jetzt abgleichen (drive) */ driveAbgleich: (mitAnmeldung: boolean) => void;
  /** Sicherungsdatei speichern (sicherung) */ bkDownload: () => void;
  /** Erfolge nach dem Abhaken (erfolge, spiel, aufgaben) */ afterDone: typeof import('./erfolge.js').afterDone;
  achEvents: typeof import('./spiel.js').achEvents;
  drawSheet: typeof import('./aufgaben.js').drawSheet;
  /** Spielregeln als HTML (anleitung) */ rulesBody: () => string;
  /** Fenster „Stand aktualisieren“ für ein Hörbuch (hoerstand) */ openStand: (id?: string) => void;
  /** Fenster „Buch“ öffnen: id oder null für ein neues Buch mit Vorgaben (buchfenster) */
  openSheet: (id: string | null, vorgabe?: object) => void;
}
const A: Partial<Anschluesse> = {};
export function anschliessen(x: Partial<Anschluesse>) {
  Object.assign(A, x);
}
export const render = () => A.render?.();
export const renderHero = () => A.renderHero?.();
export const renderList = () => A.renderList?.();
export const saveLocal = () => A.saveLocal?.();
export const schedule = () => A.schedule?.();
export const qMerge = (o: Record<string, unknown>) => A.qMerge?.(o);
export const driveAn = () => !!A.driveAn?.();
export const driveGeaendert = () => A.driveGeaendert?.();
export const driveAbgleich = (mitAnmeldung: boolean) => A.driveAbgleich?.(mitAnmeldung);
export const bkDownload = () => A.bkDownload?.();
export const openSheet = (id: string | null, vorgabe?: object) => A.openSheet?.(id, vorgabe);
export const afterDone: Anschluesse['afterDone'] = (...a) => A.afterDone!(...a);
export const achEvents: Anschluesse['achEvents'] = () => A.achEvents!();
export const drawSheet: Anschluesse['drawSheet'] = k => A.drawSheet?.(k);
export const rulesBody = () => A.rulesBody?.() ?? '';
export const openStand = (id?: string) => A.openStand?.(id);
