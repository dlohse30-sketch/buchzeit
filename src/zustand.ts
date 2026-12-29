/* BuchZeit – zustand: Werte, die mehrere Teile der App gemeinsam lesen und ändern
   (aktueller Tab, Filter, offene Zusatzfenster, ungespeicherte Einstellungen …) */
/** .45: Zustand des Plans (Filter, Suche …) – gehört der PlanAnsicht */
export interface PlanZustand {
  /** Filter-Chip: all, open, run, done, aud, spo, ku, tag:… */ filter: string;
  /** Alle / Hören / Lesen */ medF: string;
  query: string;
  /** vergangene Monate zeigen */ showPast: boolean;
  /** Filterleiste aufgeklappt */ filterOffen: boolean;
}
/** Zeitraum der Statistik */
export interface Zeitraum {
  mode: string;
  k: number;
  from: number | null;
  to: number | null;
  cmp?: boolean;
}
/** .45: Zustand der Statistik – gehört der StatistikAnsicht */
export interface StatistikZustand {
  /** Unterpunkt: ov, ver, vt, hl, tier … */ sub: string;
  /** gewähltes Medium (hoer/lese/beide), '' = gespeicherte Wahl */ medium: string;
  /** im Einfach-Modus alle Unterpunkte zeigen */ alle: boolean;
  zeitraum: Zeitraum;
  /** ausgewählte Säule im Diagramm „geplant / gehört“ */ spalte: number | null;
}
export const PLAN_Z: PlanZustand = {filter: 'all', medF: 'all', query: '', showPast: false, filterOffen: false};
export const STAT_Z: StatistikZustand = {
  sub: 'ov',
  medium: '',
  alle: false,
  zeitraum: {mode: 'year', k: 0, from: null, to: null},
  spalte: null
};
/** Gemeinsamer Zustand: aktueller Reiter und (bis .46) die offenen Fenster, Zeitgeber und Zwischenstände */
export interface GemeinsamerZustand extends Record<string, any> {
  tab: string;
}
export const V: GemeinsamerZustand = {
  /** Einstellungen geändert, noch nicht mit Drive abgeglichen (zieht mit .46 in den Speicher) */
  setDirty: false,
  rpD: null,
  rp0: '',
  pdCache: null,
  tab: 'plan',
  ftimer: 0,
  tt: 0,
  rp: false,
  imp: null,
  again: null,
  calOpen: false,
  card: null as any /* Fenster mit Monats- oder Jahresbild */,
  ob: null,
  stand: null,
  colQueue: [],
  full: false,
  wplan: null,
  rpX: null,
  gsh: null as any /* Fenster „Wunschliste teilen“ */,
  gid: null,
  wmode: 'list',
  gotY: 0,
  fcov: null,
  fcovD: null,
  glEdit: null,
  nolog: null,
  dayFix: null
};
