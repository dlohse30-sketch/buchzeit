/* BuchZeit – beides (Etappe 23, .35): Statistik „Beides“ – Hören und Lesen als gemeinsame BuchZeit.
   Gerechnet wird in der Fachklasse Statistik (beides, monateBeides, tageBeides, zaehlen, lesezeit); hier wird gezeichnet. */
import type {Schluessel} from './lang/de.js';
import {locale, t, tn} from './sprache.js';
import type {Buchartig} from './typen.js';
import {MS, S, dayNum, esc, fdate, hm, today} from './grundlagen.js';
import {Statistik} from './statistik.js';
import {sterne} from './modell.js';

/** Seiten pro Stunde: gemessen (Lese-Timer) oder Standard; ca = geschätzt */
export function lesetempo() {
  const g = Statistik.seitenProStd(S.leseSitz || []);
  return {sph: g || Statistik.SPH_STANDARD, ca: !g};
}
const std = (min: number) => Math.round(min / 60).toLocaleString(locale());
const ca = (x: boolean) => (x ? t('bd.ca') + ' ' : '');

/** Überblick „Beides“ @param BA Bücher im Zeitraum @param stand geschaffte Menge je Buch @param fertigFmt Format-Zahlen */
export function beideUeberblick(
  BA: Buchartig[],
  stand: (b: Buchartig) => number,
  fmtZ: {druck: number; ebook: number; hoer: number},
  einfach = false
) {
  const {sph, ca: g} = lesetempo(),
    z = new Statistik(BA).beides(stand, sph);
  /* Einfach-Modus: nur der reine Überblick – Bücher, BuchZeit, Bewertung */
  if (einfach)
    return `<div class="kp">
    <div><b>${z.fertig} / ${z.alle}</b><span>${t('bd.fertig2', {h: z.fertigH, l: z.fertigL})}</span></div>
    <div><b>${ca(g)}${std(z.buchMin)} ${t('e.std')}</b><span>${t('bd.buchzeit', {h: std(z.hoerMin) + ' ' + t('e.std'), l: ca(g) + std(z.leseMin) + ' ' + t('e.std')})}</span></div>
    <div><b>${z.bewertung ? z.bewertung.toLocaleString(locale(), {maximumFractionDigits: 1}) + ' ★' : '–'}</b><span>${t('kp.bewertung')}${z.nBew ? ` ${t('kp.aus', {n: z.nBew})}` : ''}</span></div></div>`;
  return `<div class="kp">
    <div><b>${z.fertig} / ${z.alle}</b><span>${t('bd.fertig2', {h: z.fertigH, l: z.fertigL})}</span></div>
    <div><b>${ca(g)}${std(z.buchMin)} ${t('e.std')}</b><span>${t('bd.buchzeit', {h: std(z.hoerMin) + ' ' + t('e.std'), l: ca(g) + std(z.leseMin) + ' ' + t('e.std')})}</span></div>
    <div><b>${z.seiten.toLocaleString(locale())} ${t('e.s')}</b><span>${t('bd.seiten')}</span></div>
    <div><b>${z.bewertung ? z.bewertung.toLocaleString(locale(), {maximumFractionDigits: 1}) + ' ★' : '–'}</b><span>${t('kp.bewertung')}${z.nBew ? ` ${t('kp.aus', {n: z.nBew})}` : ''}</span></div>
    <div><b>${fmtZ.druck} · ${fmtZ.ebook} · ${fmtZ.hoer}</b><span>${t('bd.format')}</span></div></div>
  <p class="meta">${g ? t('bd.tempoCa', {n: Statistik.SPH_STANDARD}) : t('bd.tempoGem', {n: Math.round(sph)})}</p>`;
}

/** Verlauf „Beides“: gestapelte Monats-Säulen (Hören unten, Lesen oben) und BuchZeit pro Tag
 * @param a erster Monat (Schlüssel) @param b letzter Monat */
export function beideVerlauf(a: number, b: number, fertig: Buchartig[]) {
  const {sph, ca: g} = lesetempo(),
    M = new Statistik(S.books).monateBeides(sph),
    ks: number[] = [];
  for (let k = a; k <= b && ks.length < 36; k++) ks.push(k);
  const mx = Math.max(1, ...ks.map(k => (M[k] ? M[k].h + M[k].l : 0))),
    sum = ks.reduce((x, k) => x + (M[k] ? M[k].h + M[k].l : 0), 0),
    hd = dayNum(today()),
    von = Date.UTC(Math.floor(a / 12), a % 12, 1) / 864e5,
    bis = Math.min(hd, Date.UTC(Math.floor(b / 12), (b % 12) + 1, 0) / 864e5),
    tage = Math.max(1, Math.round(bis - von) + 1);
  const cols = ks
    .map(k => {
      const x = M[k] || {h: 0, l: 0, nH: 0, nL: 0},
        lab = `${MS[k % 12]} ${Math.floor(k / 12)}`;
      return `<div class="col" role="img" aria-label="${esc(lab)}: ${esc(t('bd.saeule', {h: hm(x.h), l: hm(x.l)}))}"><em>${x.h + x.l ? std(x.h + x.l) : ''}</em><span class="cb"><i class="ch" style="height:${(x.h / mx) * 100}%"></i><i class="chl" style="bottom:${(x.h / mx) * 100}%;height:${(x.l / mx) * 100}%"></i></span><small>${MS[k % 12]}</small></div>`;
    })
    .join('');
  return `<h2>${t('bd.verlauf')}</h2>
  <div class="cols bdc" style="--n:${ks.length}">${cols}</div>
  <div class="hml bdl"><i class="ch"></i><span>${t('h.hoeren')}</span><i class="chl"></i><span>${t('h.lesen')}</span></div>
  <p class="meta">${t('bd.proTag', {x: ca(g) + hm(sum / tage)})}</p>
  <details class="bcd"><summary><span class="bcn">${t('bd.fertigListe')}</span><span class="meta">${tn('allg.buch', fertig.length, {n: fertig.length})}</span></summary>${fertig.length ? `<ul class="dl">${fertig.map(x => `<li><span>${x.medium === 'lese' ? '📖' : '🎧'} ${esc(x.title)}${x.rating ? ' <span class="tag">' + sterne(x.rating) + '</span>' : ''}</span><small>${fdate(x.done)}</small></li>`).join('')}</ul>` : `<p class="meta">${t('stat.nichts')}</p>`}</details>`;
}

/** Verteilung „Beides“: Wochentage (BuchZeit im Schnitt) und Genres nach Zahl der Bücher
 * @param BA Bücher im Zeitraum @param tage Buchkalender (Tagesnummer → Werte) */
export function beideVerteilung(
  BA: Buchartig[],
  tage: Record<number, {h: number; s: number; sum: number}>,
  a: number,
  b: number
) {
  const von = Date.UTC(Math.floor(a / 12), a % 12, 1) / 864e5,
    bis = Math.min(dayNum(today()), Date.UTC(Math.floor(b / 12), (b % 12) + 1, 0) / 864e5),
    W = [0, 1, 2, 3, 4, 5, 6].map(i => ({i, s: 0, n: 0}));
  for (let d = von; d <= bis; d++) {
    const w = (new Date(d * 864e5).getUTCDay() + 6) % 7;
    W[w].n++;
    W[w].s += tage[d] ? tage[d].sum : 0;
  }
  const avg = W.map(x => (x.n ? x.s / x.n : 0)),
    mx = Math.max(1, ...avg),
    wk = [1, 2, 3, 4, 5, 6, 0];
  const G = new Statistik(BA.filter(x => x.status === 'done')).zaehlen(
      x => (x as Buchartig).genre || t('stat.ohneGenre')
    ),
    gm = Math.max(1, ...G.map(x => x[1]));
  return `<h2>${t('bd.wochentage')}</h2>
  <div class="cols wd" style="--n:7">${W.map((x, i) => `<div class="col" role="img" aria-label="${t(('wk.' + wk[i]) as Schluessel)}: ${hm(avg[i])}"><em>${avg[i] ? hm(avg[i]) : ''}</em><span class="cb"><i class="ch" style="height:${(avg[i] / mx) * 100}%"></i></span><small>${t(('wk.' + wk[i]) as Schluessel)}</small></div>`).join('')}</div>
  <h2>${t('bd.genres')}</h2>
  ${
    G.length
      ? G.slice(0, 12)
          .map(
            ([n, v]) =>
              `<div class="br wide"><span>${esc(n)}</span><span class="t"><i style="width:${(v / gm) * 100}%"></i></span><em>${v}</em></div>`
          )
          .join('')
      : `<p class="meta">${t('stat.nichts')}</p>`
  }`;
}
/** Zeile beim Antippen eines Tages im Buchkalender @param x Werte des Tages */
export function beideTag(x: {h: number; s: number} | undefined) {
  if (!x || (!x.h && !x.s)) return t('au.nichts');
  return [x.h ? t('bd.tagH', {x: hm(x.h)}) : '', x.s ? t('bd.tagL', {n: x.s.toLocaleString(locale())}) : '']
    .filter(Boolean)
    .join(' · ');
}
