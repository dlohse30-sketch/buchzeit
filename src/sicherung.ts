/* BuchZeit – sicherung: Sicherung speichern, kopieren, laden; Ausgeben (Etappe 54) */
import {extraOut, paceOut} from './grundlagen.js';
import {anschliessen} from './anschluss.js';
import {saveLocal, schedule} from './anschluss.js';
import {render} from './anschluss.js';
import {ABGLEICH} from './ablage.js';

import {covDirtySet, covMerge, covOf, covOut} from './cover.js';
import {DATEN, outUI} from './datenaustausch.js';
import {ask, toast} from './fenster.js';
import {$, S, loadExtra, loadPace, mk, persist, today} from './grundlagen.js';
import {uid} from './modell.js';
import {PF} from './plattform.js';
import {SP, bkCheck, change} from './speichern.js';
import {t, tn} from './sprache.js';
import type {Buchartig} from './typen.js';
/* ---------- Sicherung ---------- */
export const exportText = (cov?: boolean) =>
  JSON.stringify(
    {
      app: 'buchzeit',
      v: 2,
      exported: today(),
      speed: S.speed,
      set: {...paceOut(), ...extraOut(), col: S.col},
      books: S.books,
      ...(cov ? {covers: covOut()} : {})
    },
    null,
    1
  );
const withCov = () => !!($('#dlcov') && $('#dlcov').checked);
export function showText() {
  const t = $('#tx');
  t.value = exportText();
  t.classList.remove('hide');
  t.select();
}

export async function importText(txt: string) {
  let d;
  try {
    d = JSON.parse(txt);
  } catch (e) {
    toast(t('m.keineSicherung'));
    return;
  }
  /* Cover-Datei (nur Cover, keine Bücher): ergänzt Cover, ändert nichts am Plan */
  if (d && !Array.isArray(d) && !Array.isArray(d.books) && d.covers && typeof d.covers === 'object') {
    const ids = new Set(S.books.map(b => b.id)),
      c: Record<string, any> = {};
    let skip = 0;
    for (const id in d.covers) {
      if (!ids.has(id)) continue;
      if (covOf(id) && !d.replace) {
        skip++;
        continue;
      }
      c[id] = {d: String(d.covers[id].d || d.covers[id] || ''), t: Date.now()};
    }
    const n = Object.keys(c).length;
    if (!n) {
      toast(skip ? t('m.covSchon') : t('m.covKeine'));
      return;
    }
    if (
      !(await ask(
        t('m.covFrage'),
        `${tn('m.cov', n, {n})}${skip ? `, ${t('m.covSkip', {n: skip})}` : ''}. ${t('m.covRest')}`,
        t('allg.uebernehmen')
      ))
    )
      return;
    await covMerge(c);
    covDirtySet();
    persist();
    render();
    toast(t('m.covOk', {n}));
    return;
  }
  const arr = Array.isArray(d) ? d : d && Array.isArray(d.books) ? d.books : null;
  if (!arr) {
    toast(t('m.sichKeine'));
    return;
  }
  const set = d && d.set && typeof d.set === 'object' && !Array.isArray(d.set) ? d.set : null;
  if (
    !(await ask(
      t('m.sichFrage'),
      `${t('m.sichText', {n: arr.length})}${set ? t('m.sichSet') : ''}. ${t('m.undo')}`,
      t('m.ersetzen')
    ))
  )
    return;
  const seen = new Set();
  change(() => {
    S.books = arr
      .slice(0, 2000)
      .map(mk)
      .map((b: Buchartig) => {
        if (seen.has(b.id)) b.id = uid();
        seen.add(b.id);
        return b;
      });
    if (set) {
      loadPace(set);
      loadExtra(set);
      if (set.col && typeof set.col === 'object') S.col = set.col;
      ABGLEICH.offen = true;
    }
  }, t('m.sichOk'));
  if (set) {
    const L = S.log;
    loadExtra({log: set.log});
    if (!set.log || typeof set.log !== 'object') S.log = L;
    ABGLEICH.offen = true;
    try {
      saveLocal();
    } catch (e) {}
    schedule && schedule();
  }
  if (d && d.covers && typeof d.covers === 'object') {
    await covMerge(d.covers);
    covDirtySet();
  }
  if (d && +d.speed >= 0.5 && +d.speed <= 4) {
    S.speed = +d.speed;
    persist();
    render();
  }
}

/* Sicherungsdatei speichern (⚙ → Sicherung, Hinweis „noch nicht gesichert“) */
export async function bkDownload() {
  try {
    await PF.speichern(`buchzeit-${today()}.json`, exportText(withCov()));
    S.hint.sicherungGemacht();
    persist();
    SP.gesichert();
    bkCheck();
    toast(t('m.sichGesp'));
  } catch (e) {
    showText();
    toast(t('m.dateiNicht'));
  }
}
export function init() {
  $('#dl').addEventListener('click', () => bkDownload());
  $('#cp').addEventListener('click', async () => {
    try {
      await PF.kopierenOderFehler(exportText(withCov()));
      toast(t('m.sichKopiert'));
    } catch (e) {
      showText();
      toast(t('m.textMarkiert'));
    }
  });
  $('#fi').addEventListener('change', async (e: any) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (f) importText(await f.text());
  });
  $('#txload').addEventListener('click', () => {
    const el = $('#tx');
    if (el.classList.contains('hide') || !el.value.trim()) {
      el.value = '';
      el.classList.remove('hide');
      el.focus();
      toast(t('m.sichEinfuegen'));
      return;
    }
    importText(el.value);
  });
  $('#outw').addEventListener('click', (e: any) => {
    const x = e.target.closest('[data-ow]');
    if (!x) return;
    for (const c of document.querySelectorAll('#outw [data-ow]')) c.setAttribute('aria-pressed', String(c === x));
    outUI();
  });
  $('#outd').addEventListener('toggle', outUI);
  $('#outl').addEventListener('click', () => DATEN.exportieren('druckliste'));
  $('#outc').addEventListener('click', () => DATEN.exportieren('tabelle'));
  $('#spoexp').addEventListener('change', (e: Event) => {
    const el = e.target as HTMLInputElement,
      F = [...(el.files || [])];
    el.value = '';
    DATEN.importieren('spotify-zip', F);
  });
  $('#inc').addEventListener('change', async (e: any) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (f) DATEN.importieren('tabelle', [f]);
  });
}
anschliessen({bkDownload});
