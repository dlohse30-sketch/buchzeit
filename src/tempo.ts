import {locale, t, tn, zahl} from './sprache.js';
import type {Buchartig} from './typen.js';
import type {Book} from './modell.js';
/* BuchZeit – tempo */
import {WK, audBuy, expFrac, find, isWish, spoPlus, wishList} from './grundlagen.js';
import {credPaused} from './quellen.js';
import {V} from './zustand.js';
import {
  $,
  C,
  MS,
  S,
  curK,
  dimK,
  esc,
  facK,
  fmt,
  heardOf,
  hm,
  hrs,
  isOpen,
  kOf,
  paceOut,
  persist,
  planOf,
  rem,
  serKey,
  serNum,
  store,
  sum,
  today,
  ymi
} from './grundlagen.js';
import {Fenster, ask, closeSheet2, openSheet2, sheetOnly} from './fenster.js';
import {change} from './speichern.js';
import {render, renderHero} from './ansichten.js';
import {mLabel, mShort} from './statistikansicht.js';
import {doneByMonth, leseTempoAus} from './statistik.js';
import {PlanRechner} from './planer.js';
import {TEMPO_STRATEGIEN, Zieldatum} from './tempostrategie.js';
import type {TempoErgebnis} from './tempostrategie.js';
import type {PlanKern} from './planer.js';
/* ---------- Tempo und Umplanen ---------- */
export function measurePace() {
  const cur = curK(),
    w = C().paceWin || 6;
  let s = 0,
    den = 0;
  for (let k = cur - w; k < cur; k++) den += dimK(k) * facK(k);
  {
    const bm = doneByMonth(S.books);
    for (let k = cur - w; k < cur; k++) s += (bm[k] || {min: 0}).min;
  }
  return s > 0 ? {d: s / den, measured: true} : {d: 2400 / 30.44, measured: false};
}
/* Lesetempo in Seiten pro Tag: eigener Wert, sonst gemessen aus dem Lesetagebuch, sonst der eingestellte Wert */
export function lesePace(): {d: number; gemessen: boolean} {
  const z = S.leseTempo;
  if (z.pm !== 'own') {
    const m = leseTempoAus(S.leseLog, today(), z.paceWin || 6);
    if (m.gemessen) return {d: m.d * (1 + (z.corr || 0) / 100), gemessen: true};
  }
  return {d: z.perDay, gemessen: false};
}
/** „Fertig voraussichtlich am …“ für ein laufendes Buch: Rest ÷ eigenes Tempo (Hören bzw. Lesen); '' wenn unbekannt */
export function fertigAm(b: Buchartig): string {
  if (b.status !== 'run') return '';
  const r = rem(b);
  if (!r) return '';
  let d = 0;
  try {
    d = b.medium === 'lese' ? lesePace().d : paceDay().d;
  } catch (e) {
    return '';
  }
  if (!(d > 0)) return '';
  const tage = Math.ceil(r / d);
  if (tage > 365) return '';
  const jt = new Date();
  jt.setDate(jt.getDate() + tage - 1);
  return new Intl.DateTimeFormat(locale(), {day: '2-digit', month: '2-digit'}).format(jt);
}
/** nötiges Tempo fürs Planende im Monat G (OOP 4: rechnet Zieldatum) @param G */
export const requiredD = (G: number) => Zieldatum.noetig(G, d => computePlan(d).endNew);
export function paceDay(): ReturnType<typeof paceDay0> {
  if (!V.rp && V.pdCache) return V.pdCache;
  const r = paceDay0();
  if (!V.rp) V.pdCache = r;
  return r;
}
/** Tempo nach der gewählten Strategie (OOP 4) plus Beschriftung für die Oberfläche */
export function paceDay0() {
  const c = C(),
    e = (TEMPO_STRATEGIEN[c.pm as TempoErgebnis['art']] || TEMPO_STRATEGIEN.meas).tempo({
      gemessen: measurePace(),
      corr: c.corr,
      perDay: c.perDay,
      speed: S.speed,
      goal: c.goal,
      planEnde: (d: number) => computePlan(d).endNew,
      planEndeAlt: (d: number) => computePlan(d).endOld
    });
  return {...e, label: tempoText(e, c)};
}
/** Beschriftung des Tempos (Sprachdatei) @param e @param c Einstellungen */
function tempoText(e: TempoErgebnis, c: {perDay: number; paceWin: number; corr: number}) {
  if (e.art === 'own') return t('tp.eigen', {x: hm(c.perDay)});
  if (e.art === 'goal')
    return e.fail ? t('tp.zielNicht', {m: mLabel(e.goal)}) : t('tp.ziel', {m: mLabel(e.goal), x: hm(e.d / S.speed)});
  return e.measured
    ? `${tn('tp.gemessen', c.paceWin, {n: c.paceWin})}${c.corr ? ` ${c.corr > 0 ? '+' : '−'}${Math.abs(c.corr)} %` : ''}`
    : t('tp.wenig');
}
/* Rechen-Baustein mit den Regeln dieser App */
export const PLANER = new PlanRechner<Book>(
  {rest: b => rem(b), reihe: b => serKey(b), band: b => serNum(b)},
  {offen: b => isOpen(b), monat: b => kOf(b)}
);
/* Reihen-Abstand: mindestens G andere Bücher zwischen zwei Bänden derselben Reihe (Reihenfolge bleibt) */
/* Merkliste-Buch braucht ein Audible-Guthaben? (Sammelband nur, wenn noch kein Teil im Plan steht) */
export const wishCred = (b: Book) =>
  b.src === 'aud' && !b.owned && !(b.cid && S.books.some(x => x.cid === b.cid && x !== b && !isWish(x)));

/** Optionen fürs Umplanen: Lücken füllen, Bücher, die nicht nachrücken sollen */
export interface PlanOptionen {
  fill?: boolean;
  skip?: Set<string>;
}
/** Ergebnis von computePlan (.46: getippt) */
export interface PlanErgebnis extends Omit<PlanKern<Book>, 'kapazitaet' | 'resM'> {
  /** Tempo pro Monat (Minuten) */ P: number;
  /** Tempo pro Tag */ d: number;
  /** offene Zeit vor dem laufenden Monat */ backlog: number;
  cur: number;
  fill: {b: Book; k: number}[];
}
/** Den Plan rechnen – die Rechnung macht PLANER (Fachklasse), hier kommen nur Tempo und Kalender dazu.
 * @param dIn Tempo pro Tag (Standard: gemessen) @param opt */
export function computePlan(dIn?: number, opt?: PlanOptionen): PlanErgebnis {
  const jt = new Date(),
    cur = curK(),
    left = dimK(cur) - jt.getDate() + 1;
  const d: number = dIn ?? paceDay().d,
    tag: Record<string, number> = {hoer: d, lese: lesePace().d};
  const kern = PLANER.plan(S.books, cur, (m, k) => tag[m] * facK(k) * (k === cur ? left : dimK(k)), +C().gap || 0);
  const backlog = sum(
    S.books.filter(b => isOpen(b) && kOf(b) < cur),
    rem
  );
  const fill =
    opt && opt.fill
      ? fillGaps(
          kern.resM.hoer || [],
          kern.kapazitaet('hoer'),
          cur,
          Math.max(kern.endNew, kern.endOld),
          opt.skip || new Set()
        )
      : [];
  const moved = [...kern.moved];
  for (const f of fill) moved.push({b: f.b, from: WK, to: f.k, fill: true});
  /* OOP 4: unveränderliches Ergebnis (Vorschau und Übernehmen lesen nur) */
  return Object.freeze({
    P: d * 30.44,
    d,
    moved: Object.freeze(moved) as PlanErgebnis['moved'],
    endOld: kern.endOld,
    endNew: kern.endNew,
    backlog,
    cur,
    res: Object.freeze(kern.res) as PlanErgebnis['res'],
    gapMiss: kern.gapMiss,
    fill: Object.freeze(fill) as PlanErgebnis['fill']
  });
}
/* Lücken füllen: freie Zeit je Monat (ab nächstem Monat bis Planende) mit Büchern von oben aus der Merkliste.
   Die Schleife macht PLANER.luecken; hier stehen die Regeln der App (Spotify-Kontingent, Guthaben, Reihen). */
export function fillGaps(
  res: {b: Book; k: number}[],
  cap: (k: number) => number,
  cur: number,
  last: number,
  skip: Set<string>
) {
  const spo: Record<number, number> = {},
    buy: Record<number, number> = {};
  let at = new Map<Book, number>();
  /* Guthaben-Stand je Monat nach dem neuen Plan */
  const credOk = (k: number) => {
    const c = S.cred,
      k0 = c.k >= 0 ? c.k : cur;
    let bal = c.n;
    for (let j = k0; j <= last; j++) {
      if (j > k0 && !credPaused(j)) bal += c.per;
      bal -= (buy[j] || 0) + (j === k ? 1 : 0);
      if (j >= k && bal < 0) return false;
    }
    return true;
  };
  /* Reihe: alle früheren Bände gehört oder spätestens in Monat k eingeplant */
  const serOk = (b: Book, k: number) => {
    const n = serNum(b);
    if (!(n >= 1) || !b.series) return true;
    const s = serKey(b);
    for (const x of S.books) {
      if (x === b || x.reOf || serKey(x) !== s) continue;
      const m = serNum(x);
      if (!(m >= 1 && m < n) || x.status === 'done' || x.status === 'dnf') continue;
      if (!at.has(x) || (at.get(x) as number) > k) return false;
    }
    return true;
  };
  return PLANER.luecken(res, cap, cur, last, {
    imPlan: S.books.filter(b => !isWish(b)),
    kandidaten: wishList().filter(b => !skip.has(b.id)),
    beginn: a => {
      at = a;
      for (const [b, k] of at) {
        if (b.status === 'dnf') continue;
        if (spoPlus(b) && k >= cur) spo[k] = (spo[k] || 0) + planOf(b);
        if (k >= cur && audBuy(b)) buy[k] = (buy[k] || 0) + 1;
      }
    },
    darf: (x, k) =>
      serOk(x, k) && (!spoPlus(x) || (spo[k] || 0) + x.umfang <= S.spoQ * 60) && (!wishCred(x) || credOk(k)),
    gelegt: (b, k) => {
      if (spoPlus(b)) spo[k] = (spo[k] || 0) + b.umfang;
      if (wishCred(b)) buy[k] = (buy[k] || 0) + 1;
    }
  });
}
export function renderHint() {
  try {
    renderHint0();
  } catch (e) {}
}
export function renderHint0() {
  const el = $('#hint');
  el.classList.add('hide');
  if (!S.books.length || store.mode === 'loading') return;
  const p = computePlan();
  if (!p.moved.length || S.dismissed === p.cur) return;
  const jt = new Date(),
    dim = new Date(jt.getFullYear(), jt.getMonth() + 1, 0).getDate();
  const bs = S.books.filter(b => kOf(b) === p.cur),
    P0 = sum(bs, planOf),
    H0 = sum(bs, heardOf),
    behind = P0 * expFrac(p.cur, jt.getDate(), dim) - H0;
  let msg = '';
  if (p.backlog > 600) msg = t('tp.backlog', {x: fmt(p.backlog / S.speed)});
  else if (behind > 600) msg = t('tp.hinter', {x: fmt(behind / S.speed)});
  else {
    const left = dim - jt.getDate() + 1,
      R0 = sum(bs, rem),
      pd = p.d * facK(p.cur);
    if (R0 && R0 / left > 1.3 * pd) msg = t('tp.pensum', {a: hm(R0 / left / S.speed), b: hm(pd / S.speed)});
  }
  if (!msg && Math.abs(p.endNew - p.endOld) >= 2)
    msg = t('tp.passtNicht', {x: hm(p.d / S.speed), a: mLabel(p.endNew), b: mLabel(p.endOld)});
  if (!msg) return;
  $('#hintx').textContent = msg + ' ' + t('tp.anpassen');
  el.classList.remove('hide');
}
export const rpChanged = () => !!V.rp && V.rp.geaendert();

/** .46: das Fenster „Umplanen“ – Entwurf der Tempo-Einstellungen, ausgelassene Bücher, Ausgangsstand */
export class UmplanenFenster extends Fenster {
  d: UmplanEntwurf;
  /** Bücher, die beim Auffüllen nicht nachrücken sollen */ x = new Set<string>();
  /** Entwurf beim Öffnen (zum Erkennen von Änderungen) */ start: string;
  /** @param d Entwurf (eine Kopie der Tempo-Einstellungen) */
  constructor(d: UmplanEntwurf) {
    super('rp');
    this.d = d;
    this.start = JSON.stringify(d);
  }
  merkeStart() {
    this.start = JSON.stringify(this.d);
  }
  geaendert() {
    return JSON.stringify(this.d) !== this.start;
  }
  /** beim Schließen: Vorschau verwerfen, Kopf wieder mit den gespeicherten Werten */
  aufraeumen() {
    super.aufraeumen();
    V.pdCache = null;
    try {
      renderHero();
    } catch (e) {}
  }
}
export type UmplanEntwurf = ReturnType<typeof paceOut> & {gap: number; fill: boolean};
export const FACS = [0.5, 0.75, 1, 1.25, 1.5, 2];
export const fx = (v: number) => '×' + zahl(v);
export function previewReplan() {
  sheetOnly('rp');
  const cur = curK();
  const F = new UmplanenFenster(
    JSON.parse(JSON.stringify({...paceOut(), gap: S.hat('reihen') ? S.gap : 0, fill: S.hat('profi') ? S.fill : false}))
  );
  V.rp = F;
  if (!(F.d.goal > cur)) {
    F.d.goal = Math.max(cur + 1, computePlan(measurePace().d).endOld);
    F.merkeStart();
  }
  const gv = `${Math.floor(C().goal / 12)}-${String((C().goal % 12) + 1).padStart(2, '0')}`,
    gmin = `${Math.floor((cur + 1) / 12)}-${String(((cur + 1) % 12) + 1).padStart(2, '0')}`;
  const seas = MS.map(
    (n, i) =>
      `<label class="sf"><span>${n}</span><select data-seas="${i + 1}">${FACS.map(v => `<option value="${v}"${(+C().seas[i + 1] || 1) === v ? ' selected' : ''}>${fx(v)}</option>`).join('')}</select></label>`
  ).join('');
  openSheet2(`<h3>${t('tp.titel')}</h3>
  <div class="seg" id="rpmode"><button type="button" class="chip" data-pm="meas">${t('tp.mMeas')}</button><button type="button" class="chip" data-pm="own">${t('tp.mOwn')}</button><button type="button" class="chip" data-pm="goal">${t('tp.mGoal')}</button></div>
  <div data-pane="meas">
    <label class="f" for="rpw">${t('tp.messen')}</label>
    <select id="rpw" class="sel">${Array.from({length: 12}, (_, i) => `<option value="${i + 1}">${tn('tp.letzte', i + 1, {n: i + 1})}</option>`).join('')}</select>
    <label class="f" for="rpc">${t('tp.korrektur')} <span id="rpcv"></span></label>
    <input type="range" id="rpc" min="-20" max="20" step="5" class="rng" aria-label="${t('tp.korrAl')}">
  </div>
  <div data-pane="own">
    <label class="f" for="rpo">${t('tp.hoerTag')} <span id="rpov"></span></label>
    <input type="range" id="rpo" min="15" max="300" step="15" class="rng" aria-label="${t('ob.hoerTagAl')}">
  </div>
  <div data-pane="goal">
    <label class="f" for="rpg">${t('tp.fertigBis')}</label>
    <input type="month" id="rpg" class="sel" min="${gmin}" value="${gv}">
  </div>
  ${
    S.hat('profi')
      ? `<details class="box sd"><summary>${t('tp.faktoren')} <span id="rpsn" class="meta"></span></summary>
    <p class="meta">${t('tp.faktorInfo')}</p>
    <div class="sg">${seas}</div></details>`
      : ''
  }
  ${
    S.hat('reihen')
      ? `<label class="f" for="rpgap">${t('tp.abstand')}</label>
  <select id="rpgap" class="sel"><option value="0">${t('tp.gap0')}</option><option value="1">${t('tp.gap1')}</option><option value="2">${t('tp.gap2')}</option></select>`
      : ''
  }
  ${S.hat('profi') && wishList().length ? `<label class="chk"><input type="checkbox" id="rpfill"${C().fill ? ' checked' : ''}> ${t('tp.fill')}</label><p class="meta">${t('tp.fillInfo')}</p>` : ''}
  <div id="rpout"></div>
  <div class="acts"><button class="btn pri" id="rpgo">${t('allg.uebernehmen')}</button><button class="btn" data-close>${t('allg.abbrechen')}</button></div>`);
  $('#rpw').value = String(C().paceWin);
  $('#rpc').value = C().corr;
  $('#rpo').value = C().perDay;
  if ($('#rpgap')) $('#rpgap').value = String(C().gap || 0);
  rpUpdate();
}
export function rpUpdate() {
  if (!V.rp) return;
  for (const x of document.querySelectorAll('#rpmode [data-pm]'))
    x.setAttribute('aria-pressed', String(x.dataset.pm === C().pm));
  for (const x of document.querySelectorAll('[data-pane]')) x.classList.toggle('hide', x.dataset.pane !== C().pm);
  const mp = measurePace();
  $('#rpcv').textContent = (C().corr > 0 ? '+' : C().corr < 0 ? '−' : '±') + Math.abs(C().corr) + ' %';
  $('#rpov').textContent = t('tp.rpov', {a: hm(C().perDay), b: hrs(C().perDay * 30.44)});
  const ns = Object.values(C().seas).filter(v => +v !== 1).length;
  if ($('#rpsn')) $('#rpsn').textContent = ns ? t('tp.gesetzt', {n: ns}) : '';
  const pd = paceDay(),
    p = computePlan(pd.d, {fill: !!C().fill && wishList().length > 0, skip: V.rp.x});
  let head = `<p class="meta">${t('tp.head', {a: hm(pd.d / S.speed), b: hrs(pd.d * 30.44)})} · ${esc(pd.label)}</p>`;
  if (C().pm === 'meas' && mp.measured && C().corr)
    head += `<p class="meta">${t('tp.ohneKorr', {x: hm(mp.d / S.speed)})}</p>`;
  if (C().pm === 'goal' && !pd.fail && pd.d / S.speed > 300) head += `<p class="meta w1">${t('tp.mehr5')}</p>`;
  if (C().pm === 'goal' && pd.fail) head += `<p class="meta w1">${t('tp.zielFail')}</p>`;
  const ch = rpChanged(),
    go = $('#rpgo');
  const ro = p.res.some((x: any, i: number) => x.b.order !== (i + 1) * 10);
  const gapNote = p.gapMiss ? `<p class="meta w1">${tn('tp.gapMiss', p.gapMiss, {n: p.gapMiss})}</p>` : '';
  const fillHTML =
    C().fill && wishList().length
      ? p.fill.length || V.rp.x.size
        ? `<h4>${t('tp.ausMerk')}</h4><ul class="chg fill">${p.fill.map((f: any) => `<li><label class="chk"><input type="checkbox" checked data-rpx="${esc(f.b.id)}"> <span><b>${esc(f.b.title)}</b><span class="meta">${t('f.merkliste')} → ${mShort(f.k)}</span></span></label></li>`).join('')}${[
            ...V.rp.x
          ]
            .map(id => find(id))
            .filter(Boolean)
            .map(
              b =>
                `<li><label class="chk"><input type="checkbox" data-rpx="${esc(b.id)}"> <span><b>${esc(b.title)}</b><span class="meta">${t('tp.bleibt')}</span></span></label></li>`
            )
            .join('')}</ul>`
        : `<p class="meta">${t('tp.keineLuecke')}</p>`
      : '';
  head += gapNote;
  if (!p.moved.length) {
    $('#rpout').innerHTML =
      head + `<div class="big2">${t('tp.passt')}</div><p>${t('tp.ende')} <b>${mLabel(p.endOld)}</b></p>` + fillHTML;
    go.disabled = !ch && !ro;
    go.textContent = t(ch ? 'tp.nurTempo' : 'allg.uebernehmen');
    return;
  }
  go.disabled = false;
  go.textContent = t('allg.uebernehmen');
  const mv = p.moved.filter((x: any) => !x.fill),
    list = mv
      .slice(0, 12)
      .map(
        (x: any) =>
          `<li><span><b>${esc(x.b.title)}</b><span class="meta">${mShort(x.from)} → ${mShort(x.to)}</span></span></li>`
      )
      .join('');
  $('#rpout').innerHTML =
    head +
    (mv.length
      ? `<div class="big2">${tn('tp.verschiebt', mv.length, {n: mv.length})}</div>
  <p>${t('tp.ende')} <b>${mLabel(p.endOld)}</b> → <b>${mLabel(p.endNew)}</b></p>
  <ul class="chg">${list}</ul>${mv.length > 12 ? `<p class="meta">${t('tp.undWeitere', {n: mv.length - 12})}</p>` : ''}`
      : `<div class="big2">${t('tp.passt')}</div><p>${t('tp.ende')} <b>${mLabel(p.endOld)}</b></p>`) +
    fillHTML +
    `
  <p class="meta">${t('tp.bleiben')}</p>`;
}
export function rpSave() {
  rpUpdate();
}

export function renderSetPace() {
  const pd = paceDay();
  $('#pacev').textContent = t('tp.pacev', {a: hm(pd.d / S.speed), b: hrs(pd.d * 30.44)});
  const ns = Object.values(S.seas).filter(v => +v !== 1).length;
  $('#pacex').textContent =
    pd.label.charAt(0).toUpperCase() + pd.label.slice(1) + (ns ? ` · ${tn('tp.faktor', ns, {n: ns})}` : '');
}

export function init() {
  $('#ov2').addEventListener('click', async (e: any) => {
    if (e.target.id === 'ov2' || e.target.closest('[data-close]')) {
      if (rpChanged() && !(await ask(t('tp.verwerfenF'), t('tp.verwerfenT'), t('tp.verwerfen')))) return;
      closeSheet2();
    }
  });
  $('#sh2').addEventListener('click', (e: any) => {
    if (!V.rp) return;
    const m = e.target.closest('[data-pm]');
    if (m) {
      C().pm = m.dataset.pm;
      rpSave();
      return;
    }
    if (e.target.id === 'rpgo') {
      const q = computePlan(undefined, {fill: !!C().fill && wishList().length > 0, skip: V.rp.x}),
        nd = JSON.parse(JSON.stringify(V.rp.d));
      if (!q.moved.length && !rpChanged() && !q.res.some((x: any, i: number) => x.b.order !== (i + 1) * 10)) return;
      V.rp = null; /* Fenster schließt gleich; der Entwurf wird jetzt übernommen */
      change(
        () => {
          Object.assign(S, nd);
          q.res.forEach((x: any, i: number) => {
            const y = Math.floor(x.k / 12),
              m = (x.k % 12) + 1,
              o = (i + 1) * 10;
            if (x.b.year !== y) x.b.year = y;
            if (x.b.month !== m) x.b.month = m;
            if (x.b.order !== o) x.b.order = o;
          });
          q.fill.forEach((f: any, i: number) => {
            f.b.year = Math.floor(f.k / 12);
            f.b.month = (f.k % 12) + 1;
            f.b.order = (q.res.length + i + 1) * 10;
            f.b.pinned = false;
          });
        },
        q.moved.length
          ? `${t('tp.angepasst', {n: q.moved.length - q.fill.length})}${q.fill.length ? ` · ${t('tp.ausMerkN', {n: q.fill.length})}` : ''}`
          : t('tp.gespeichert')
      );
      S.dismissed = -1;
      persist();
      closeSheet2();
      render();
    }
  });
  $('#sh2').addEventListener('input', (e: any) => {
    if (!V.rp) return;
    const id = e.target.id;
    if (id === 'rpc') {
      C().corr = +e.target.value;
      rpSave();
    }
    if (id === 'rpo') {
      C().perDay = +e.target.value;
      rpSave();
    }
  });
  $('#sh2').addEventListener('change', (e: any) => {
    if (!V.rp) return;
    const id = e.target.id;
    if (id === 'rpgap') {
      C().gap = +e.target.value;
      rpSave();
    }
    if (id === 'rpfill') {
      C().fill = e.target.checked;
      rpSave();
    }
    if (e.target.dataset.rpx) {
      if (e.target.checked) V.rp.x.delete(e.target.dataset.rpx);
      else V.rp.x.add(e.target.dataset.rpx);
      rpSave();
    }
    if (id === 'rpw') {
      C().paceWin = +e.target.value;
      rpSave();
    }
    if (id === 'rpg' && /^\d{4}-\d\d$/.test(e.target.value)) {
      const [y, m] = e.target.value.split('-').map(Number);
      C().goal = ymi(y, m);
      rpSave();
    }
    if (e.target.dataset.seas) {
      const i = e.target.dataset.seas,
        v = +e.target.value;
      if (v === 1) delete C().seas[i];
      else C().seas[i] = v;
      rpSave();
    }
  });
  $('#hintgo').addEventListener('click', previewReplan);
  $('#hintno').addEventListener('click', () => {
    S.dismissed = computePlan().cur;
    persist();
    renderHint();
  });
  $('#replan').addEventListener('click', previewReplan);
}
