import {DATEN} from './datenaustausch.js';
import {datum, t, tn} from './sprache.js';
import type {Buchartig} from './typen.js';
/* BuchZeit – hoerstand */
import {umschalterHTML} from './stand.js';
import {Book, str} from './modell.js';
import {fdate, isOpenW, isWish, persist} from './grundlagen.js';
import {V} from './zustand.js';
import {ERKENNUNG} from './erkennung.js';
import {
  $,
  S,
  curK,
  dayKeyAgo,
  dupText,
  endOrder,
  esc,
  find,
  findDup,
  fmt,
  hm,
  isEst,
  isOpen,
  kOf,
  mk,
  rem,
  sum,
  today
} from './grundlagen.js';
import {Fortschritt} from './werte.js';
import {leseBuecher, leseSheet} from './lesetagebuch.js';
import {felderAus, FELDER, naechsterTrack, restzeitAusTrack, zuletztAktualisiert} from './fortschrittsfelder.js';
import type {FortschrittsFelder} from './fortschrittsfelder.js';
import {PlausibilitaetsPruefer} from './screenshotextrakt.js';
import type {ScreenshotExtrakt} from './screenshotextrakt.js';
import {KI_SCHLUESSEL, KiFehler} from './kientwurf.js';
import {kiLaden} from './kieinstellung.js';
import type {Schluessel} from './lang/de.js';
import {Fenster, ask, closeSheet2, openSheet2, sheetOnly, toast} from './fenster.js';
import {change} from './speichern.js';
import {render} from './ansichten.js';
import {setTab} from './bearbeiten.js';
import {norm} from './import.js';
import {okLogDay} from './erfolge.js';
import {colApply, colByTitle, colIdOf, colKids, colStart, colTot, colWhere} from './sammelband.js';
/* ---------- Hörstand ---------- */

export function standCands() {
  const cur = curK(),
    k = (b: Book | Buchartig) => kOf(b);
  const open = S.books.filter(b => isOpen(b) && b.medium !== 'lese');
  const run = open.filter(b => b.status === 'run').sort((a, b) => k(a) - k(b) || a.order - b.order);
  const now = open.filter(b => b.status === 'open' && k(b) <= cur).sort((a, b) => k(a) - k(b) || a.order - b.order);
  const rest = open
    .concat(S.books.filter(b => isWish(b) && b.status === 'open' && b.medium !== 'lese'))
    .filter(b => !run.includes(b) && !now.includes(b))
    .sort((a, b) => a.title.localeCompare(b.title, 'de'));
  return {run, now, rest};
}
/** aus dem Screenshot erkanntes, noch unbekanntes Buch (ggf. Teil eines Sammelbands: cid) */
export type StandNeu = Buchartig & {cid?: string};
/** Werte aus dem Screenshot: Eingabeart, Restzeit (null = nicht gelesen), Kapitel und Zeit im Track */
export type Vorschlag = {mode: string; rest: number | null; x?: ScreenshotExtrakt};
/** .46, Etappe 56: der FortschrittDialog „Stand aktualisieren“ – gewähltes Buch, Eingabeart, ggf. neues Buch aus dem Screenshot, Tag */
export class FortschrittDialog extends Fenster {
  id: string;
  /** rem = Restzeit, heard = gehört, pct = Prozent, crem = Rest im Sammelband */ mode = 'rem';
  /** aus dem Screenshot erkanntes Buch, das es noch nicht gibt */ neu: StandNeu | null = null;
  /** Tag, für den der Stand gilt */ day: string;
  /** Werte aus dem Screenshot, bis man sie übernimmt */ vorschlag: Vorschlag | null = null;
  /** Bild, das die Texterkennung nicht lesen konnte (für „Mit KI lesen“ auf Tipp) */ bild: File | null = null;
  /** @param id Buch */
  constructor(id: string) {
    super('stand');
    this.id = id;
    this.day = today();
  }
}
export function openStand(id?: string) {
  const c = standCands(),
    cur = curK();
  const letzte = zuletztAktualisiert([...c.run, ...c.now]);
  const first = id || (letzte || c.run.find(b => kOf(b) <= cur) || c.run[0] || c.now[0] || c.rest[0] || {}).id;
  sheetOnly('stand');
  V.stand = new FortschrittDialog(first);
  const og = (l: string, a: any) =>
    a.length
      ? `<optgroup label="${l}">${a.map((b: Buchartig) => `<option value="${esc(b.id)}">${esc(b.title)}</option>`).join('')}</optgroup>`
      : '';
  openSheet2(`<h3>${t('hs.titel')}</h3>${umschalterHTML('hoer')}
  <label class="f" for="hsb">${t('allg.buch')}</label>
  <select id="hsb" class="sel">${og(t('st.run'), c.run)}${og(t('hs.aktMonat'), c.now)}${og(t('hs.alleOffen'), c.rest)}${og(t('h.lesen'), leseBuecher())}</select>
  <div id="hsneu" class="hide box" style="margin-top:10px"></div>
  <div class="acts"><span class="btn filebtn" id="hsimg">${t('hs.shot')}<input type="file" id="hsf" accept="image/*" aria-label="${t('hs.shotAl')}"></span></div>
  <p class="meta hide" id="hsmsg"></p>
  <div class="box hide" id="hsvor" aria-live="polite"></div>
  <span class="lbl">${t('hs.als')}</span>
  <div class="seg" id="hsmode"><button type="button" class="chip" data-hm="rem" aria-pressed="true">${t('hs.rest')}</button><button type="button" class="chip" data-hm="heard" aria-pressed="false">${t('hs.gehoert')}</button><button type="button" class="chip" data-hm="pct" aria-pressed="false">${t('hs.prozent')}</button><button type="button" class="chip hide" data-hm="crem" aria-pressed="false">${t('hs.restSammel')}</button></div>
  <div class="hsz"><div id="hsin"></div><button type="button" class="chip" id="hsp15">${t('fd.plus15')}</button></div>
  <details class="fdd" id="fdd"><summary>${t('fd.mehr')}</summary>
    <div class="g2"><label>${t('fd.track')}<input type="text" id="fdtr" maxlength="80" autocomplete="off" placeholder="${t('fd.trackPh')}"></label><label>${t('fd.gesamt')}<input type="number" id="fdge" min="1" max="9999" inputmode="numeric"></label></div>
    <div class="g2"><label>${t('fd.position')}<input type="number" id="fdpo" min="0" max="6000" inputmode="numeric"></label><span class="fdk"><button type="button" class="chip hide" id="fdp1">${t('fd.plus1')}</button></span></div>
    <p class="meta hide" id="fdsch"><span></span> <button type="button" class="lnk" id="fdueb">${t('fd.uebernehmen')}</button></p>
    <label class="f" for="fdmh">${t('fd.merkhilfe')}</label><textarea id="fdmh" rows="2" maxlength="500" placeholder="${t('fd.merkPh')}"></textarea>
  </details>
  <p class="meta" id="hsdl" style="margin:10px 0 0">${t('hs.gehoertAm')} <b id="hsdt">${t('hs.heute')}</b> · <button type="button" class="lnk" id="hsdch" aria-expanded="false" aria-controls="hsday">${t('f.aendern')}</button></p>
  <div class="seg hide" id="hsday" style="margin-top:6px">${[0, 1, 2].map(i => `<button type="button" class="chip" data-hd="${i}" aria-pressed="${i === 0}">${t((['hs.Heute', 'hs.Gestern', 'hs.Vorgestern'] as const)[i])}</button>`).join('')}<input type="date" id="hsdate" class="sel" style="width:auto;margin:0" max="${today()}" min="${dayKeyAgo(60)}" value="${today()}" aria-label="${t('hs.anderesDatum')}"></div>
  <p class="big2" id="hsp" style="font-size:20px" aria-live="polite"></p>
  <div class="acts"><button class="btn pri" id="hssave">${t('allg.speichern')}</button><button class="btn" id="hsdone">${t('hs.fertig')}</button><button class="btn" data-close>${t('allg.abbrechen')}</button></div>`);
  if (first) $('#hsb').value = first;
  felderLaden();
  standInputs();
}
/* ---------- Etappe 56: Kapitel/Track, Merkhilfe, Vorschlag aus dem Screenshot ---------- */
/** alle freiwilligen Felder zum gewählten Buch neu laden */
function felderLaden() {
  const b = standBook() as (Buchartig & FortschrittsFelder) | undefined;
  if (!$('#fdd')) return;
  $('#fdtr').value = (b && b.trackFreitext) || '';
  $('#fdge').value = (b && b.tracksGesamt) || '';
  $('#fdpo').value = (b && b.trackPosition) || '';
  $('#fdmh').value = (b && b.merkhilfe) || '';
  $('#fdd').open = !!b && !!(b.trackFreitext || b.tracksGesamt || b.trackPosition || b.merkhilfe);
  vorschlagZeigen(null);
  trackZeigen();
}
/** die Felder, wie sie gerade im Fenster stehen */
const felderEingabe = () =>
  felderAus({
    trackFreitext: $('#fdtr').value,
    tracksGesamt: $('#fdge').value,
    trackPosition: $('#fdpo').value,
    merkhilfe: $('#fdmh').value
  });
/** „+1 Kapitel“ nur bei einer reinen Zahl, darunter die Schätzung aus der Kapitelzahl (nie von selbst übernommen) */
function trackZeigen() {
  const b = standBook(),
    f = felderEingabe();
  $('#fdp1').classList.toggle('hide', !naechsterTrack(f.trackFreitext, f.tracksGesamt));
  const r = b ? restzeitAusTrack({umfang: b.umfang, ...f}) : null,
    z = $('#fdsch');
  z.classList.toggle('hide', !r || r.art !== 'geschaetzt');
  if (r && r.art === 'geschaetzt') z.querySelector('span').textContent = t('fd.geschaetzt', {x: fmt(r.minuten)});
}
/** Werte aus dem Screenshot erst zeigen (vorher → nachher), eingetragen wird auf Tipp @param v null = ausblenden */
function vorschlagZeigen(v: Vorschlag | null) {
  const el = $('#hsvor'),
    b = standBook();
  V.stand.vorschlag = v;
  el.classList.toggle('hide', !v || !b);
  if (!v || !b) return;
  const sammel = v.mode === 'crem',
    ganz = sammel ? colTot(b.cid) : b.umfang,
    vorher = sammel ? colStart(b) + b.stand : b.stand;
  const x = v.x || {},
    kap = [
      x.kapitel ? `${t('fd.kapN', {n: x.kapitel})}${x.tracksGesamt ? '/' + x.tracksGesamt : ''}` : '',
      x.trackMinuten ? t('fd.minImTrack', {n: x.trackMinuten}) : ''
    ].filter(Boolean),
    /* im Sammelband gilt die Restzeit für alle Bücher zusammen */
    warn = sammel ? [] : PlausibilitaetsPruefer.pruefen(x, b as Book);
  el.innerHTML = `<b>${t('fd.vorschlag')}</b>${v.rest === null ? '' : `<p>${ganz ? t('fd.vorherNachher', {a: hm(vorher), b: hm(Math.max(0, ganz - v.rest))}) : t('hs.noch', {x: hm(v.rest)})}</p>`}${kap.length ? `<p>📍 ${kap.join(' · ')}</p>` : ''}${warn.map(w => `<p class="w2">${t(('fd.w.' + w) as Schluessel)}</p>`).join('')}<div class="acts"><button type="button" class="btn pri" id="hsvok">${t('allg.uebernehmen')}</button><button type="button" class="btn" id="hsvno">${t('fd.verwerfen')}</button></div>`;
}
/** gehörte Minuten in die Felder der gewählten Eingabeart schreiben */
function standSetzen(h: number) {
  const b = standBook();
  if (!b) return;
  const m = V.stand.mode;
  standInputs(
    m === 'crem'
      ? colTot(b.cid) - colStart(b) - h
      : m === 'rem'
        ? b.umfang - h
        : m === 'heard'
          ? h
          : b.umfang
            ? Math.round((h / b.umfang) * 100)
            : 0
  );
}
export function standBook() {
  return V.stand && V.stand.neu ? V.stand.neu : find(V.stand && V.stand.id);
}
export function standInputs(fill?: number) {
  const b = standBook(),
    el = $('#hsin');
  if (!el) return;
  if (!b) {
    el.innerHTML = `<p class="meta">${t('hs.keinBuch')}</p>`;
    $('#hsp').textContent = '';
    return;
  }
  {
    const cc = document.querySelector('#hsmode [data-hm="crem"]');
    if (cc) cc.classList.toggle('hide', !b.cid);
    if (!b.cid && V.stand.mode === 'crem') V.stand.mode = 'rem';
  }
  const m = V.stand.mode,
    v = Math.max(
      0,
      Math.round(
        fill ??
          (m === 'crem'
            ? Math.max(0, colTot(b.cid) - colStart(b) - b.stand)
            : m === 'rem'
              ? Math.max(0, b.umfang - b.stand)
              : m === 'heard'
                ? b.stand
                : b.umfang
                  ? Math.round((b.stand / b.umfang) * 100)
                  : 0)
      )
    );
  el.innerHTML =
    m === 'pct'
      ? `<div class="hm"><input type="number" id="hsp1" min="0" max="100" inputmode="numeric" value="${v}" aria-label="${t('hs.prozAl')}"> %</div>`
      : `<div class="hm"><input type="number" id="hsh" min="0" inputmode="numeric" value="${Math.floor(v / 60)}" aria-label="${t('hs.stunden')}"> ${t('e.std')} <input type="number" id="hsm" min="0" max="59" inputmode="numeric" value="${v % 60}" aria-label="${t('hs.minuten')}"> ${t('e.minP')}</div>`;
  for (const x of document.querySelectorAll('#hsmode [data-hm]'))
    x.setAttribute('aria-pressed', String(x.dataset.hm === m));
  standPrev();
}
export function standHeard() {
  const b = standBook();
  if (!b) return 0;
  const m = V.stand.mode;
  if (!b.umfang) return 0; /* ohne Länge kein Stand (wie bisher) */
  /* OOP 1: Eingaben über Fortschritt – begrenzt auf 0 … Länge, keine Zahl zählt als 0 */
  const F = new Fortschritt(b.umfang, b.stand),
    eingabe = () => (Math.floor(+$('#hsh').value) || 0) * 60 + (Math.floor(+$('#hsm').value) || 0);
  if (m === 'pct') return F.mitProzent(+$('#hsp1').value || 0).stand;
  if (m === 'crem') return F.mitStand(colTot(b.cid) - eingabe() - colStart(b)).stand;
  return m === 'rem' ? F.mitRest(eingabe()).stand : F.mitStand(eingabe()).stand;
}
/** Noch nichts eingetragen? Leere Felder zählen nicht als „0 übrig“ (sonst stünde das Buch als fertig da) */
export function standLeer() {
  if (V.stand.mode === 'pct') return !$('#hsp1') || $('#hsp1').value.trim() === '';
  return !$('#hsh') || ($('#hsh').value.trim() === '' && $('#hsm').value.trim() === '');
}
export function standPrev() {
  const b = standBook(),
    p = $('#hsp');
  if (!b || !p) return;
  if (b.umfang && standLeer()) {
    p.textContent = t('hs.eingeben');
    const d0 = $('#hsdone');
    if (d0) d0.classList.remove('pri');
    return;
  }
  if (!b.umfang) {
    p.textContent = t('hs.laengeFehlt');
    return;
  }
  if (V.stand.mode === 'crem') {
    const v = (Math.floor(+$('#hsh').value) || 0) * 60 + (Math.floor(+$('#hsm').value) || 0),
      w = colWhere(b.cid, v),
      k = colKids(b.cid),
      n = k.filter(x => x.ci < w.b.ci && x.status !== 'done').length;
    p.textContent = `→ ${t('hs.sammelPos', {i: w.b.ci, n: k.length, t: w.b.title, p: w.b.umfang ? Math.round((w.h / w.b.umfang) * 100) : 0})}${n ? ` · ${tn('hs.abhak', n, {n})}` : ''}`;
    return;
  }
  const h = standHeard(),
    r = b.umfang - h,
    cur = curK();
  let x = `→ ${t('hs.vorschau', {p: Math.round((h / b.umfang) * 100), x: hm(r)})}`;
  if (!V.stand.neu && kOf(b) === cur) {
    const ms = S.books.filter(y => kOf(y) === cur && y.id !== b.id);
    x += ` · ${t('hs.monatsrest', {x: fmt((sum(ms, rem) + r) / S.speed)})}`;
  }
  p.textContent = x;
  const d = $('#hsdone');
  if (d) d.classList.toggle('pri', r <= 5);
}
export function standSave(done: boolean) {
  const b = standBook();
  if (!b) return;
  if (V.stand.vorschlag && !done) {
    /* sonst ginge der erkannte Stand stillschweigend verloren */
    toast(t('fd.erstVorschlag'));
    $('#hsvok').focus();
    return;
  }
  const felder = felderEingabe(),
    geaendert = FELDER.some(f => f !== 'zuletztAktualisiert' && felder[f] !== (b as FortschrittsFelder)[f]),
    merken = (x: Book) => {
      for (const f of FELDER) delete x[f];
      Object.assign(x, felder, {zuletztAktualisiert: Date.now()});
    };
  /* nur Kapitel oder Merkhilfe geändert: der Hörstand bleibt, wie er ist */
  const gleich = !done && !V.stand.neu && !b.cid && (standLeer() || !b.umfang || standHeard() === b.stand);
  if (gleich && geaendert) {
    change(() => merken(b as Book), t('fd.gespeichert'));
    closeSheet2();
    V.stand = null;
    return;
  }
  if (!done && standLeer()) {
    toast(t('hs.eingeben'));
    return;
  }
  const h = done ? b.umfang : standHeard(),
    neu = V.stand.neu;
  if (b.cid && !neu) {
    const dy = okLogDay(V.stand.day) ? V.stand.day : today();
    const pos =
      V.stand.mode === 'crem' && !done
        ? Math.max(0, colTot(b.cid) - ((Math.floor(+$('#hsh').value) || 0) * 60 + (Math.floor(+$('#hsm').value) || 0)))
        : colStart(b) + h;

    let r: any;
    change(() => {
      r = colApply(b.cid, pos, dy);
      merken((r.cur as Book) || (b as Book));
    }, '');
    toast(
      r.cur
        ? `${t('hs.gesp', {t: r.cur.title})}${r.n ? ` · ${t('hs.nAbgehakt', {n: r.n})}` : ''}`
        : tn('hs.abgehakt', r.n, {n: r.n}),
      true
    );
    closeSheet2();
    V.stand = null;
    return;
  }
  change(
    () => {
      let x = b as Book; /* neu: wird gleich durch das angelegte Buch ersetzt */
      const dy = okLogDay(V.stand.day) ? V.stand.day : today();
      if (neu) {
        const jetzt = new Date(),
          y = jetzt.getFullYear(),
          m = jetzt.getMonth() + 1;
        x = mk({...neu, year: y, month: m, order: endOrder(y, m)});
        S.books.push(x);
      }
      merken(x);
      x.stand = Math.min(h, x.umfang);
      x.upd = dy;
      if (done || (x.umfang && h >= x.umfang)) Book.prototype.fertigAm.call(x, dy);
      else x.status = h > 0 ? 'run' : 'open';
    },
    done ? t('m.abgehakt', {t: b.title}) : t('fd.gespeichert')
  );
  closeSheet2();
  V.stand = null;
  luckeFragen();
}
/** .37: Lagen zwischen dem letzten und diesem Stand Tage ohne Hörzeit, einmal fragen, ob verteilt werden soll */
export async function luckeFragen() {
  const h = today(),
    l = S.hoerLuecke(h);
  if (!l) return;
  S.hint.lueckeGefragt(l.vor, h);
  persist();
  const n = l.tage.length + 1;
  if (
    await ask(
      t('vt.frage'),
      t('vt.text', {d: fdate(l.tage[0]), x: hm(S.log[h]) + ' ' + t('e.std'), n}),
      t('vt.ja'),
      t('vt.nein')
    )
  ) {
    S.hoerzeitVerteilen(h, l.tage);
    persist();
    render();
    toast(t('vt.ok', {n}));
  }
}
export async function standShot(file: File) {
  const msg = $('#hsmsg');
  if (!file || !msg) return;
  msg.classList.remove('hide');
  msg.innerHTML = `<span class="spin"></span>${t('hs.liest')}`;
  let d;
  try {
    d = await ERKENNUNG.stand.lauf([file]);
  } catch (e) {
    if (!$('#hsmsg')) return;
    gescheitert(file, 'hs.nichtGelesen');
    return;
  }
  standAuswerten(d, file);
}
/** Texterkennung gescheitert: von Hand eintippen – oder auf Tipp mit der eigenen KI lesen (ab 18, eigener Schlüssel) */
function gescheitert(file: File, k: Schluessel) {
  const msg = $('#hsmsg');
  msg.textContent = t(k);
  V.stand.bild = null;
  if (!KI_SCHLUESSEL.bereit) return;
  V.stand.bild = file;
  msg.insertAdjacentHTML(
    'beforeend',
    `<br><button type="button" class="btn sm" id="hski">🤖 ${t('fd.ki')}</button> <small>${t('fd.kiInfo')}</small>`
  );
}
/** „Mit KI lesen“: genau eine Anfrage je Tipp, das Ergebnis ist wieder nur ein Vorschlag */
async function standKi() {
  const f = V.stand && V.stand.bild,
    msg = $('#hsmsg');
  if (!f || !KI_SCHLUESSEL.bereit) return;
  if (!navigator.onLine) {
    toast(t('ki.offline'));
    return;
  }
  V.stand.bild = null; /* kein zweiter Tipp, solange die Anfrage läuft */
  msg.innerHTML = `<span class="spin"></span>${t('ki.liest')}`;
  try {
    const m = await kiLaden(),
      d = await m.GEMINI.stand(await m.KiBild.vorbereiten(f), KI_SCHLUESSEL.key);
    if (V.stand && $('#hsmsg')) standAuswerten({...d, author: null, matchId: null}, null);
  } catch (e) {
    if (V.stand && $('#hsmsg')) $('#hsmsg').textContent = t(KiFehler.text(KiFehler.aus(e).art) as Schluessel);
  }
}
type StandErkannt = {
  title: string | null;
  author?: string | null;
  lengthMin: number | null;
  remainingMin: number | null;
  matchId: string | null;
  extrakt?: ScreenshotExtrakt;
};
/** Erkanntes dem Buch zuordnen und als Vorschlag zeigen @param file Bild für den KI-Rückfall (null: kommt schon von dort) */
function standAuswerten(d: StandErkannt, file: File | null) {
  const msg = $('#hsmsg');
  if (!V.stand || !msg) return;
  const x = (d && d.extrakt) || {};
  if (!d || typeof d !== 'object' || !d.title) {
    const R0 = d && Number.isFinite(+d.remainingMin) && d.remainingMin !== null ? Math.round(+d.remainingMin) : null;
    if (R0 !== null && standBook()) {
      /* Restzeit gelesen, aber kein Buchtitel (neuer Player zeigt nur das Kapitel): für das gewählte Buch übernehmen */
      const sb = standBook();
      msg.textContent = t('hs.nurRest', {x: hm(R0), t: sb.title});
      V.stand.mode = 'rem';
      standInputs();
      vorschlagZeigen({mode: 'rem', rest: Math.min(R0, sb.umfang || R0), x});
      return;
    }
    if (x.kapitel && standBook()) {
      msg.textContent = t('fd.nurKapitel', {t: standBook().title});
      vorschlagZeigen({mode: V.stand.mode, rest: null, x});
      return;
    }
    if (file) gescheitert(file, 'hs.keinPlayer');
    else msg.textContent = t('hs.keinPlayer');
    return;
  }
  {
    const cid = colIdOf(d.matchId) || (!d.matchId || !find(String(d.matchId)) ? colByTitle(d.title) : null);
    if (cid && colKids(cid).length) {
      const R =
        Number.isFinite(+d.remainingMin) && d.remainingMin !== null ? Math.max(0, Math.round(+d.remainingMin)) : null;
      const w = R !== null ? colWhere(cid, R) : {b: colKids(cid).find(isOpen) || colKids(cid)[0]};
      V.stand.neu = null;
      V.stand.id = w.b.id;
      if (![...$('#hsb').options].some(o => o.value === w.b.id)) {
        const o = document.createElement('option');
        o.value = w.b.id;
        o.textContent = w.b.title;
        $('#hsb').appendChild(o);
      }
      $('#hsb').value = w.b.id;
      $('#hsneu').classList.add('hide');
      msg.textContent = `${t('hs.erkSammel', {t: w.b.ct})}${R !== null ? ` – ${t('hs.nochInsg', {x: hm(R)})}` : ''}`;
      V.stand.mode = 'crem';
      felderLaden();
      standInputs();
      if (R !== null) vorschlagZeigen({mode: 'crem', rest: R, x});
      return;
    }
  }
  let b = d.matchId && find(String(d.matchId));
  if (b && !isOpenW(b)) b = null;
  if (!b) {
    const n = norm(d.title),
      open = S.books.filter(isOpenW);
    b = open.find(x => norm(x.title) === n || norm(x.title).startsWith(n) || n.startsWith(norm(x.title))) || null;
  }
  const R =
    Number.isFinite(+d.remainingMin) && d.remainingMin !== null ? Math.max(0, Math.round(+d.remainingMin)) : null;
  const L = Number.isFinite(+d.lengthMin) && +d.lengthMin > 0 ? Math.round(+d.lengthMin) : null;
  if (b) {
    V.stand.neu = null;
    V.stand.id = b.id;
    $('#hsb').value = b.id;
    $('#hsneu').classList.add('hide');
    if (L && (isEst(b.note) || !b.umfang)) {
      change(() => {
        b.umfang = L;
        if (isEst(b.note)) b.note = '';
      }, '');
    }
    msg.textContent = `${t('hs.erkannt', {t: b.title})}${R !== null ? ` – ${t('hs.noch', {x: hm(R)})}` : ''}`;
  } else {
    const ti = str(d.title);
    V.stand.neu = {
      title: ti,
      author: str(d.author),
      umfang: L || (R !== null ? R : 0),
      stand: 0,
      status: 'run',
      note: L ? '' : t('est.fehlt')
    };
    const nb = $('#hsneu');
    nb.classList.remove('hide');
    {
      const dp = findDup({title: ti, author: str(d.author)});
      nb.textContent = dp ? `${dupText(dp)}. ${t('hs.dupNeu')}` : t('hs.neu', {t: ti});
    }
    msg.textContent = t('hs.erkannt', {t: ti});
  }
  V.stand.mode = 'rem';
  const sb = standBook(),
    rest = R !== null ? Math.min(R, sb.umfang || R) : undefined;
  felderLaden();
  /* neues Buch: es gibt kein „vorher“, die Restzeit steht gleich in den Feldern */
  standInputs(b ? undefined : rest);
  if (b && (rest !== undefined || x.kapitel)) vorschlagZeigen({mode: 'rem', rest: rest ?? null, x});
}

/* Gehört am: Tag wählen */
export const hsDayLabel = (k: string) =>
  k === dayKeyAgo(0)
    ? t('hs.heute')
    : k === dayKeyAgo(1)
      ? t('hs.gestern')
      : k === dayKeyAgo(2)
        ? t('hs.vorgestern')
        : t('hs.am', {d: datum(k, {day: '2-digit', month: '2-digit', year: 'numeric'})});
export function hsSetDay(k: string) {
  V.stand.day = k;
  const di = $('#hsdate');
  if (di) di.value = k;
  const dt = $('#hsdt');
  if (dt) dt.textContent = hsDayLabel(k);
  for (const x of document.querySelectorAll('#hsday [data-hd]'))
    x.setAttribute('aria-pressed', String(dayKeyAgo(+x.dataset.hd) === k));
}

export function init() {
  $('#sh2').addEventListener('change', (e: any) => {
    if (e.target.id === 'hsb' && V.stand) {
      const w = find(e.target.value);
      if (w && w.medium === 'lese') {
        leseSheet(w.id);
        return;
      }
      V.stand.id = e.target.value;
      V.stand.neu = null;
      $('#hsneu').classList.add('hide');
      $('#hsmsg').classList.add('hide');
      felderLaden();
      standInputs();
    }
    if (e.target.id === 'hsf') {
      const f = e.target.files[0];
      e.target.value = '';
      standShot(f);
    }
  });
  $('#sh2').addEventListener('input', (e: any) => {
    if (V.stand && /^hs(h|m|p1)$/.test(e.target.id)) standPrev();
    if (V.stand && /^fd(tr|ge|po)$/.test(e.target.id)) trackZeigen();
  });
  $('#sh2').addEventListener('click', (e: any) => {
    if (!V.stand) return;
    const m = e.target.closest('[data-hm]');
    if (m) {
      const b = standBook();
      if (!b) return;
      const h = standHeard();
      V.stand.mode = m.dataset.hm;
      standSetzen(h);
      return;
    }
    const b = standBook(),
      id = e.target.id;
    if (id === 'hsp15' && b) standSetzen(Math.min(b.umfang, (standLeer() ? b.stand : standHeard()) + 15));
    if (id === 'fdp1') {
      const n = naechsterTrack($('#fdtr').value, +$('#fdge').value || 0);
      if (n) {
        $('#fdtr').value = n;
        $('#fdpo').value = '';
        trackZeigen();
      }
    }
    if (id === 'fdueb' && b) {
      const r = restzeitAusTrack({umfang: b.umfang, ...felderEingabe()});
      if (r.art === 'geschaetzt') standSetzen(b.umfang - r.minuten);
    }
    if (id === 'hski') standKi();
    if (id === 'hsvno') vorschlagZeigen(null);
    if (id === 'hsvok' && V.stand.vorschlag) {
      const v = V.stand.vorschlag;
      V.stand.mode = v.mode;
      if (v.rest !== null) standInputs(v.rest);
      const x = v.x || {};
      if (x.kapitel) {
        $('#fdtr').value = String(x.kapitel);
        $('#fdpo').value = x.trackMinuten || '';
        if (x.tracksGesamt) $('#fdge').value = x.tracksGesamt;
        $('#fdd').open = true;
        trackZeigen();
      }
      vorschlagZeigen(null);
    }
    if (e.target.id === 'hssave') standSave(false);
    if (e.target.id === 'hsdone') standSave(true);
  });
  /* .46: der 📷-Knopf neben der Suche ist weg – Screenshots kommen über ＋ oder das Import-Fenster */
  for (const id of ['#impf2'])
    $(id).addEventListener('change', (e: any) => {
      const f = [...e.target.files];
      e.target.value = '';
      DATEN.importieren('screenshot', f);
    });
  setTab();
  render();
  $('#sh2').addEventListener('click', (e: any) => {
    if (!V.stand) return;
    if (e.target.id === 'hsdch') {
      const d = $('#hsday'),
        open = d.classList.toggle('hide') === false;
      e.target.setAttribute('aria-expanded', open);
      e.target.textContent = t(open ? 'hs.fertigKlein' : 'f.aendern');
      return;
    }
    const c = e.target.closest('[data-hd]');
    if (c) hsSetDay(dayKeyAgo(+c.dataset.hd));
  });
  $('#sh2').addEventListener('change', (e: any) => {
    if (!V.stand || e.target.id !== 'hsdate') return;
    const k = e.target.value;
    if (!okLogDay(k)) {
      e.target.value = V.stand.day;
      toast(t('hs.nur60'));
      return;
    }
    hsSetDay(k);
  });
}
