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
import {ask, closeSheet2, openSheet2, sheetOnly} from './fenster.js';
import {change} from './speichern.js';
import {mLabel, mShort, render} from './ansichten.js';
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
  const t = new Date();
  t.setDate(t.getDate() + tage - 1);
  return `${String(t.getDate()).padStart(2, '0')}.${String(t.getMonth() + 1).padStart(2, '0')}.`;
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
  if (!V.rpD && V.pdCache) return V.pdCache;
  const r: any = paceDay0();
  if (!V.rpD) V.pdCache = r;
  return r;
}
export function paceDay0(): any {
  const mp = measurePace();
  if (C().pm === 'own') return {d: C().perDay * S.speed, label: `eigener Wert: ${hm(C().perDay)} Std. pro Tag`};
  if (C().pm === 'goal') {
    const G: any = C().goal >= 0 ? C().goal : computePlan(mp.d).endOld,
      r = requiredD(G);
    if (r) return {d: r, label: `Zieldatum ${mLabel(G)}: ${hm(r / S.speed)} Std. pro Tag nötig`, goal: G};
    return {d: mp.d, label: `Zieldatum ${mLabel(G)} nicht erreichbar – gemessenes Tempo`, goal: G, fail: true};
  }
  const d = mp.d * (1 + C().corr / 100);
  return {
    d,
    label: mp.measured
      ? `gemessen über ${C().paceWin} Monat${C().paceWin > 1 ? 'e' : ''}${C().corr ? ` ${C().corr > 0 ? '+' : '−'}${Math.abs(C().corr)} %` : ''}`
      : 'noch zu wenig Daten – 40 Std. pro Monat angenommen',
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
  const t = new Date(),
    cur = curK(),
    dim = dimK(cur),
    left = dim - t.getDate() + 1;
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
  const t = new Date(),
    dim = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate();
  const bs = S.books.filter(b => kOf(b) === p.cur),
    P0 = sum(bs, planOf),
    H0 = sum(bs, heardOf),
    behind = P0 * expFrac(p.cur, t.getDate(), dim) - H0;
  let msg = '';
  if (p.backlog > 600) msg = `Aus früheren Monaten sind noch ${fmt(p.backlog / S.speed)} offen.`;
  else if (behind > 600) msg = `Du liegst in diesem Monat ${fmt(behind / S.speed)} hinter dem Plan.`;
  else {
    const left = dim - t.getDate() + 1,
      R0 = sum(bs, rem),
      pd = p.d * facK(p.cur);
    if (R0 && R0 / left > 1.3 * pd)
      msg = `Das Pensum (${hm(R0 / left / S.speed)} Std./Tag) liegt deutlich über deinem Tempo (${hm(pd / S.speed)} Std./Tag).`;
  }
  if (!msg && Math.abs(p.endNew - p.endOld) >= 2)
    msg = `Dein Plan passt nicht zu deinem Tempo (${hm(p.d / S.speed)} Std. pro Tag): Planende wäre ${mLabel(p.endNew)} statt ${mLabel(p.endOld)}.`;
  if (!msg) return;
  $('#hintx').textContent = msg + ' Plan anpassen?';
  el.classList.remove('hide');
}
export const rpChanged = () => V.rp && V.rpD && JSON.stringify(V.rpD) !== V.rp0;

export const FACS = [0.5, 0.75, 1, 1.25, 1.5, 2];
export const fx = (v: number) => '×' + String(v).replace('.', ',');
export function previewReplan() {
  sheetOnly('rp');
  const cur = curK();
  V.rpD = JSON.parse(JSON.stringify({...paceOut(), gap: S.gap, fill: S.fill}));
  V.rpX = new Set();
  V.rp0 = JSON.stringify(V.rpD);
  V.rp = true;
  if (!(V.rpD.goal > cur)) {
    V.rpD.goal = Math.max(cur + 1, computePlan(measurePace().d).endOld);
    V.rp0 = JSON.stringify(V.rpD);
  }
  const gv = `${Math.floor(C().goal / 12)}-${String((C().goal % 12) + 1).padStart(2, '0')}`,
    gmin = `${Math.floor((cur + 1) / 12)}-${String(((cur + 1) % 12) + 1).padStart(2, '0')}`;
  const seas = MS.map(
    (n, i) =>
      `<label class="sf"><span>${n}</span><select data-seas="${i + 1}">${FACS.map(v => `<option value="${v}"${(+C().seas[i + 1] || 1) === v ? ' selected' : ''}>${fx(v)}</option>`).join('')}</select></label>`
  ).join('');
  openSheet2(`<h3>Plan an dein Tempo anpassen</h3>
  <div class="seg" id="rpmode"><button type="button" class="chip" data-pm="meas">Gemessen</button><button type="button" class="chip" data-pm="own">Eigener Wert</button><button type="button" class="chip" data-pm="goal">Zieldatum</button></div>
  <div data-pane="meas">
    <label class="f" for="rpw">Tempo messen über</label>
    <select id="rpw" class="sel">${Array.from({length: 12}, (_, i) => `<option value="${i + 1}">die letzten ${i + 1} Monat${i ? 'e' : ''}</option>`).join('')}</select>
    <label class="f" for="rpc">Korrektur: <span id="rpcv"></span></label>
    <input type="range" id="rpc" min="-20" max="20" step="5" class="rng" aria-label="Korrektur in Prozent">
  </div>
  <div data-pane="own">
    <label class="f" for="rpo">Hörzeit pro Tag: <span id="rpov"></span></label>
    <input type="range" id="rpo" min="15" max="300" step="15" class="rng" aria-label="Hörzeit pro Tag">
  </div>
  <div data-pane="goal">
    <label class="f" for="rpg">Plan fertig bis</label>
    <input type="month" id="rpg" class="sel" min="${gmin}" value="${gv}">
  </div>
  <details class="box sd"><summary>Monatsfaktoren (z. B. Ferien) <span id="rpsn" class="meta"></span></summary>
    <p class="meta">In Monaten mit ×1,5 planst du anderthalbmal so viel, mit ×0,5 halb so viel.</p>
    <div class="sg">${seas}</div></details>
  <label class="f" for="rpgap">Abstand zwischen Bänden einer Reihe</label>
  <select id="rpgap" class="sel"><option value="0">kein Abstand nötig</option><option value="1">mindestens 1 anderes Buch dazwischen</option><option value="2">mindestens 2 andere Bücher dazwischen</option></select>
  ${wishList().length ? `<label class="chk"><input type="checkbox" id="rpfill"${C().fill ? ' checked' : ''}> Lücken aus der Merkliste füllen</label><p class="meta">Hat ein Monat ab dem nächsten noch mindestens 3 Std. frei, kommt das oberste passende Buch der Merkliste dazu – unter Beachtung von Reihenfolge, Audible-Guthaben und Spotify-Kontingent.</p>` : ''}
  <div id="rpout"></div>
  <div class="acts"><button class="btn pri" id="rpgo">Übernehmen</button><button class="btn" data-close>Abbrechen</button></div>`);
  $('#rpw').value = String(C().paceWin);
  $('#rpc').value = C().corr;
  $('#rpo').value = C().perDay;
  $('#rpgap').value = String(C().gap || 0);
  rpUpdate();
}
export function rpUpdate() {
  if (!V.rp) return;
  for (const x of document.querySelectorAll('#rpmode [data-pm]'))
    x.setAttribute('aria-pressed', String(x.dataset.pm === C().pm));
  for (const x of document.querySelectorAll('[data-pane]')) x.classList.toggle('hide', x.dataset.pane !== C().pm);
  const mp = measurePace();
  $('#rpcv').textContent = (C().corr > 0 ? '+' : C().corr < 0 ? '−' : '±') + Math.abs(C().corr) + ' %';
  $('#rpov').textContent = `${hm(C().perDay)} Std. ≈ ${hrs(C().perDay * 30.44)} pro Monat`;
  const ns = Object.values(C().seas).filter(v => +v !== 1).length;
  $('#rpsn').textContent = ns ? `(${ns} gesetzt)` : '';
  const pd = paceDay(),
    p = computePlan(pd.d, {fill: !!C().fill && wishList().length > 0, skip: V.rpX});
  let head = `<p class="meta">Tempo: <b>${hm(pd.d / S.speed)} Std. pro Tag</b> ≈ ${hrs(pd.d * 30.44)} pro Monat · ${esc(pd.label)}</p>`;
  if (C().pm === 'meas' && mp.measured && C().corr)
    head += `<p class="meta">Ohne Korrektur: ${hm(mp.d / S.speed)} Std. pro Tag</p>`;
  if (C().pm === 'goal' && !pd.fail && pd.d / S.speed > 300)
    head += `<p class="meta w1">Das sind mehr als 5 Std. pro Tag.</p>`;
  if (C().pm === 'goal' && pd.fail)
    head += `<p class="meta w1">Das Ziel ist nicht erreichbar, weil feste Bücher später liegen. Gezeigt wird dein gemessenes Tempo.</p>`;
  const ch = rpChanged(),
    go = $('#rpgo');
  const ro = p.res.some((x: any, i: number) => x.b.order !== (i + 1) * 10);
  const gapNote = p.gapMiss
    ? `<p class="meta w1">Der Abstand zwischen Bänden ließ sich bei ${p.gapMiss} ${p.gapMiss === 1 ? 'Buch' : 'Büchern'} nicht einhalten – es gibt zu wenige andere Bücher. Sie stehen am Ende.</p>`
    : '';
  const fillHTML =
    C().fill && wishList().length
      ? p.fill.length || V.rpX.size
        ? `<h4>Aus der Merkliste</h4><ul class="chg fill">${p.fill.map((f: any) => `<li><label class="chk"><input type="checkbox" checked data-rpx="${esc(f.b.id)}"> <span><b>${esc(f.b.title)}</b><span class="meta">Merkliste → ${mShort(f.k)}</span></span></label></li>`).join('')}${[
            ...V.rpX
          ]
            .map(id => find(id))
            .filter(Boolean)
            .map(
              b =>
                `<li><label class="chk"><input type="checkbox" data-rpx="${esc(b.id)}"> <span><b>${esc(b.title)}</b><span class="meta">bleibt auf der Merkliste</span></span></label></li>`
            )
            .join('')}</ul>`
        : '<p class="meta">Keine Lücke ab 3 Std., in die ein Buch der Merkliste passt.</p>'
      : '';
  head += gapNote;
  if (!p.moved.length) {
    $('#rpout').innerHTML =
      head + `<div class="big2">Dein Plan passt schon</div><p>Planende: <b>${mLabel(p.endOld)}</b></p>` + fillHTML;
    go.disabled = !ch && !ro;
    go.textContent = ch ? 'Nur Tempo speichern' : 'Übernehmen';
    return;
  }
  go.disabled = false;
  go.textContent = 'Übernehmen';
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
      ? `<div class="big2">${mv.length} ${mv.length === 1 ? 'Buch verschiebt' : 'Bücher verschieben'} sich</div>
  <p>Planende: <b>${mLabel(p.endOld)}</b> → <b>${mLabel(p.endNew)}</b></p>
  <ul class="chg">${list}</ul>${mv.length > 12 ? `<p class="meta">… und ${mv.length - 12} weitere.</p>` : ''}`
      : `<div class="big2">Dein Plan passt schon</div><p>Planende: <b>${mLabel(p.endOld)}</b></p>`) +
    fillHTML +
    `
  <p class="meta">Gehörte und als „fest“ markierte Bücher bleiben. Mit ↶ kannst du alles rückgängig machen.</p>`;
}
export function rpSave() {
  rpUpdate();
}

export function renderSetPace() {
  const pd = paceDay();
  $('#pacev').textContent = `${hm(pd.d / S.speed)} Std. pro Tag ≈ ${hrs(pd.d * 30.44)} pro Monat`;
  const ns = Object.values(S.seas).filter(v => +v !== 1).length;
  $('#pacex').textContent =
    pd.label.charAt(0).toUpperCase() + pd.label.slice(1) + (ns ? ` · ${ns} Monatsfaktor${ns > 1 ? 'en' : ''}` : '');
}

export function init() {
  $('#ov2').addEventListener('click', async (e: any) => {
    if (e.target.id === 'ov2' || e.target.closest('[data-close]')) {
      if (
        rpChanged() &&
        !(await ask('Änderungen verwerfen?', 'Deine Tempo-Einstellungen wurden noch nicht übernommen.', 'Verwerfen'))
      )
        return;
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
      const q = computePlan(undefined, {fill: !!C().fill && wishList().length > 0, skip: V.rpX}),
        nd = JSON.parse(JSON.stringify(V.rpD));
      if (!q.moved.length && !rpChanged() && !q.res.some((x: any, i: number) => x.b.order !== (i + 1) * 10)) return;
      V.rp = false;
      V.rpD = null;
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
          ? `Plan angepasst: ${q.moved.length - q.fill.length} Bücher verschoben${q.fill.length ? ` · ${q.fill.length} aus der Merkliste` : ''}`
          : 'Tempo gespeichert'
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
      if (e.target.checked) V.rpX.delete(e.target.dataset.rpx);
      else V.rpX.add(e.target.dataset.rpx);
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
