/* BuchZeit – ansicht: Ansichten als Komponenten (Etappe 8).
   Jeder Reiter (Plan, Merkliste, Statistik, Reihen, Erfolge, Einstellungen) ist ein Objekt der Klasse Ansicht:
   er kennt seinen Bereich auf der Seite, weiß, ob er gerade sichtbar ist, und zeichnet sich selbst.
   render() in ansichten.js zeichnet nur die sichtbare Ansicht; setTab() blendet über dieselbe Liste um.
   Klicks: eine Ansicht kann klick(e) überschreiben – ein gemeinsamer Zuhörer je Bereich leitet weiter.
   (Die meisten Klicks laufen noch über die bisherigen Zuhörer der Module; sie ziehen nach und nach um.) */
import {V} from './zustand.js';

export class Ansicht {
  tab: string;
  bereich: string;
  gezeichnet: number;
  _gebunden: any;
  /** @param {string} tab Reiter-Kennung (V.tab) @param {string} bereich id des Bereichs auf der Seite */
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
  /* Inhalt zeichnen – in jeder Unterklasse überschrieben */
  zeichnen() {}
  /* zeichnen, wenn sichtbar */
  aktualisieren() {
    if (!this.sichtbar()) return false;
    this.zeichnen();
    this.gezeichnet++;
    return true;
  }
  /** Klick im eigenen Bereich (optional) @param {MouseEvent} _e */
  klick(_e: MouseEvent) {}
  /* Bereich ein- oder ausblenden */
  umschalten() {
    const el = this.el;
    if (el) el.classList.toggle('hide', !this.sichtbar());
  }
  /* gemeinsamer Zuhörer: Klicks im Bereich an klick() weitergeben */
  binden() {
    const el = this.el;
    if (el && !this._gebunden) {
      el.addEventListener('click', e => this.klick(e));
      this._gebunden = true;
    }
  }
}
/** Ansicht, die eine vorhandene Zeichen-Funktion nutzt */
export class FunktionsAnsicht extends Ansicht {
  f: () => void;
  /** @param {string} tab @param {string} bereich @param {() => void} f */
  constructor(tab: string, bereich: string, f: () => void) {
    super(tab, bereich);
    this.f = f;
  }
  zeichnen() {
    this.f();
  }
}
/* alle Ansichten, in Reiter-Reihenfolge */
/** @type {Map<string, Ansicht>} */
export const ANSICHTEN = new Map();
/** @param {Ansicht} a */
export function anmelden(a: Ansicht) {
  ANSICHTEN.set(a.tab, a);
  return a;
}
/* die sichtbare Ansicht (unbekannter Reiter: Einstellungen) */
export function aktiveAnsicht() {
  return ANSICHTEN.get(V.tab) || ANSICHTEN.get('set') || null;
}
