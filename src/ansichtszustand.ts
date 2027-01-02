/* BuchZeit – ansichtszustand (Etappe 65): Hell/Dunkel und Schriftgröße. Nur auf diesem Gerät gemerkt – nicht in Sicherung,
   Drive oder Export, deshalb ohne Kennung und Drive-Schutz. Gezeichnet wird allein über CSS: data-theme am <html>
   (ohne = System) und die Variable --fs. Ein kurzes Skript im <head> von index.html setzt beides schon vor dem ersten
   Bild, damit nichts aufblitzt; Schlüssel und Werte müssen dort dieselben sein. */
import {GERAET} from './ablage.js';

export const THEMEN = ['system', 'light', 'dark'] as const;
export type Thema = (typeof THEMEN)[number];
/** Schriftgrößen in Prozent */
export const SCHRIFTEN = [90, 100, 115, 130] as const;
export type Schrift = (typeof SCHRIFTEN)[number];
type Ablage = Pick<typeof GERAET, 'lesen' | 'schreiben' | 'entfernen'>;
type Wurzel = {dataset: DOMStringMap; style: Pick<CSSStyleDeclaration, 'setProperty' | 'removeProperty'>};

export class AnsichtsZustandSpeicher {
  static readonly KEY = 'buchzeit.ansicht';
  thema: Thema = 'system';
  schrift: Schrift = 100;
  constructor(private ablage: Ablage = GERAET) {
    const o = (ablage.lesen<{thema?: unknown; schrift?: unknown}>(AnsichtsZustandSpeicher.KEY) || {}) as {
      thema?: unknown;
      schrift?: unknown;
    };
    if (THEMEN.includes(o.thema as Thema)) this.thema = o.thema as Thema;
    if (SCHRIFTEN.includes(o.schrift as Schrift)) this.schrift = o.schrift as Schrift;
  }
  /** Wahl übernehmen und merken; die Standardwerte hinterlassen nichts im Speicher. Unbekanntes wird ignoriert. */
  setzen(x: {thema?: string; schrift?: number}) {
    if (THEMEN.includes(x.thema as Thema)) this.thema = x.thema as Thema;
    if (SCHRIFTEN.includes(x.schrift as Schrift)) this.schrift = x.schrift as Schrift;
    if (this.thema === 'system' && this.schrift === 100) this.ablage.entfernen(AnsichtsZustandSpeicher.KEY);
    else this.ablage.schreiben(AnsichtsZustandSpeicher.KEY, {thema: this.thema, schrift: this.schrift});
  }
  /** auf die Seite anwenden */
  anwenden(w: Wurzel) {
    if (this.thema === 'system') delete w.dataset.theme;
    else w.dataset.theme = this.thema;
    /* data-gross: ab 115 % ordnen sich einzelne Zeilen untereinander an */
    if (this.schrift > 100) w.dataset.gross = '';
    else delete w.dataset.gross;
    if (this.schrift === 100) w.style.removeProperty('--fs');
    else w.style.setProperty('--fs', String(this.schrift / 100));
  }
}
export const ANSICHT = new AnsichtsZustandSpeicher();
