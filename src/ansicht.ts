/* BuchZeit – ansicht: Ansichten als Komponenten (Etappe 8).
   Jeder Reiter (Plan, Merkliste, Statistik, Reihen, Erfolge, Einstellungen) ist ein Objekt der Klasse Ansicht:
   er kennt seinen Bereich auf der Seite, weiß, ob er gerade sichtbar ist, und zeichnet sich selbst.
   render() in ansichten.js zeichnet nur die sichtbare Ansicht; setTab() blendet über dieselbe Liste um.
   Klicks: eine Ansicht kann klick(e) überschreiben – ein gemeinsamer Zuhörer je Bereich leitet weiter.
   (Die meisten Klicks laufen noch über die bisherigen Zuhörer der Module; sie ziehen nach und nach um.) */
import {V} from './zustand.js';
import type {HeroHeaderDaten} from './heroheader.js';
import type {SpeedDialAktion} from './speeddial.js';

export class Ansicht {
  /** nach jedem Klick in einer Ansicht: Kopf auffrischen (setzt ansichten.ts) */
  static nachEingabe: () => void = () => {};
  tab: string;
  bereich: string;
  gezeichnet: number;
  _gebunden: any;
  /** @param tab Reiter-Kennung (V.tab) @param bereich id des Bereichs auf der Seite */
  constructor(tab: string, bereich: string) {
    this.tab = tab;
    this.bereich = bereich;
    this.gezeichnet = 0; /* wie oft gezeichnet (für Tests und Fehlersuche) */
  }
  get el() {
    return document.getElementById(this.bereich);
  }
  sichtbar() {
    return V.tab === this.tab;
  }
  /** Etappe 53: Daten für den blauen Kopf; null = schlichter Kopf (Mehr) */
  kopf(): HeroHeaderDaten | null {
    return null;
  }
  /** Etappe 53: was nicht in den Kopf passt und direkt darunter steht (Plan) */
  unterKopf() {}
  /** Etappe 53: eigene Aktionen im ☰ (zusätzlich zu „Stand aktualisieren“ und „Buch hinzufügen“) */
  aktionen(): SpeedDialAktion[] {
    return [];
  }
  /** Etappe 53: wohin „Buch hinzufügen“ von hier aus zielt */
  get buchZiel(): 'monat' | 'merk' {
    return 'monat';
  }
  /* Inhalt zeichnen – in jeder Unterklasse überschrieben */
  zeichnen() {}
  /* zeichnen, wenn sichtbar */
  aktualisieren() {
    if (!this.sichtbar()) return false;
    this.zeichnen();
    this.gezeichnet++;
    return true;
  }
  /** Klick im eigenen Bereich (optional) @param _e */
  klick(_e: MouseEvent): void | Promise<void> {}
  /* Bereich ein- oder ausblenden */
  umschalten() {
    const el = this.el;
    if (el) el.classList.toggle('hide', !this.sichtbar());
  }
  /* gemeinsamer Zuhörer: Klicks im Bereich an klick() weitergeben */
  binden() {
    const el = this.el;
    if (el && !this._gebunden) {
      el.addEventListener('click', async e => {
        await this.klick(e);
        if (this.sichtbar()) Ansicht.nachEingabe();
      });
      this._gebunden = true;
    }
  }
}
/** Ansicht, die eine vorhandene Zeichen-Funktion nutzt */
export class FunktionsAnsicht extends Ansicht {
  f: () => void;
  constructor(tab: string, bereich: string, f: () => void) {
    super(tab, bereich);
    this.f = f;
  }
  zeichnen() {
    this.f();
  }
}
/* alle Ansichten, in Reiter-Reihenfolge */

export const ANSICHTEN: Map<string, Ansicht> = new Map();
export function anmelden(a: Ansicht) {
  ANSICHTEN.set(a.tab, a);
  return a;
}
/* die sichtbare Ansicht (unbekannter Reiter: Einstellungen) */
export function aktiveAnsicht() {
  return ANSICHTEN.get(V.tab) || ANSICHTEN.get('set') || null;
}
