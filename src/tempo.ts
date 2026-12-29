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
import {Planer, nachMedium} from './planer.js';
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
export function requiredD(G: number) {
  const top = computePlan(1440);
  if (top.endNew > G) return null;
  let lo = 1,
    hi = 1440;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (computePlan(mid).endNew <= G) hi = mid;
    else lo = mid;
  }
  return hi;
}
export function paceDay(): any {
  if (!V.rp && V.pdCache) return V.pdCache;
  const r: any = paceDay0();
  if (!V.rp) V.pdCache = r;
  return r;
}
export function paceDay0(): any {
  const mp = measurePace();
  if (C().pm === 'own') return {d: C().perDay * S.speed, label: t('tp.eigen', {x: hm(C().perDay)})};
  if (C().pm === 'goal') {
    const G: any = C().goal >= 0 ? C().goal : computePlan(mp.d).endOld,
      r = requiredD(G);
    if (r) return {d: r, label: t('tp.ziel', {m: mLabel(G), x: hm(r / S.speed)}), goal: G};
    return {d: mp.d, label: t('tp.zielNicht', {m: mLabel(G)}), goal: G, fail: true};
  }
  const d = mp.d * (1 + C().corr / 100);
  return {
    d,
    label: mp.measured
      ? `${tn('tp.gemessen', C().paceWin, {n: C().paceWin})}${C().corr ? ` ${C().corr > 0 ? '+' : '−'}${Math.abs(C().corr)} %` : ''}`
      : t('tp.wenig'),
    measured: mp.measured
  };
}
/* Rechen-Baustein mit den Regeln dieser App */
export const PLANER = new Planer({rest: b => rem(b), reihe: b => serKey(b), band: b => serNum(b)});
/* Reihen-Abstand: mindestens G andere Bücher zwischen zwei Bänden derselben Reihe (Reihenfolge bleibt) */
/* Merkliste-Buch braucht ein Audible-Guthaben? (Sammelband nur, wenn noch kein Teil im Plan steht) */
export const wishCred = (b: Book) =>
  b.src === 'aud' && !b.owned && !(b.cid && S.books.some(x => x.cid === b.cid && x !== b && !isWish(x)));

export function computePlan(dIn?: number, opt?: any): any {
  const jt = new Date(),
    cur = curK(),
    dim = dimK(cur),
    left = dim - jt.getDate() + 1;
  const d: any = dIn ?? paceDay().d,
    pinRem: Record<string, any> = {},
    pinM = {} as Record<string, Record<number, number>>,
    queue = [];
  for (const b of S.books) {
    if (!isOpen(b)) continue;
    const k = kOf(b);
    if (b.pinned && k >= cur) {
      pinRem[k] = (pinRem[k] || 0) + rem(b);
      const pm = (pinM[b.medium === 'lese' ? 'lese' : 'hoer'] ||= {});
      pm[k] = (pm[k] || 0) + rem(b);
    } else queue.push(b);
  }
  queue.sort((a, b) => {
    const ra = a.status === 'run' && kOf(a) <= cur,
      rb = b.status === 'run' && kOf(b) <= cur;
    return Number(rb) - Number(ra) || kOf(a) - kOf(b) || a.order - b.order;
  });
  /* je Medium eine Spur mit eigenem Tempo; Hören wie bisher, Lesen mit Seiten pro Tag */
  const G = +C().gap || 0,
    spuren = nachMedium(queue),
    tag = {hoer: d, lese: lesePace().d} as Record<string, number>,
    capVon = (m: string) => (k: number) => tag[m] * facK(k) * (k === cur ? left : dimK(k)) - ((pinM[m] || {})[k] || 0);
  const cap = capVon('hoer');
  const res = [],
    resM = {} as Record<string, {b: any; k: number}[]>;
  let gapMiss = 0;
  /* Lese-Spur: geliehene Bücher mit Rückgabedatum zuerst (frühestes zuerst), sonst Reihenfolge wie bisher */
  if (spuren.lese)
    spuren.lese = spuren.lese
      .map((b, i) => ({b, i}))
      .sort((x, y) => (x.b.rueck || '9999').localeCompare(y.b.rueck || '9999') || x.i - y.i)
      .map(x => x.b);
  for (const m of Object.keys(spuren)) {
    if (!spuren[m].length) continue;
    const sp = PLANER.spur(spuren[m], capVon(m), cur, G);
    resM[m] = sp.res;
    res.push(...sp.res);
    gapMiss += sp.miss;
  }
  queue.splice(0, queue.length, ...res.map(x => x.b));
  let endOld = -1,
    endNew = -1,
    moved = [];
  for (const b of S.books) if (isOpen(b)) endOld = Math.max(endOld, kOf(b));
  for (const k2 in pinRem) endNew = Math.max(endNew, +k2);
  let seqE = 0,
    seqL = 0;
  for (const x of res) {
    endNew = Math.max(endNew, x.k);
    const old = kOf(x.b);
    if (x.k !== old) moved.push({b: x.b, from: old, to: x.k, o: x.k > old ? -1e6 + ++seqL * 10 : 1e6 + ++seqE * 10});
  }
  const backlog = sum(
    S.books.filter(b => isOpen(b) && kOf(b) < cur),
    rem
  );
  const fill =
    opt && opt.fill
      ? fillGaps(resM.hoer || [], cap, cur, Math.max(endNew, endOld), (opt && opt.skip) || new Set())
      : [];
  for (const f of fill) moved.push({b: f.b, from: WK, to: f.k, fill: true});
  return {P: d * 30.44, d, moved, endOld, endNew, backlog, cur, res, gapMiss, fill};
}
/* Lücken füllen: freie Zeit je Monat (ab nächstem Monat bis Planende) mit Büchern von oben aus der Merkliste */
export const FILL_MIN = 180,
  FILL_TOL = 1.1;
export function fillGaps(res: any, cap: any, cur: number, last: number, skip: any) {
  const used: Record<string, any> = {},
    spo: Record<string, any> = {},
    buy: Record<string, any> = {};
  const at = new Map(); /* Buch → Monat nach dem Umplanen */
  for (const x of res) at.set(x.b, x.k);
  for (const b of S.books) if (!isWish(b) && !at.has(b)) at.set(b, kOf(b));
  for (const x of res) used[x.k] = (used[x.k] || 0) + Math.max(rem(x.b), 1);
  for (const [b, k] of at) {
    if (b.status === 'dnf') continue;
    if (spoPlus(b) && k >= cur) spo[k] = (spo[k] || 0) + planOf(b);
    if (k >= cur && audBuy(b)) buy[k] = (buy[k] || 0) + 1;
  }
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
  const serOk = (b: Book | Buchartig, k: number) => {
    const n = serNum(b);
    if (!(n >= 1) || !b.series) return true;
    const s = serKey(b);
    for (const x of S.books) {
      if (x === b || x.reOf || serKey(x) !== s) continue;
      const m = serNum(x);
      if (!(m >= 1 && m < n) || x.status === 'done' || x.status === 'dnf') continue;
      if (!at.has(x) || at.get(x) > k) return false;
    }
    return true;
  };
  const out = [],
    W = wishList().filter(b => !skip.has(b.id));
  for (let k = cur + 1; k <= last; k++) {
    let free = cap(k) - (used[k] || 0);
    while (free >= FILL_MIN) {
      const b = W.find(
        x =>
          !at.has(x) &&
          x.umfang > 0 &&
          x.umfang <= free * FILL_TOL &&
          serOk(x, k) &&
          (!spoPlus(x) || (spo[k] || 0) + x.umfang <= S.spoQ * 60) &&
          (!wishCred(x) || credOk(k))
      );
      if (!b) break;
      at.set(b, k);
      out.push({b, k});
      free -= b.umfang;
      used[k] = (used[k] || 0) + b.umfang;
      if (spoPlus(b)) spo[k] = (spo[k] || 0) + b.umfang;
      if (wishCred(b)) buy[k] = (buy[k] || 0) + 1;
    }
  }
  return out;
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
