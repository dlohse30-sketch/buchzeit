/* BuchZeit – buchfilter: die eine Filter-Logik für „Alle Bücher“, Merkliste, Tier-Auswahl und „Meine Listen“ (Etappe 52).
   Ohne DOM und ohne Texte. Je Ansicht bzw. Dialog gibt es genau einen BuchFilter; die FilterLeiste ändert ihn,
   Listen und Auswahl lesen ihn. Der frühere EindruckFilter (Eindruck, Format, Länge) ist darin aufgegangen.
   Wiederholungen zählt der Filter nicht selbst: jedes Buch-Objekt wird einzeln geprüft. */
import type {FehlArt} from './fehlendeangaben.js';

/** was der Filter von einem Buch braucht */
export interface FilterBuch {
  id: string;
  title: string;
  author?: string;
  narrator?: string;
  series?: string;
  genre?: string;
  tags?: string[];
  eindr?: string[];
  medium?: string;
  fmt?: string;
  umfang?: number;
  status?: string;
  done?: string;
  year?: number;
  month?: number;
  src?: string;
  owned?: boolean;
  giftFrom?: string;
  giftAt?: string;
  thankAt?: string;
  toldAt?: string;
}
export type BuchStatus = 'gelesen' | 'offen' | 'merkliste' | 'abgebrochen';
export const BUCH_STATUS: readonly BuchStatus[] = ['gelesen', 'offen', 'merkliste', 'abgebrochen'];
/** einwertige Felder; '' bzw. fehlend = egal */
export const FILTER_FELDER = [
  'jahr',
  'format',
  'laenge',
  'genre',
  'liste',
  'reihe',
  'autor',
  'ei',
  'fehlt',
  /* Etappe 62: Plan und Geschenke */ 'stand',
  'quelle',
  'nur',
  'wl',
  'von',
  'gjahr',
  'geschenk'
] as const;
export type FilterFeld = (typeof FILTER_FELDER)[number];
export type FilterAuswahl = Partial<Record<FilterFeld, string>> & {q?: string; status?: BuchStatus[]};

/** was bei einem Geschenk noch offen ist: bedanken, Rückmeldung (erst nach dem Hören/Lesen) oder nichts */
export const GESCHENK_STAND = ['danke', 'rueck', 'fertig'] as const;
export function geschenkOffen(b: FilterBuch) {
  const von = !!(b.giftFrom || '').trim();
  return {danke: von && !b.thankAt, rueck: von && b.status === 'done' && !b.toldAt};
}
/** Grenze „kurz“: Hörbuch unter 6 Std., Buch unter 250 Seiten */
export const KURZ_MIN = 360,
  KURZ_SEITEN = 250;
const norm = (s: unknown) =>
  String(s || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');

/** Regeln, die der Filter von außen bekommt (Merkliste-Platzhalterjahr, Reihe, Suche, fehlende Angaben) */
export interface FilterRegeln<B extends FilterBuch = FilterBuch> {
  /** Vergleichswert eines Genres, in jeder Sprache gleich */ genre?(g: string): string;
  merkliste(b: B): boolean;
  reihe?(b: B): string;
  suche?(b: B, q: string): boolean;
  fehlt?(b: B): FehlArt[];
  /** Hinweis „prüfen“ (Plan) */ pruefen?(b: B): boolean;
  /** Namen der Wunschlisten, auf denen das Buch steht */ wunschlisten?(b: B): string[];
}

export class BuchFilter<B extends FilterBuch = FilterBuch> {
  constructor(
    private regeln: FilterRegeln<B>,
    public auswahl: FilterAuswahl = {}
  ) {}
  status(b: B): BuchStatus {
    if (b.status === 'done') return 'gelesen';
    if (b.status === 'dnf') return 'abgebrochen';
    return this.regeln.merkliste(b) ? 'merkliste' : 'offen';
  }
  /** Fertig-Datum bei beendeten, sonst Planjahr; Merkliste ohne Jahr ('') */
  jahr(b: B): string {
    const s = this.status(b);
    if ((s === 'gelesen' || s === 'abgebrochen') && /^\d{4}/.test(b.done || '')) return (b.done as string).slice(0, 4);
    return this.regeln.merkliste(b) ? '' : String(b.year || '');
  }
  static kurz(b: FilterBuch) {
    const u = +(b.umfang || 0);
    return u > 0 && u < (b.medium === 'lese' ? KURZ_SEITEN : KURZ_MIN);
  }
  /** derselbe Wert? Genres gelten in jeder Sprache als gleich (Etappe 64) */
  gleich(feld: FilterFeld, a: string, b: string) {
    const v = (x: string) => (feld === 'genre' && this.regeln.genre ? this.regeln.genre(x) : norm(x));
    return v(a) === v(b);
  }
  reihe(b: B) {
    return this.regeln.reihe ? this.regeln.reihe(b) : b.series || '';
  }
  passt(b: B): boolean {
    const a = this.auswahl;
    if (a.status && a.status.length && !a.status.includes(this.status(b))) return false;
    if (a.jahr && this.jahr(b) !== a.jahr) return false;
    if (a.format === 'hoer' && b.medium === 'lese') return false;
    if (a.format === 'lese' && b.medium !== 'lese') return false;
    if (a.format === 'ebook' && !(b.medium === 'lese' && b.fmt === 'ebook')) return false;
    if (a.laenge === 'kurz' && !BuchFilter.kurz(b)) return false;
    if (a.laenge === 'lang' && (BuchFilter.kurz(b) || !(b.umfang || 0))) return false;
    if (a.genre && !this.gleich('genre', b.genre || '', a.genre)) return false;
    if (a.liste && !(b.tags || []).some(x => norm(x) === norm(a.liste))) return false;
    if (a.reihe && norm(this.reihe(b)) !== norm(a.reihe)) return false;
    if (a.autor && norm(b.author) !== norm(a.autor)) return false;
    if (a.ei && !(b.eindr || []).some(x => norm(x) === norm(a.ei))) return false;
    if (a.fehlt) {
      const F = this.regeln.fehlt ? this.regeln.fehlt(b) : [];
      if (a.fehlt === 'alle' ? !F.length : !F.includes(a.fehlt as FehlArt)) return false;
    }
    if (a.stand && b.status !== a.stand) return false;
    if (a.quelle && b.src !== a.quelle) return false;
    if (a.nur === 'owned' && !b.owned) return false;
    if (a.nur === 'chk' && !(this.regeln.pruefen && this.regeln.pruefen(b))) return false;
    if (a.wl && !(this.regeln.wunschlisten ? this.regeln.wunschlisten(b) : []).some(x => norm(x) === norm(a.wl)))
      return false;
    if (a.von && norm(b.giftFrom) !== norm(a.von)) return false;
    if (a.gjahr && (b.giftAt || '').slice(0, 4) !== a.gjahr) return false;
    if (a.geschenk) {
      const o = geschenkOffen(b);
      if (
        a.geschenk === 'fertig' ? o.danke || o.rueck || !(b.giftFrom || '').trim() : !o[a.geschenk as 'danke' | 'rueck']
      )
        return false;
    }
    const q = norm(a.q);
    if (!q) return true;
    if (this.regeln.suche) return this.regeln.suche(b, q);
    return [b.title, b.author, b.narrator, b.series, b.genre].some(x => norm(x).includes(q));
  }
  anwenden(B: readonly B[]): B[] {
    return B.filter(b => this.passt(b));
  }
  /** aktive Einschränkungen ohne Suche, in fester Reihenfolge (für die Chips) */
  aktive(): {feld: FilterFeld | 'status'; wert: string}[] {
    const a = this.auswahl;
    return [
      ...(a.status || []).map(wert => ({feld: 'status' as const, wert})),
      ...FILTER_FELDER.filter(f => a[f]).map(feld => ({feld, wert: a[feld] as string}))
    ];
  }
  get aktiv() {
    return !!norm(this.auswahl.q) || this.aktive().length > 0;
  }
  /** Wert setzen; '' nimmt die Einschränkung weg */
  setzen(feld: FilterFeld | 'q', wert: string) {
    const a = {...this.auswahl};
    if (wert) a[feld] = wert;
    else delete a[feld];
    this.auswahl = a;
  }
  statusUmschalten(s: BuchStatus) {
    const L = this.auswahl.status || [],
      N = BUCH_STATUS.filter(x => (x === s ? !L.includes(x) : L.includes(x))),
      a = {...this.auswahl};
    if (N.length) a.status = N;
    else delete a.status;
    this.auswahl = a;
  }
  entfernen(feld: FilterFeld | 'status', wert = '') {
    if (feld !== 'status') this.setzen(feld, '');
    else if ((this.auswahl.status || []).includes(wert as BuchStatus)) this.statusUmschalten(wert as BuchStatus);
  }
  leeren() {
    this.auswahl = {};
  }
  /** vorhandene Werte eines Feldes in den Büchern (Auswahl im Dropdown) */
  werte(feld: FilterFeld, B: readonly B[]): string[] {
    const M = new Map<string, string>(),
      dazu = (x: unknown) => {
        const s = String(x || '').trim(),
          k = feld === 'genre' && this.regeln.genre ? this.regeln.genre(s) : norm(s);
        if (s && !M.has(k)) M.set(k, s);
      };
    for (const b of B) {
      if (feld === 'jahr') dazu(this.jahr(b));
      else if (feld === 'genre') dazu(b.genre);
      else if (feld === 'liste') (b.tags || []).forEach(dazu);
      else if (feld === 'reihe') dazu(this.reihe(b));
      else if (feld === 'autor') dazu(b.author);
      else if (feld === 'ei') (b.eindr || []).forEach(dazu);
      else if (feld === 'quelle') dazu(b.src);
      else if (feld === 'wl') (this.regeln.wunschlisten ? this.regeln.wunschlisten(b) : []).forEach(dazu);
      else if (feld === 'von') dazu(b.giftFrom);
      else if (feld === 'gjahr') dazu((b.giftAt || '').slice(0, 4));
    }
    const L = [...M.values()];
    return feld === 'jahr' || feld === 'gjahr' ? L.sort().reverse() : L.sort((a, b) => a.localeCompare(b, 'de'));
  }
}
