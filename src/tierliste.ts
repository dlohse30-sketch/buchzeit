/* BuchZeit – tierliste (.41): Fachklasse für Tier-Listen. Rechnet nur – die Oberfläche (tiers.ts) zeichnet.
   Eine Liste = ein Kriterium (Gesamt, Spannung, Sprecher …) mit eigenen Reihen (Standard S–D, umbenennbar, 2–7)
   und eigenen Plätzen. Einträge sind fertige Bücher, Sprecher, Autoren oder Reihen. */
import {imZeitraum, zeitraumAus} from './tierzeitraum.js';
import type {TierZeitraum} from './tierzeitraum.js';

export type TierArt = 'buch' | 'sprecher' | 'autor' | 'reihe';
export const TIER_ARTEN: TierArt[] = ['buch', 'sprecher', 'autor', 'reihe'];
export const TIER_STANDARD = ['S', 'A', 'B', 'C', 'D'];
export const TIER_MIN = 2,
  TIER_MAX = 7;
/** Vorlagen: Kennung, Art, Start aus den Sternen */
export const TIER_VORLAGEN: {k: string; art: TierArt; sterne: boolean}[] = [
  {k: 'gesamt', art: 'buch', sterne: true},
  {k: 'spannung', art: 'buch', sterne: false},
  {k: 'ende', art: 'buch', sterne: false},
  {k: 'figuren', art: 'buch', sterne: false},
  {k: 'sprecher', art: 'sprecher', sterne: false},
  {k: 'cover', art: 'buch', sterne: false},
  {k: 'reihen', art: 'reihe', sterne: false},
  {k: 'frei', art: 'buch', sterne: false}
];
export type TierFilter = {
  jahr?: number;
  /** Etappe 64: erster und letzter Monat (JJJJ-MM), wenn es kein volles Jahr ist */ von?: string;
  bis?: string;
  medium?: 'hoer' | 'lese';
  reihe?: string;
  genre?: string;
  autor?: string;
  tag?: string;
};
/** was eine Tier-Liste von einem Buch braucht */
export type TierBuch = {
  id: string;
  title: string;
  author?: string;
  narrator?: string;
  series?: string;
  genre?: string;
  tags?: string[];
  medium?: string;
  status?: string;
  done?: string;
  rating?: number;
  reOf?: string;
};
/** gespeicherte Form (aus Speicher oder Drive, daher ungeprüft) */
type TierRoh = {
  id?: string;
  name?: unknown;
  vorlage?: string;
  art?: string;
  filter?: unknown;
  reihen?: unknown[];
  platz?: Record<string, unknown>;
  plus?: unknown;
  nur?: unknown;
  fw?: unknown;
  minus?: unknown;
  t?: unknown;
  weg?: unknown;
};
export type TierEintrag = {key: string; name: string; n: number; ids: string[]; sterne: number};

const txt = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const normal = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
const zufall = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export class TierListe {
  id: string;
  name: string;
  vorlage: string;
  art: TierArt;
  filter: TierFilter;
  reihen: string[];
  /** Schlüssel → Reihe (0 = oberste); fehlt = noch einordnen */
  platz: Record<string, number>;
  /** von Hand dazu / herausgenommen */
  plus: string[];
  minus: string[];
  /** Etappe 52: feste Auswahl – begrenzt nur „noch einordnen“; aus = beim Wählen bewusst weggelassene Bücher */
  nur?: {an: string[]; aus: string[]};
  /** Name einer gelöschten Liste, deren Filter entfallen ist (Hinweis) */
  fw?: string;
  /** Zeitpunkt der letzten Änderung (Drive: neuere Liste gewinnt); weg = gelöscht */
  t: number;
  weg?: boolean;
  /** Vergleichswert eines Genres; die Oberfläche setzt ihn sprachunabhängig (Etappe 64) */
  static genreWert: (g: string) => string = g => normal(g);
  constructor(roh: object = {}) {
    const o = roh as TierRoh;
    this.id = /^[a-z0-9]{4,30}$/.test(o.id || '') ? (o.id as string) : zufall();
    this.name = txt(o.name, 60) || 'Tier-Liste';
    this.vorlage = TIER_VORLAGEN.some(v => v.k === o.vorlage) ? (o.vorlage as string) : 'frei';
    this.art = TIER_ARTEN.includes(o.art as TierArt) ? (o.art as TierArt) : 'buch';
    const f = (o.filter && typeof o.filter === 'object' ? o.filter : {}) as Record<string, unknown>;
    this.filter = {...zeitraumAus(f)};
    if (f.medium === 'hoer' || f.medium === 'lese') this.filter.medium = f.medium;
    for (const k of ['reihe', 'genre', 'autor', 'tag'] as const) if (txt(f[k], 80)) this.filter[k] = txt(f[k], 80);
    const r = Array.isArray(o.reihen) ? o.reihen.map(x => txt(x, 24)).filter(Boolean) : [];
    this.reihen = r.length >= TIER_MIN ? r.slice(0, TIER_MAX) : [...TIER_STANDARD];
    this.platz = {};
    if (o.platz && typeof o.platz === 'object')
      for (const [k, v] of Object.entries(o.platz))
        if (
          typeof k === 'string' &&
          k.length <= 200 &&
          Number.isInteger(v) &&
          (v as number) >= 0 &&
          (v as number) < this.reihen.length
        )
          this.platz[k] = v as number;
    const L = (x: unknown) =>
      Array.isArray(x) ? x.filter((y): y is string => typeof y === 'string').slice(0, 2000) : [];
    this.plus = L(o.plus);
    this.minus = L(o.minus);
    const nur = o.nur as {an?: unknown; aus?: unknown} | undefined;
    if (this.art === 'buch' && nur && typeof nur === 'object' && Array.isArray(nur.an))
      this.nur = {an: L(nur.an), aus: L(nur.aus)};
    if (txt(o.fw, 30)) this.fw = txt(o.fw, 30);
    this.t = +(o.t || 0) || Date.now();
    if (o.weg) this.weg = true;
  }
  /** neue Liste aus einer Vorlage; Name kommt von der Oberfläche (übersetzt) */
  static ausVorlage(k: string, name: string, zeit: TierZeitraum = {}) {
    const v = TIER_VORLAGEN.find(x => x.k === k) || TIER_VORLAGEN[TIER_VORLAGEN.length - 1];
    return new TierListe({vorlage: v.k, art: v.art, name, filter: v.k === 'gesamt' ? zeit : {}});
  }
  /** Schlüssel eines Buchs je Art (Sprecher/Autoren: mehrere, durch Komma oder „&“ getrennt) */
  schluessel(b: TierBuch, reiheVon: (b: TierBuch) => string): {key: string; name: string}[] {
    const teile = (s = '') =>
      s
        .split(/\s*(?:,|;|&|\bund\b|\band\b|\bи\b)\s*/i)
        .map(x => x.trim())
        .filter(Boolean);
    if (this.art === 'buch') return [{key: b.reOf || b.id, name: b.title}];
    if (this.art === 'reihe') {
      const r = reiheVon(b);
      return r ? [{key: 'r:' + normal(r), name: r}] : [];
    }
    const L = teile(this.art === 'sprecher' ? b.narrator : b.author);
    return L.map(n => ({key: (this.art === 'sprecher' ? 's:' : 'a:') + normal(n), name: n}));
  }
  /** passt ein fertiges Buch zur Auswahl der Liste? */
  passt(b: TierBuch, reiheVon: (b: TierBuch) => string) {
    if (b.status !== 'done') return false;
    const f = this.filter;
    if (!imZeitraum(f, b.done)) return false;
    if (f.medium === 'lese' && b.medium !== 'lese') return false;
    if (f.medium === 'hoer' && b.medium === 'lese') return false;
    if (f.reihe && normal(reiheVon(b)) !== normal(f.reihe)) return false;
    if (f.genre && TierListe.genreWert(b.genre || '') !== TierListe.genreWert(f.genre)) return false;
    if (f.autor && !normal(b.author || '').includes(normal(f.autor))) return false;
    if (f.tag && !(b.tags || []).some(x => normal(x) === normal(f.tag as string))) return false;
    return true;
  }
  /** alle Einträge der Liste (ein Buch, mehrfach gelesen, zählt einmal) */
  eintraege(B: TierBuch[], reiheVon: (b: TierBuch) => string): TierEintrag[] {
    const M = new Map<string, TierEintrag & {s: number[]}>();
    const plus = new Set(this.plus),
      minus = new Set(this.minus);
    for (const b of B) {
      if (b.status !== 'done') continue;
      for (const {key, name} of this.schluessel(b, reiheVon)) {
        const drin = plus.has(key) || (this.passt(b, reiheVon) && !minus.has(key));
        if (!drin) continue;
        const e = M.get(key) || {key, name, n: 0, ids: [], sterne: 0, s: []};
        const root = b.reOf || b.id;
        if (!e.ids.includes(root)) {
          e.ids.push(root);
          e.n++;
        }
        if (b.rating) e.s.push(b.rating);
        if (this.art === 'buch' && !b.reOf) e.name = b.title;
        M.set(key, e);
      }
    }
    return [...M.values()]
      .map(({s, ...e}): TierEintrag => ({...e, sterne: s.length ? s.reduce((a, x) => a + x, 0) / s.length : 0}))
      .sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
  }
  /** Einträge je Reihe, dazu „noch einordnen“ */
  verteilt(E: TierEintrag[]) {
    const R: TierEintrag[][] = this.reihen.map((): TierEintrag[] => []),
      offen: TierEintrag[] = [];
    for (const e of E) {
      const p = this.platz[e.key];
      if (p !== undefined && p < R.length) R[p].push(e);
      else if (!this.nur || this.nur.an.includes(e.key)) offen.push(e);
    }
    return {R, offen};
  }
  /** feste Auswahl setzen; sind alle gewählt, gilt keine Begrenzung @param E alle Einträge @param ids gewählte */
  waehlen(E: TierEintrag[], ids: readonly string[]) {
    const s = new Set(ids),
      an = E.filter(e => s.has(e.key)).map(e => e.key),
      aus = E.filter(e => !s.has(e.key)).map(e => e.key);
    if (aus.length) this.nur = {an, aus};
    else delete this.nur;
    this.t = Date.now();
  }
  /** passende Bücher, die es beim Wählen noch nicht gab (nur Hinweis, sie kommen nicht von selbst dazu) */
  neue(E: TierEintrag[]) {
    const n = this.nur;
    return n ? E.filter(e => this.platz[e.key] === undefined && !n.an.includes(e.key) && !n.aus.includes(e.key)) : [];
  }
  /** Reihe für einen Sternwert (5 Reihen: 5 → S, 4,5 → A, 4 → B, 3–3,5 → C, darunter D; sonst anteilig) */
  reiheFuerSterne(s: number) {
    if (!s) return -1;
    const n = this.reihen.length,
      stufe = s >= 5 ? 0 : s >= 4.5 ? 1 : s >= 4 ? 2 : s >= 3 ? 3 : 4;
    return n === 5 ? stufe : Math.min(n - 1, Math.round((stufe / 4) * (n - 1)));
  }
  /** Vorschlag aus den Sternen: nur Einträge, die noch keinen Platz haben (alle = auch die eingeordneten) */
  ausSternen(E: TierEintrag[], alle = false) {
    let n = 0;
    for (const e of E) {
      if (!alle && (this.platz[e.key] !== undefined || (this.nur && !this.nur.an.includes(e.key)))) continue;
      const r = this.reiheFuerSterne(e.sterne);
      if (r < 0) continue;
      this.platz[e.key] = r;
      n++;
    }
    if (n) this.t = Date.now();
    return n;
  }
  /** Eintrag in eine Reihe setzen; -1 = zurück nach „noch einordnen“ */
  setzen(key: string, r: number) {
    if (r < 0) delete this.platz[key];
    else if (r < this.reihen.length) this.platz[key] = r;
    else return false;
    this.t = Date.now();
    return true;
  }
  /** Eintrag aus der Liste nehmen bzw. (wieder) dazunehmen */
  herausnehmen(key: string) {
    delete this.platz[key];
    this.plus = this.plus.filter(x => x !== key);
    if (!this.minus.includes(key)) this.minus.push(key);
    this.t = Date.now();
  }
  dazunehmen(key: string) {
    this.minus = this.minus.filter(x => x !== key);
    if (!this.plus.includes(key)) this.plus.push(key);
    this.t = Date.now();
  }
  umbenennen(i: number, name: string) {
    const n = txt(name, 24);
    if (!n || i < 0 || i >= this.reihen.length) return false;
    this.reihen[i] = n;
    this.t = Date.now();
    return true;
  }
  /** neue Reihe unten anhängen */
  reiheDazu(name: string) {
    if (this.reihen.length >= TIER_MAX) return false;
    this.reihen.push(txt(name, 24) || String.fromCharCode(65 + this.reihen.length));
    this.t = Date.now();
    return true;
  }
  /** Reihe entfernen: ihre Einträge kommen nach „noch einordnen“, die darunter rücken auf */
  reiheWeg(i: number) {
    if (this.reihen.length <= TIER_MIN || i < 0 || i >= this.reihen.length) return false;
    this.reihen.splice(i, 1);
    for (const [k, v] of Object.entries(this.platz)) {
      if (v === i) delete this.platz[k];
      else if (v > i) this.platz[k] = v - 1;
    }
    this.t = Date.now();
    return true;
  }
  /** für Speichern und Drive */
  json() {
    if (this.weg) return {id: this.id, weg: true, t: this.t};
    return {
      id: this.id,
      name: this.name,
      vorlage: this.vorlage,
      art: this.art,
      ...(Object.keys(this.filter).length ? {filter: this.filter} : {}),
      reihen: this.reihen,
      platz: this.platz,
      ...(this.plus.length ? {plus: this.plus} : {}),
      ...(this.minus.length ? {minus: this.minus} : {}),
      ...(this.nur ? {nur: this.nur} : {}),
      ...(this.fw ? {fw: this.fw} : {}),
      t: this.t
    };
  }
  /** zwei Stände zusammenführen (Gerät + Drive): je Liste gewinnt die neuere, Löschen inbegriffen */
  static zusammen(a: unknown, b: unknown): TierListe[] {
    const M = new Map<string, TierListe>();
    for (const L of [a, b])
      if (Array.isArray(L))
        for (const o of L.slice(0, 100)) {
          if (!o || typeof o !== 'object') continue;
          const x = new TierListe(o),
            alt = M.get(x.id);
          if (!alt || x.t > alt.t) M.set(x.id, x);
        }
    return [...M.values()];
  }
}
