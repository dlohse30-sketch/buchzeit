/* BuchZeit – planansicht (.45): der Reiter Plan mit Filter, Liste und Monaten (früher in ansichten.ts) */
import {mixText, schonHTML, QPS} from './planhelfer.js';
import {render} from './anschluss.js';
import {datum, locale, t, tn, zahl} from './sprache.js';
import type {Schluessel} from './lang/de.js';
import type {Buchartig} from './typen.js';
import {Book, sterne} from './modell.js';
import {covSrc} from './cover.js';
import {isWish, qHit, wishList} from './grundlagen.js';
import {PLAN_Z} from './zustand.js';
import {Ansicht} from './ansicht.js';
import {
  $,
  FI,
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
import {alleTags} from './buchextras.js';

export function match(b: Buchartig) {
  const q = PLAN_Z.query.trim().toLowerCase();
  if (PLAN_Z.medF && PLAN_Z.medF !== 'all' && (b.medium === 'lese' ? 'lese' : 'hoer') !== PLAN_Z.medF) return false;
  const f =
    PLAN_Z.filter === 'all' ||
    (PLAN_Z.filter === 'owned'
      ? b.owned
      : PLAN_Z.filter === 'chk'
        ? issues(b).lvl > 0
        : PLAN_Z.filter === 'aud' || PLAN_Z.filter === 'spo' || PLAN_Z.filter === 'ku'
          ? b.src === PLAN_Z.filter
          : PLAN_Z.filter.startsWith('tag:')
            ? (b.tags || []).some((x: string) => x.toLowerCase() === PLAN_Z.filter.slice(4).toLowerCase())
            : b.status === PLAN_Z.filter);
  return f && qHit(b, q);
}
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
/* Etappe 21: Filter über dem Plan eingeklappt; offen, solange einer aktiv ist; Zahl am Knopf */
export function fltZeigen(auf?: boolean) {
  const p = $('#fltp'),
    b = $('#fltb'),
    n = $('#fltn');
  if (!p || !b) return;
  const aktiv = (PLAN_Z.filter && PLAN_Z.filter !== 'all' ? 1 : 0) + (PLAN_Z.medF && PLAN_Z.medF !== 'all' ? 1 : 0);
  if (auf !== undefined) PLAN_Z.filterOffen = auf;
  const offen = !!PLAN_Z.filterOffen || aktiv > 0;
  p.classList.toggle('hide', !offen);
  b.setAttribute('aria-expanded', String(offen));
  b.classList.toggle('on', aktiv > 0);
  n.textContent = aktiv ? String(aktiv) : '';
  n.classList.toggle('hide', !aktiv);
}
export function renderList() {
  chipsZeigen();
  fltZeigen();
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
  {
    const n = S.books.filter(b => !isWish(b) && issues(b).lvl > 0).length,
      c = document.querySelector('#chips [data-f="chk"]');
    if (c) c.textContent = n ? `${t('chip.pruefen')} ${n}` : t('chip.pruefen');
  }
  const filt = PLAN_Z.filter !== 'all' || !!PLAN_Z.query.trim();
  let h = '';
  {
    const q = PLAN_Z.query.trim().toLowerCase(),
      nw = q ? wishList().filter(b => qHit(b, q)).length : 0;
    if (!q && PLAN_Z.filter === 'all' && S.hat('entdecken')) h += erinnerungHTML();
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

/* ---------- Statistik ---------- */
/* Filter-Chips über dem Plan (bei Sprachwechsel neu) */
export function chipsZeigen() {
  /* Etappe 22 (.34): „Kindle Unlimited“ und eigene Tags nur, wenn es sie gibt – und nicht im einfachen Modus */
  /* .36: Grundfilter immer; „Prüfen“, Pausiert, Vorhanden, Abgebrochen = Profi-Planung; Audible/Spotify und
     Kindle Unlimited = Abos; eigene Tags = Buch-Details */
  const zeigt = (k: string) =>
    ['all', 'open', 'run', 'done'].includes(k) || (['aud', 'spo'].includes(k) ? S.hat('abos') : S.hat('profi'));
  const extra: [string, string][] = [
    ...(S.hat('abos') && S.books.some(b => b.src === 'ku') ? [['ku', t('fi.ku')] as [string, string]] : []),
    ...(S.hat('details') ? alleTags().map(x => ['tag:' + x, '🏷 ' + x] as [string, string]) : [])
  ];
  $('#chips').innerHTML = [...FI.filter(([k]) => zeigt(k)).map(([k, l]) => [k, t(l as Schluessel)]), ...extra]
    .map(([k, l]) => `<button class="chip" data-f="${esc(k)}" aria-pressed="${k === PLAN_Z.filter}">${esc(l)}</button>`)
    .join('');
}
/* Filter Alle / Hören / Lesen: nur sichtbar, wenn es Bücher zum Lesen gibt */
export function medFilterZeigen() {
  const da = S.books.some(b => b.medium === 'lese');
  if (!da && PLAN_Z.medF !== 'all') PLAN_Z.medF = 'all';
  const el = $('#medf');
  if (!el) return;
  el.classList.toggle('hide', !da);
  for (const x of el.querySelectorAll('[data-mf]'))
    x.setAttribute('aria-pressed', String(x.dataset.mf === PLAN_Z.medF));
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
  /** Filterleiste und Medium-Wahl (liegen über der Liste) */
  binden() {
    const neu = !this._gebunden;
    super.binden();
    if (!neu) return;
    $('#fltb').addEventListener('click', () =>
      fltZeigen(!(this.z.filterOffen || $('#fltb').getAttribute('aria-expanded') === 'true'))
    );
    $('#medf').addEventListener('click', (e: MouseEvent) => {
      const c = (e.target as HTMLElement).closest('[data-mf]') as HTMLElement | null;
      if (!c) return;
      this.z.medF = c.dataset.mf as string;
      render();
    });
  }
}
export const PLAN = new PlanAnsicht();
export function init() {
  chipsZeigen();
}
