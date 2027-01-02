/* BuchZeit – ansichten */

import {setzeQPS} from './planhelfer.js';
import {anschliessen} from './anschluss.js';

import {VERLAUF} from './ablage.js';
import {leseKnopf} from './lesetagebuch.js';
import {t} from './sprache.js';

import {MerklisteAnsicht} from './merkliste.js';
import {V, STAT_Z} from './zustand.js';
import {ANSICHTEN, Ansicht, aktiveAnsicht, anmelden} from './ansicht.js';
import {KOPF} from './heroheader.js';
import {PLAN, medFilterZeigen} from './planansicht.js';
import {STATISTIK} from './statistikansicht.js';
import {MEHR} from './mehransicht.js';
import {$} from './grundlagen.js';
import {SP} from './speichern.js';
import {closeSheet} from './buchfenster.js';
import {setTab} from './reiter.js';
import {maybeRecap, serStats} from './erfolge.js';
import {ReihenAnsicht, renderNext} from './reihen.js';
import {ErfolgeAnsicht, qMedZeigen, renderAchTeaser} from './spiel.js';
import {erinZeigen, spiegeln} from './erinnerung.js';
import {einstellungenZeigen} from './einstellungen.js';
import {setzeZeigeTiers} from './tiers.js';
import {uiRender} from './einfach.js';
import {qPlanSet} from './aufgaben.js';
/* ---------- Kopfbereich ---------- */
/** der Kopf der sichtbaren Ansicht; darunter im Plan die Zusätze, die nicht in den Kopf passen */
export function renderHero() {
  ansichtenAnmelden();
  const a = aktiveAnsicht();
  KOPF.zeigen(a ? a.kopf() : null, t('h.tab_set'));
  if (a) a.unterKopf();
}

/* ---------- Liste ---------- */

/* .41: Sprung zu Statistik → 🏅 Tiers (aus dem Buch-Fenster oder nach dem Anlegen einer Liste) */
setzeZeigeTiers((id: string) => {
  V.tierId = id;
  V.tab = 'stats';
  STAT_Z.sub = 'tier';
  closeSheet();
  setTab();
  render();
});
/* Reiter als Ansicht-Objekte (Etappe 8); einmal beim ersten Zeichnen angemeldet */
export function ansichtenAnmelden() {
  if (ANSICHTEN.size) return;
  for (const a of [PLAN, new MerklisteAnsicht(), STATISTIK, new ReihenAnsicht(), new ErfolgeAnsicht(), MEHR])
    anmelden(a);
  Ansicht.nachEingabe = renderHero;
  for (const x of ANSICHTEN.values()) x.binden();
}
export function render() {
  SP.migrieren(); /* OOP 5: alle Migrationen an einer Stelle */
  V.pdCache = null;
  serStats.c = null;
  try {
    setzeQPS(qPlanSet());
  } catch (e) {
    setzeQPS(new Set());
  }
  renderHero();
  try {
    renderNext();
  } catch (e) {}
  const a = aktiveAnsicht();
  if (a) {
    a.zeichnen();
    a.gezeichnet++;
  }
  try {
    renderAchTeaser();
  } catch (e) {}
  try {
    uiRender();
  } catch (e) {}
  try {
    leseKnopf();
    medFilterZeigen();
    qMedZeigen();
    erinZeigen();
    spiegeln();
    einstellungenZeigen();
  } catch (e) {}
  $('#undo').disabled = !VERLAUF.anzahl;
  try {
    maybeRecap();
  } catch (e) {}
}

/* ---------- Kleine Helfer ---------- */

export function init() {
  document.addEventListener(
    'toggle',
    e => {
      const d = e.target;
      if (d.tagName === 'DETAILS' && !d.open) {
        const v = d.querySelector('video');
        if (v) v.pause();
      }
    },
    true
  );
}
anschliessen({render, renderHero});
