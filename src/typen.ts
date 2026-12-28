/* BuchZeit – typen: gemeinsame Typen (Etappe 11). Nur Typen, kein Code: tsc lässt die Datei im Ergebnis leer. */
import type {Book} from './modell.js';

/** Medium eines Titels */
export type MediumArt = 'hoer' | 'lese';
/** Stand eines Titels */
export type BuchStatus = 'open' | 'run' | 'pause' | 'done' | 'dnf';
/** ein Buch oder ein einfaches Objekt mit Buchfeldern (z. B. die Kopie {...b} im Bearbeiten-Fenster) */
export type Buchartig = Partial<Book> & Record<string, any>;
/** Monatsschlüssel: Jahr × 12 + Monat − 1 */
export type MonatsKey = number;
/** Hörprotokoll: Datum JJJJ-MM-TT → Minuten */
export type Protokoll = Record<string, number>;
/** Ergebnis einer Planer-Spur: Buch und Monat */
export type Platz = {b: Buchartig; k: MonatsKey};
/** eine Monatsaufgabe, wie sie gespeichert wird: Art und Stufe */
export type AufgabenWahl = {t: string; l: number};
/** Stand einer Aufgabe im Monat */
export type AufgabenStand = {ok: boolean; v: number; txt: string};
