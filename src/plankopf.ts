/* BuchZeit – plankopf (Etappe 53): Werte des Plans für den blauen Kopf und die Zusätze direkt darunter
   (Rückgabe-Hinweise, „Details“). */
import {locale, t, tn} from './sprache.js';
import {
  $,
  MN,
  S,
  curK,
  esc,
  expFrac,
  facK,
  fmt,
  heardOf,
  hm,
  hrs,
  isWish,
  kOf,
  planOf,
  rem,
  spT,
  store,
  sum,
  today,
  view,
  ymi
} from './grundlagen.js';
import {paceDay} from './tempo.js';
import {exportKnopf} from './exportfenster.js';
import {weekInfo} from './erfolge.js';
import {anteil} from './heroheader.js';
import type {HeroHeaderDaten} from './heroheader.js';
import type {Buchartig} from './typen.js';

/** Zahlen des gezeigten Monats. Hauptzahl in Stunden für Hörbücher; ein Monat nur mit Büchern zum Lesen zeigt Seiten */
function monat() {
  const jetzt = new Date(),
    cur = curK(),
    v = ymi(view.y, view.m),
    alle = S.books.filter(b => b.year === view.y && b.month === view.m),
    lesen = alle.filter(b => b.medium === 'lese'),
    nurLesen = lesen.length > 0 && lesen.length === alle.length,
    bs = nurLesen ? alle : alle.filter(b => b.medium !== 'lese'),
    sp = nurLesen ? 1 : S.speed,
    dim = new Date(view.y, view.m, 0).getDate(),
    seiten = (x: number) => Math.round(x) + ' ' + t('e.s');
  return {
    jetzt,
    cur,
    v,
    lesen,
    nurLesen,
    bs,
    sp,
    dim,
    P: sum(bs, planOf),
    H: sum(bs, heardOf),
    R: sum(bs, rem),
    /** Tage, auf die sich der Rest verteilt (vergangene Monate: 0) */
    tage: v === cur ? dim - jetzt.getDate() + 1 : v > cur ? dim : 0,
    genau: nurLesen ? seiten : (x: number) => fmt(x),
    rund: nurLesen ? seiten : (x: number) => hrs(x),
    /** kurz für den Hauptwert: ganze Stunden, unter einer Stunde Minuten */
    kurz: nurLesen ? seiten : (x: number) => (x < 60 ? fmt(x) : hrs(x))
  };
}
/** Hauptwert, z. B. „noch 12 Std. · 40 Min. pro Tag“ */
function hauptwert(m: ReturnType<typeof monat>) {
  if (store.mode === 'loading' && !S.books.length) return '…';
  if (!m.bs.length) return t('hero.nichts');
  if (!m.R) return t(m.nurLesen ? 'hero.allesGelesen' : 'hero.allesGehoert');
  const noch = t('kopf.noch', {x: m.kurz(m.R / m.sp)});
  return m.tage ? `${noch} · ${m.genau(Math.ceil(m.R / m.sp / m.tage))} ${t('e.proTag')}` : noch;
}
export function planKopf(): HeroHeaderDaten {
  const m = monat(),
    {bs, v, cur, R, P, H, sp, nurLesen} = m,
    Z: string[] = [];
  let unter = t('hero.inMonat'),
    marke: number | null = null;
  if (!bs.length) {
    const nx = S.books
      .filter(b => !isWish(b))
      .map(b => kOf(b))
      .filter(k => k > v)
      .sort((a, b) => a - b)[0];
    if (nx != null)
      Z.push(`<button data-go="${nx}">${t('hero.zu', {m: MN[nx % 12] + ' ' + Math.floor(nx / 12)})}</button>`);
  } else {
    const offen = bs.filter(b => rem(b) > 0).length;
    unter = R
      ? `${nurLesen ? t('hero.nochLesen') : sp !== 1 ? t('hero.nochHoerenBei', {x: spT()}) : t('hero.nochHoeren')} · ${t('hero.offen', {a: offen, n: bs.length})}`
      : t('hero.fertig', {n: bs.length});
    if (v === cur) {
      const soll = P * expFrac(cur, m.jetzt.getDate(), m.dim),
        d = H - soll,
        rueck = sum(
          S.books.filter(b => kOf(b) < cur && (b.medium === 'lese') === nurLesen),
          rem
        );
      marke = anteil(soll, P);
      if (rueck) Z.push(`<span class="pill warn">${t('hero.rueckstand', {x: m.genau(rueck / sp)})}</span>`);
      else if (R) Z.push(`<span class="pill${d < -15 ? ' warn' : ''}">${abstand(m, d)}</span>`);
      if (R) Z.push(`<span>${t(m.tage === 1 ? 'hero.tagUebrig' : 'hero.tageUebrig', {n: m.tage})}</span>`);
    } else if (v < cur && R) Z.push(`<span class="pill warn">${t('hero.vorbei')}</span>`);
  }
  return {
    ort: t('h.tab_plan'),
    titel: MN[view.m - 1] + ' ' + view.y,
    wert: hauptwert(m),
    unter,
    teil: anteil(H, P),
    marke,
    details: Z,
    blaettern: true
  };
}
const abstand = (m: ReturnType<typeof monat>, d: number) =>
  Math.abs(d) < (m.nurLesen ? 5 : 15)
    ? t('hero.imPlan')
    : t(d < 0 ? 'hero.hinter' : 'hero.vor', {x: m.genau(Math.abs(d) / m.sp)});
/** alles Weitere zum Monat: Tempo, gehört, Lesen, Jahr – steht unter „Details“ im Plan */
function weiteres() {
  const m = monat(),
    {bs, v, cur, R, P, H, sp, nurLesen} = m,
    det: string[] = [];
  if (bs.length) {
    if (v === cur && R) {
      det.push(`<span>${abstand(m, H - P * expFrac(cur, m.jetzt.getDate(), m.dim))}</span>`);
      if (!nurLesen)
        try {
          const pd = paceDay().d * facK(cur),
            kann = pd * m.tage,
            fehlt = R - kann;
          det.push(
            `<span class="tp">${t('hero.tempo', {p: hm(pd / sp), x: hrs(kann / sp)})}${fehlt > 30 ? t('hero.fehlen', {x: hrs(fehlt / sp)}) : t('hero.reicht')}.</span>`
          );
        } catch (e) {}
    }
    det.push(
      `<span class="tp">${t(nurLesen ? 'hero.vonGelesen' : 'hero.vonGehoert', {a: m.rund(H), b: m.rund(P)})}</span>`
    );
  }
  /* zweite Spur: Bücher zum Lesen neben Hörbüchern */
  if (m.lesen.length && !nurLesen) {
    const PL = sum(m.lesen, planOf),
      HL = sum(m.lesen, heardOf),
      RL = sum(m.lesen, rem);
    det.push(
      `<span class="tp lspur">${t('hero.lesen', {a: HL, b: PL})}${RL ? ` · ${t('hero.nochS', {n: RL})}${m.tage ? ` · ${t('hero.sProTag', {n: Math.ceil(RL / m.tage)})}` : ''}` : ` · ${t('hero.allesGelesenK')}`}</span>`
    );
  }
  if (v === cur && S.books.length)
    try {
      const y = m.jetzt.getFullYear(),
        yb = S.books.filter(b => b.status === 'done' && b.done.startsWith(y + '')),
        ybL = yb.filter(b => b.medium === 'lese'),
        re = yb.filter(b => b.reOf).length,
        w = weekInfo();
      det.push(
        `<span class="tp">${y}: ${t('hero.jahrBuecher', {n: yb.length})}${re ? ` ${t('hero.davonErneut', {n: re})}` : ''} · ${hrs(sum(yb, (b: Buchartig) => (b.medium === 'lese' ? 0 : b.umfang)))}${ybL.length ? ` · ${t('hero.sGelesen', {n: sum(ybL, b => b.umfang).toLocaleString(locale())})}` : ''}${w.has ? ` · ${t(w.streak === 1 ? 'hero.woche' : 'hero.wochen', {n: w.streak})}` : ''}</span>`
      );
    } catch (e) {}
  return det;
}
/** Rückgabe-Hinweise für geliehene Bücher (bis 3 Tage vorher, 14 Tage danach) */
export function rueckHinweise(): string[] {
  const td = today(),
    T = (x: string) =>
      Math.round(
        (Date.UTC(+x.slice(0, 4), +x.slice(5, 7) - 1, +x.slice(8, 10)) -
          Date.UTC(+td.slice(0, 4), +td.slice(5, 7) - 1, +td.slice(8, 10))) /
          864e5
      );
  return S.books
    .filter(
      b =>
        b.medium === 'lese' &&
        b.rueck &&
        b.status !== 'dnf' &&
        !(b.status === 'done' && b.done && b.done < td && T(b.rueck) < -14)
    )
    .map(b => ({b, n: T(b.rueck)}))
    .filter(x => x.n <= 3 && x.n >= -14)
    .sort((a, b) => a.n - b.n)
    .map(({b, n}) =>
      n < 0
        ? t('rueck.ueber', {t: b.title})
        : n === 0
          ? t('rueck.heute', {t: b.title})
          : tn('rueck.in', n, {n, t: b.title})
    );
}
/** Zusätze unter dem Kopf im Plan */
export function planZusatz() {
  const hinweise = rueckHinweise(),
    det = weiteres();
  if (S.books.some(b => b.year === view.y && b.month === view.m))
    det.push(exportKnopf('plan', ymi(view.y, view.m), undefined, 'beide', 'btn sm'));
  $('#pace2').innerHTML = det.join('');
  $('#hdet').classList.toggle('hide', !det.length);
  const w = $('#rueckw');
  w.innerHTML = hinweise.map(h => `<span class="pill warn">${esc(h)}</span>`).join('');
  w.classList.toggle('hide', !hinweise.length);
}
