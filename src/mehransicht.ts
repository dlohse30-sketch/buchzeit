/* BuchZeit – mehransicht (.45): der Reiter Mehr / Einstellungen (früher in ansichten.ts) */
import {t} from './sprache.js';
import {Ansicht} from './ansicht.js';
import {$, S, fdate, spT} from './grundlagen.js';
import {SP} from './speichern.js';
import {renderSetPace} from './tempo.js';
import {credSum, srcSetHTML} from './quellen.js';
import {extraText} from './einstellungen.js';
import {pauseText} from './aufgaben.js';
import {DRV, driveLine} from './drive.js';
/** Zeitstempel → lokales Datum „JJJJ-MM-TT“ */
const lokalTag = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
/* ---------- Einstellungen ---------- */
export function renderSet() {
  if ($('#pcov')) $('#pcov').checked = S.pcov !== false;
  if ($('#tellask')) $('#tellask').checked = S.tellAsk !== false;
  if ($('#gedan')) $('#gedan').checked = S.gedAn !== false;
  try {
    $('#srcset').innerHTML = srcSetHTML();
  } catch (e) {}
  {
    const g = $('#gamon');
    if (g) g.checked = S.gam !== false;
    try {
      $('#gpzst').textContent = pauseText();
    } catch (e) {}
  }
  try {
    renderSetPace();
  } catch (e) {}
  $('#spd').value = S.speed;
  $('#spdv').textContent = spT();
  const m = [t('stt.geraet'), t('stt.geraetText')];
  if (typeof DRV !== 'undefined' && DRV.on) {
    m[0] = t('stt.drive');
    m[1] = t('stt.driveText');
  }
  $('#stt').textContent = m[0];
  $('#sttx').textContent = m[1];
  try {
    const sv = (id: string, x: string) => {
      const e = $('#' + id);
      if (e) e.textContent = x;
    };
    sv('sv_spd', spT());
    let cs = '';
    try {
      cs = credSum().short;
    } catch (e) {}
    sv('sv_src', `${t('sv.guthaben', {n: S.cred.n})} · ${cs}`);
    sv('sv_pace', ($('#pacev').textContent || '').split('≈')[0].replace(/\s+/g, ' ').trim().slice(0, 32));
    const gm = S.books.filter(b => !b.genre && !b.reOf).length;
    sv('sv_gn', gm ? t('sv.ohneGenre', {n: gm}) : t('sv.vollstaendig'));
    sv('sv_stt', typeof driveLine === 'function' ? driveLine() : t('sv.nurGeraet'));
    sv('sv_gam', S.gam !== false ? t('allg.an') : t('allg.aus'));
    /* .38: Zusammenfassungen der Bereiche – Speicherort und letzte Sicherung, eingeschaltete Extras */
    const bk = SP.bk && SP.bk.at;
    sv(
      'sv_daten',
      (typeof driveLine === 'function' ? driveLine() : t('sv.nurGeraet')) +
        ' · ' +
        (bk ? t('sv.gesichert', {d: fdate(lokalTag(bk))}) : t('sv.nieGesichert'))
    );
    sv('sv_extra', extraText());
  } catch (e) {}
}

/** .45: der Reiter Mehr (Einstellungen) als Ansicht */
export class MehrAnsicht extends Ansicht {
  constructor() {
    super('set', 'vset');
  }
  zeichnen() {
    renderSet();
  }
}
export const MEHR = new MehrAnsicht();
