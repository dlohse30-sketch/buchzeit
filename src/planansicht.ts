/* BuchZeit – planansicht (.45): der Reiter Plan mit Filter, Liste und Monaten (früher in ansichten.ts) */
import {anschliessen} from './anschluss.js';
import {mixText, schonHTML, QPS} from './planhelfer.js';
import {datum, locale, t, tn, zahl} from './sprache.js';
import type {Buchartig} from './typen.js';
import {Book, sterne} from './modell.js';
import {covSrc} from './cover.js';
import {isWish, qHit, wishList} from './grundlagen.js';
import {PLAN_Z} from './zustand.js';
import {Ansicht} from './ansicht.js';
import {
  $,
  MN,
  MS,
  S,
  srcVon,
  curK,
  esc,
  heardOf,
  hm,
  hrs,
  inMonth,
  issues,
  kOf,
  planOf,
  rem,
  serKey,
  store,
  sum
} from './grundlagen.js';
import {fertigAm, previewReplan, renderHint} from './tempo.js';
import {planKopf, planZusatz} from './plankopf.js';
import type {SpeedDialAktion} from './speeddial.js';
import {serStats} from './erfolge.js';
import {monthBadges} from './quellen.js';
import {erinnerungHTML} from './entdecken.js';
import {PLANF, planLeisteZeigen} from './planfilter.js';

export const match = (b: Buchartig) => PLANF.filter.passt(b as Book);
export function rowHTML(b: Buchartig) {
  const st = b.status,
    pct = b.umfang ? Math.min(100, (b.stand / b.umfang) * 100) : 0;
  const is = issues(b),
    wc = is.lvl === 2 ? 'w2' : 'w1';
  const len = is.noLen
    ? `<span class="${wc}">${t('row.laengeFehlt')}</span>`
    : is.est
      ? `<span class="${wc}">~${Book.prototype.laenge.call(b)}</span>`
      : Book.prototype.laenge.call(b);
  const stand =
    st === 'run'
      ? b.upd
        ? `<span class="${is.stale ? 'w2' : ''}">${t('row.standVom', {d: datum(b.upd, {day: 'numeric', month: 'numeric'})})}</span>`
        : `<span class="w2">${t('row.standUnbekannt')}</span>`
      : '';
  const L = b.medium === 'lese';
  const meta = [
    L ? '📖' : '',
    esc(b.author),
    L
      ? b.uebers
        ? t('row.uebersVon', {n: esc(b.uebers)})
        : ''
      : b.narrator
        ? t('row.gelesenVon', {n: esc(b.narrator)})
        : '',
    len,
    st === 'run'
      ? L
        ? b.pct && b.umfang
          ? t('row.beiPct', {p: Math.round((b.stand / b.umfang) * 100)})
          : t('row.beiSeite', {s: b.stand, n: rem(b)})
        : t('row.noch', {x: hm(rem(b))})
      : '',
    stand,
    st === 'run' && fertigAm(b) ? t('row.fertigCa', {d: fertigAm(b)}) : '',
    is.over ? `<span class="w2">${t('row.ueberfaellig')}</span>` : '',
    is.seq !== null ? `<span class="w2">${t('row.vorBand', {n: zahl(is.seq)})}</span>` : ''
  ]
    .filter(Boolean)
    .join(' · ');
  const ss = serKey(b) && serStats()[serKey(b)];
  const sc = srcVon(b);
  const tags =
    (sc
      ? `<span class="tag src-${sc[0]}"${b.owned ? ` title="${t('row.vorhanden')}" aria-label="${sc[1]}, ${t('row.vorhanden')}"` : ''}>${sc[2]}${b.owned ? ' ✓' : ''}</span>`
      : b.owned
        ? `<span class="tag">✓ ${t('row.vorhanden')}</span>`
        : '') +
    (b.round > 1 ? `<span class="tag">${t('row.mal', {n: b.round})}</span>` : '') +
    (ss && ss.total > 1 ? `<span class="tag">${t('row.reihe', {a: ss.done, b: ss.total})}</span>` : '') +
    (QPS.has(b.id) ? `<span class="tag qtag" title="${t('row.aufgabeTitel')}">🎯 ${t('row.aufgabe')}</span>` : '') +
    (b.pinned ? `<span class="tag">${t('row.fest')}</span>` : '') +
    (b.gift && !b.owned ? `<span class="tag" title="${t('row.aufWunschliste')}">🎁</span>` : '') +
    (b.src === 'spo' && b.spoT === 'album' && !b.owned ? `<span class="tag">${t('row.album')}</span>` : '') +
    (st === 'run' ? `<span class="tag">${t('row.laeuft')}</span>` : '') +
    (st === 'pause' ? `<span class="tag">${t('row.pausiert')}</span>` : '') +
    ((st === 'run' || st === 'pause') && b.trackFreitext
      ? `<span class="tag trk">📍 ${esc(b.trackFreitext)}${b.tracksGesamt ? '/' + b.tracksGesamt : ''}</span>`
      : '') +
    (st === 'dnf' ? `<span class="tag">${t('row.abgebrochen')}</span>` : '') +
    (b.rating ? '<span class="tag">' + sterne(b.rating) + '</span>' : '');
  return `<div class="row ${st}${is.lvl ? ' iss' + is.lvl : ''}" data-id="${esc(b.id)}"><button class="grip" data-grip aria-label="${t('row.verschieben')}">⋮⋮</button><button class="ck" data-ck aria-pressed="${st === 'done'}" aria-label="${st === 'done' ? t('row.wiederOffen') : L ? t('row.abhakenL') : t('row.abhakenH')}"><span>${st === 'done' ? '✓' : ''}</span></button>${S.pcov ? (covSrc(b.id) ? `<span class="cvw" data-ed aria-hidden="true"><img src="${covSrc(b.id)}" alt="" class="cv cvp" loading="lazy"></span>` : `<span class="cvw" data-ed aria-hidden="true"><span class="cv cvp cvn">${L ? '📖' : '🎧'}</span></span>`) : ''}<button class="bd" data-ed><strong>${esc(b.title)}</strong><span class="meta">${meta}${tags}</span>${st === 'run' ? `<span class="pb"><i style="width:${pct}%"></i></span>` : ''}</button>${st === 'run' ? `<button class="stb" data-stand>${t('h.standb')}</button>` : ''}</div>`;
}
/** Monat mit beiden Medien: kompakte Zwischenüberschriften „🎧 Hörbücher · 3 · noch 23 Std.“ / „📖 Lesen · 1 · noch 352 S.“ (Etappe 19) */
export function gruppenHTML(shown: Buchartig[]) {
  const H = shown.filter(b => b.medium !== 'lese'),
    Le = shown.filter(b => b.medium === 'lese');
  if (!H.length || !Le.length) return shown.map(rowHTML).join('');
  const kopf = (ti: string, L: Buchartig[], z: string) =>
    `<div class="mg">${ti} · ${L.length}${z ? ' · ' + z : ''}</div>`;
  const rH = sum(H, rem),
    rL = sum(Le, rem);
  return (
    kopf(t('mg.hoer'), H, rH ? t('row.noch', {x: hrs(rH)}) : t('mg.fertig')) +
    H.map(rowHTML).join('') +
    kopf(t('mg.lese'), Le, rL ? t('hero.nochS', {n: Math.round(rL).toLocaleString(locale())}) : t('mg.fertig')) +
    Le.map(rowHTML).join('')
  );
}
export function renderList() {
  planLeisteZeigen();
  const el = $('#list');
  if (!S.books.some(b => !isWish(b))) {
    const busy = store.mode === 'loading';
    el.innerHTML = busy
      ? `<div class="empty"><h2>${t('leer.laden')}</h2><p>${t('leer.ladenText')}</p></div>`
      : `<div class="empty"><h2>${t('leer.titel')}</h2><p class="tagl">${t('h.planen_dranbleiben_abhaken')}</p><p>${t('leer.text')}</p><div class="acts"><button class="btn pri" id="obopen">${t('leer.los')}</button></div></div>`;
    return;
  }
  const cur = curK();
  const ks = S.books.filter(b => !isWish(b)).map(b => kOf(b));
  const first = Math.min(...ks);
  const hi = Math.max(...ks, cur);
  const filt = PLANF.filter.aktiv;
  let h = '';
  {
    const q = PLAN_Z.query.trim().toLowerCase(),
      nw = q ? wishList().filter(b => qHit(b, q)).length : 0;
    if (!filt && S.hat('entdecken')) h += erinnerungHTML();
    if (nw) h += `<button class="add qwish" id="qwish">${tn('liste.treffer', nw, {n: nw})}</button>`;
    h += schonHTML(q);
  }
  const from = filt || PLAN_Z.showPast || first >= cur ? first : cur;
  if (!filt && first < cur)
    h += `<button class="add" id="past">${PLAN_Z.showPast ? t('pl2.ausblenden') : t('pl2.anzeigen', {a: `${MS[first % 12]} ${Math.floor(first / 12)}`, b: `${MS[(cur - 1) % 12]} ${Math.floor((cur - 1) / 12)}`})}</button>`;
  const lo = from - (from % 3);
  for (let qs = lo; qs <= hi; qs += 3) {
    const y = Math.floor(qs / 12),
      qn = (qs % 12) / 3 + 1,
      key = y + '-' + qn;
    const qb = S.books.filter(b => {
      const k = kOf(b);
      return k >= qs && k < qs + 3;
    });
    if (filt && !qb.some(match)) continue;
    const P = sum(qb, planOf),
      H = sum(qb, heardOf),
      coll = !filt && S.col[key];
    h += `<div class="q"><button class="qh" data-q="${key}" aria-expanded="${!coll}"><h2>Q${qn} ${y}</h2><small>${mixText(qb, heardOf)} / ${mixText(qb, planOf)}</small><span aria-hidden="true">${coll ? '▸' : '▾'}</span></button><div class="qbar"><i style="width:${P ? (H / P) * 100 : 0}%"></i></div>`;
    if (!coll)
      for (let k = qs; k < qs + 3 && k <= hi; k++) {
        if (k < from) continue;
        const my = Math.floor(k / 12),
          mm = (k % 12) + 1,
          mb = inMonth(my, mm),
          shown = mb.filter(match);
        if (filt && !shown.length) continue;
        const R = sum(mb, rem);
        h += `<div class="m${k === cur ? ' now' : ''}" id="m-${my}-${mm}"><div class="mh"><b>${MN[mm - 1]}${k === cur ? `<span class="tag">${t('liste.aktuell')}</span>` : ''}</b><span>${
          mb.length
            ? mixText(mb, planOf) +
              ' ' +
              t('liste.geplant') +
              ' · ' +
              (R
                ? mixText(mb, rem) +
                  ' ' +
                  t('liste.offen') +
                  (S.speed !== 1 && mb.some(b => b.medium !== 'lese' && rem(b))
                    ? ` (${hrs(
                        sum(
                          mb.filter(b => b.medium !== 'lese'),
                          rem
                        ) / S.speed
                      )} ${t('liste.real')})`
                    : '')
                : t('mg.fertig'))
            : t('liste.leer')
        }</span></div>${monthBadges(k)}${gruppenHTML(shown)}${filt ? '' : `<button class="add" data-ym="${my}-${mm}">${t('liste.buchIm', {m: MN[mm - 1]})}</button>`}</div>`;
      }
    h += '</div>';
  }
  el.innerHTML = h || `<p class="meta" style="padding:20px 0">${t('liste.keine')}</p>`;
}

/** .45: der Reiter Plan als Ansicht – Filter, Medium, Suche und vergangene Monate liegen in PLAN_Z */
export class PlanAnsicht extends Ansicht {
  z = PLAN_Z;
  constructor() {
    super('plan', 'vplan');
  }
  zeichnen() {
    renderList();
  }
  kopf() {
    return planKopf();
  }
  unterKopf() {
    planZusatz();
    renderHint();
  }
  aktionen(): SpeedDialAktion[] {
    return [{id: 'umplanen', text: t('h.replanb'), symbol: 'umplanen', tun: () => previewReplan()}];
  }
}
export const PLAN = new PlanAnsicht();
anschliessen({renderList});
export function init() {
  planLeisteZeigen();
}
