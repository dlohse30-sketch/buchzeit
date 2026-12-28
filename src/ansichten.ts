import {leseKnopf} from './lesetagebuch.js';
import type {Buchartig} from './typen.js';
/* BuchZeit – ansichten */
import {Book} from './modell.js';
import {covOf} from './cover.js';
import {hlHTML, tempoHTML, wdHTML} from './verlauf.js';
import {MerklisteAnsicht} from './merkliste.js';
import {expFrac, isWish, qHit, simple, wishList} from './grundlagen.js';
import {V} from './zustand.js';
import {ANSICHTEN, FunktionsAnsicht, aktiveAnsicht, anmelden} from './ansicht.js';
import {
  $,
  FI,
  MN,
  MS,
  S,
  SRC,
  srcVon,
  T,
  curK,
  esc,
  facK,
  fdate,
  fmt,
  heardOf,
  hm,
  hrs,
  inMonth,
  issues,
  kOf,
  planOf,
  rem,
  serKey,
  spT,
  srcName,
  store,
  sum,
  today,
  undoStack,
  view,
  ymi
} from './grundlagen.js';
import {migrateSrc, saveLocal} from './speichern.js';
import {setTab} from './bearbeiten.js';
import {fertigAm, paceDay, renderHint, renderSetPace} from './tempo.js';
import {achHTML, maybeRecap, serStats, weekInfo} from './erfolge.js';
import {genreBars, heatHTML, keyBars} from './auswertung.js';
import {credSum, monthBadges, srcSetHTML} from './quellen.js';
import {ReihenAnsicht, narHTML, renderNext} from './reihen.js';
import {ErfolgeAnsicht, qMedZeigen, renderAchTeaser} from './spiel.js';
import {erinZeigen, spiegeln} from './erinnerung.js';
import {ausgabenHTML} from './ausgaben.js';
import {einstellungenZeigen} from './einstellungen.js';
import {uiRender} from './einfach.js';
import {pauseText, qPlanSet} from './aufgaben.js';
import {DRV, driveLine} from './drive.js';
/* ---------- Kopfbereich ---------- */
/* Ausgewählte Säule im Diagramm „geplant / gehört“: Werte als Text statt nur als Höhe */
export let colSel: number = null;
export function setColSel(k: number) {
  colSel = colSel === k ? null : k;
}
export function colInfo(c: any, step: number) {
  const h = c.h / 60,
    p = c.p / 60,
    pc = p ? ` (${Math.round((c.h / c.p) * 100)} %)` : '';
  const name = step === 1 ? MN[c.k % 12] + ' ' + Math.floor(c.k / 12) : c.lab.replace(/ (\d\d)$/, ' 20$1');
  return `<b>${name}:</b> ${hm(c.h)} von ${hm(c.p)} Std. gehört${pc}${h > p + 0.05 ? ' – mehr als geplant' : ''} <button class="lnk" data-ym="${c.k}">Im Plan zeigen ›</button>`;
}

/** Leihfristen: Hinweis ab 3 Tagen vor der Rückgabe (und überfällig) */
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
        ? `Rückgabe überfällig: „${b.title}“`
        : n === 0
          ? `Heute zurückgeben: „${b.title}“`
          : `Rückgabe in ${n} ${n === 1 ? 'Tag' : 'Tagen'}: „${b.title}“`
    );
}
/** Menge einer Bücherliste: Stunden (Hören) und Seiten (Lesen) getrennt, z. B. „12 Std. + 340 S.“ */
export function mixText(L: Buchartig[], f: (b: Buchartig) => number) {
  const h = sum(
      L.filter(b => b.medium !== 'lese'),
      f
    ),
    p = sum(
      L.filter(b => b.medium === 'lese'),
      f
    );
  return p
    ? h || !L.some(b => b.medium !== 'lese')
      ? (h ? hrs(h) + ' + ' : '') + Math.round(p).toLocaleString('de-DE') + ' S.'
      : Math.round(p) + ' S.'
    : hrs(h);
}
/** „Habe ich das schon?“: kurze Übersicht über alle Treffer (auch fertige, abgebrochene, Merkliste) */
export function schonHTML(q: string, isbn = '') {
  q = String(q || '')
    .trim()
    .toLowerCase();
  if (!q || q.length < 3) return '';
  const T = S.books.filter(b => !b.reOf && (qHit(b, q) || (isbn && b.isbn === isbn)));
  if (!T.length) return '';
  const zeile = (b: Buchartig) => {
    const w = b.medium === 'lese' ? 'gelesen' : 'gehört',
      re = S.books.filter(x => x.reOf === b.id && x.status === 'done').length,
      st =
        b.status === 'done'
          ? `schon ${w}${b.done ? ' am ' + fdate(b.done) : ''}${re ? ` (und ${re}× erneut)` : ''}`
          : b.status === 'dnf'
            ? 'abgebrochen'
            : isWish(b)
              ? 'auf der Merkliste'
              : b.status === 'run'
                ? `läuft gerade (${MN[b.month - 1]} ${b.year})`
                : `steht im Plan: ${MN[b.month - 1]} ${b.year}`;
    return `<li><b>${b.medium === 'lese' ? '📖' : '🎧'} ${esc(b.title)}</b>${b.author ? ` <small>${esc(b.author)}</small>` : ''} – ${st}</li>`;
  };
  return `<div class="box schon"><b>Habe ich das schon?</b><ul class="dl">${T.slice(0, 6).map(zeile).join('')}</ul>${T.length > 6 ? `<p class="meta">und ${T.length - 6} weitere</p>` : ''}</div>`;
}
export function renderHero() {
  const t = new Date(),
    cur = curK(),
    v = ymi(view.y, view.m);
  let sp = S.speed;
  $('#mname').textContent = MN[view.m - 1] + ' ' + view.y;
  const alle = S.books.filter(b => b.year === view.y && b.month === view.m),
    bsL = alle.filter(b => b.medium === 'lese'),
    /* Hauptzahlen in Stunden für Hörbücher; ein Monat nur mit Büchern zum Lesen zeigt Seiten */
    nurLesen = bsL.length > 0 && bsL.length === alle.length,
    bs = nurLesen ? alle : alle.filter(b => b.medium !== 'lese'),
    F = nurLesen ? (x: number) => Math.round(x) + ' S.' : (x: number) => fmt(x),
    Fh = nurLesen ? (x: number) => Math.round(x) + ' S.' : (x: number) => hrs(x);
  if (nurLesen) sp = 1;
  const P = sum(bs, planOf),
    H = sum(bs, heardOf),
    R = sum(bs, rem),
    dim = new Date(view.y, view.m, 0).getDate();
  const pace = [];
  let sub;
  $('#rem').textContent =
    store.mode === 'loading' && !S.books.length
      ? '…'
      : !bs.length
        ? 'Nichts geplant'
        : R
          ? nurLesen
            ? F(R)
            : fmt(R / sp)
          : nurLesen
            ? 'Alles gelesen'
            : 'Alles gehört';
  if (!bs.length) {
    const nx = S.books
      .filter(b => !isWish(b))
      .map(b => kOf(b))
      .filter(k => k > v)
      .sort((a, b) => a - b)[0];
    sub = 'in diesem Monat';
    if (nx != null) pace.push(`<button data-go="${nx}">Zu ${MN[nx % 12]} ${Math.floor(nx / 12)}</button>`);
  } else {
    const open = bs.filter(b => rem(b) > 0).length;
    sub = R
      ? `${nurLesen ? 'noch zu lesen' : `noch zu hören${sp !== 1 ? ' bei ' + spT() : ''}`} · ${open} von ${bs.length} Büchern offen`
      : `${bs.length} von ${bs.length} Büchern abgeschlossen`;
  }
  $('#remsub').textContent = sub;
  $('#tfill').style.width = (P ? Math.min(100, (H / P) * 100) : 0) + '%';
  const mk2 = $('#tmark');
  mk2.classList.add('hide');
  const det = [];
  if (bs.length) {
    if (v === cur) {
      const day = t.getDate(),
        left = dim - day + 1,
        exp = P * expFrac(cur, day, dim),
        d = H - exp;
      mk2.style.left = `calc(${(exp / P) * 100}% - 1px)`;
      mk2.classList.remove('hide');
      const back = sum(
        S.books.filter(b => kOf(b) < cur && (b.medium === 'lese') === nurLesen),
        rem
      );
      if (R)
        pace.push(
          `<span class="pill">${F(R / sp / left)} pro Tag</span><span>${left} ${left === 1 ? 'Tag' : 'Tage'} übrig</span>`
        );
      const diff =
        Math.abs(d) < (nurLesen ? 5 : 15)
          ? 'genau im Plan'
          : `${F(Math.abs(d) / sp)} ${d < 0 ? 'hinter dem' : 'vor dem'} Plan`;
      if (back) {
        pace.push(`<span class="pill warn">Rückstand aus Vormonaten: ${F(back / sp)}</span>`);
        if (R) det.push(`<span>${diff}</span>`);
      } else if (R) pace.push(`<span class="pill${d < -15 ? ' warn' : ''}">${diff}</span>`);
      if (!nurLesen)
        try {
          const pd = paceDay().d * facK(cur),
            can = pd * left;
          if (R) {
            const gap = R - can;
            det.push(
              `<span class="tp">Dein Tempo (${hm(pd / sp)} Std./Tag) schafft bis Monatsende ca. ${hrs(can / sp)}${gap > 30 ? ` – es fehlen ca. ${hrs(gap / sp)}` : ' – das reicht'}.</span>`
            );
          }
        } catch (e) {}
    } else if (v > cur && R) pace.push(`<span class="pill">${F(R / sp / dim)} pro Tag</span>`);
    else if (v < cur && R) pace.push('<span class="pill warn">Monat vorbei, noch offen</span>');
    det.push(`<span class="tp">${Fh(H)} von ${Fh(P)} ${nurLesen ? 'gelesen' : 'gehört'}</span>`);
  }
  /* zweite Spur: Bücher zum Lesen neben Hörbüchern */
  if (bsL.length && !nurLesen) {
    const PL = sum(bsL, planOf),
      HL = sum(bsL, heardOf),
      RL = sum(bsL, rem),
      tageRest = v === cur ? dim - t.getDate() + 1 : v > cur ? dim : 0;
    det.push(
      `<span class="tp lspur">📖 Lesen: ${HL} von ${PL} S.${RL ? ` · noch ${RL} S.${tageRest ? ` · ${Math.ceil(RL / tageRest)} S. pro Tag` : ''}` : ' · alles gelesen'}</span>`
    );
  }
  if (v === cur && S.books.length) {
    try {
      const y = t.getFullYear(),
        yb = S.books.filter(b => b.status === 'done' && b.done.startsWith(y + '')),
        ybL = yb.filter(b => b.medium === 'lese'),
        w = weekInfo();
      det.push(
        `<span class="tp">${y}: ${yb.length} Bücher${yb.filter(b => b.reOf).length ? ` (davon ${yb.filter(b => b.reOf).length} erneut)` : ''} · ${hrs(sum(yb, b => (b.medium === 'lese' ? 0 : b.umfang)))}${ybL.length ? ` · ${sum(ybL, b => b.umfang).toLocaleString('de-DE')} S. gelesen` : ''}${w.has ? ` · ${w.streak} ${w.streak === 1 ? 'Woche' : 'Wochen'} auf Kurs` : ''}</span>`
      );
    } catch (e) {}
  }
  if (v === cur) for (const h of rueckHinweise()) pace.push(`<span class="pill warn">${esc(h)}</span>`);
  $('#pace2').innerHTML = det.join('');
  $('#hdet').classList.toggle('hide', !det.length);
  $('#pace').innerHTML = pace.join('');
  renderHint();
}

/* ---------- Liste ---------- */

export function match(b: Buchartig) {
  const q = V.query.trim().toLowerCase();
  if (V.medF && V.medF !== 'all' && (b.medium === 'lese' ? 'lese' : 'hoer') !== V.medF) return false;
  const f =
    V.filter === 'all' ||
    (V.filter === 'owned'
      ? b.owned
      : V.filter === 'chk'
        ? issues(b).lvl > 0
        : V.filter === 'aud' || V.filter === 'spo'
          ? b.src === V.filter
          : b.status === V.filter);
  return f && qHit(b, q);
}
export function rowHTML(b: Buchartig) {
  const st = b.status,
    pct = b.umfang ? Math.min(100, (b.stand / b.umfang) * 100) : 0;
  const is = issues(b),
    wc = is.lvl === 2 ? 'w2' : 'w1';
  const len = is.noLen
    ? `<span class="${wc}">Länge fehlt</span>`
    : is.est
      ? `<span class="${wc}">~${Book.prototype.laenge.call(b)}</span>`
      : Book.prototype.laenge.call(b);
  const stand =
    st === 'run'
      ? b.upd
        ? `<span class="${is.stale ? 'w2' : ''}">Stand vom ${fdate(b.upd).slice(0, 6)}</span>`
        : '<span class="w2">Stand unbekannt</span>'
      : '';
  const L = b.medium === 'lese';
  const meta = [
    L ? '📖' : '',
    esc(b.author),
    L ? (b.uebers ? 'übersetzt von ' + esc(b.uebers) : '') : b.narrator ? 'gelesen von ' + esc(b.narrator) : '',
    len,
    st === 'run'
      ? L
        ? b.pct && b.umfang
          ? `bei ${Math.round((b.stand / b.umfang) * 100)} %`
          : `bei Seite ${b.stand}, noch ${rem(b)} S.`
        : 'noch ' + hm(rem(b))
      : '',
    stand,
    st === 'run' && fertigAm(b) ? `fertig ca. ${fertigAm(b)}` : '',
    is.over ? '<span class="w2">überfällig</span>' : '',
    is.seq !== null ? `<span class="w2">vor Band ${String(is.seq).replace('.', ',')} geplant</span>` : ''
  ]
    .filter(Boolean)
    .join(' · ');
  const ss = serKey(b) && serStats()[serKey(b)];
  const sc = srcVon(b);
  const tags =
    (sc
      ? `<span class="tag src-${sc[0]}"${b.owned ? ` title="vorhanden" aria-label="${sc[1]}, vorhanden"` : ''}>${sc[2]}${b.owned ? ' ✓' : ''}</span>`
      : b.owned
        ? '<span class="tag">✓ vorhanden</span>'
        : '') +
    (b.round > 1 ? `<span class="tag">${b.round}. Mal</span>` : '') +
    (ss && ss.total > 1 ? `<span class="tag">Reihe ${ss.done}/${ss.total}</span>` : '') +
    (QPS.has(b.id)
      ? '<span class="tag qtag" title="gehört zur Monatsaufgabe „Monatsplan schaffen“">🎯 Aufgabe</span>'
      : '') +
    (b.pinned ? '<span class="tag">fest</span>' : '') +
    (b.gift && !b.owned ? '<span class="tag" title="auf der Wunschliste">🎁</span>' : '') +
    (b.src === 'spo' && b.spoT === 'album' && !b.owned ? '<span class="tag">Album</span>' : '') +
    (st === 'run' ? '<span class="tag">läuft</span>' : '') +
    (st === 'pause' ? '<span class="tag">pausiert</span>' : '') +
    (st === 'dnf' ? '<span class="tag">abgebrochen</span>' : '') +
    (b.rating ? '<span class="tag">' + '★'.repeat(b.rating) + '</span>' : '');
  return `<div class="row ${st}${is.lvl ? ' iss' + is.lvl : ''}" data-id="${esc(b.id)}"><button class="grip" data-grip aria-label="Verschieben: ziehen oder Pfeiltaste hoch/runter">⋮⋮</button><button class="ck" data-ck aria-pressed="${st === 'done'}" aria-label="${st === 'done' ? 'Wieder als offen markieren' : L ? 'Als gelesen abhaken' : 'Als gehört abhaken'}"><span>${st === 'done' ? '✓' : ''}</span></button>${S.pcov ? (covOf(b.id) ? `<span class="cvw" data-ed aria-hidden="true"><img src="${covOf(b.id)}" alt="" class="cv cvp" loading="lazy"></span>` : `<span class="cvw" data-ed aria-hidden="true"><span class="cv cvp cvn">${L ? '📖' : '🎧'}</span></span>`) : ''}<button class="bd" data-ed><strong>${esc(b.title)}</strong><span class="meta">${meta}${tags}</span>${st === 'run' ? `<span class="pb"><i style="width:${pct}%"></i></span>` : ''}</button>${st === 'run' ? '<button class="stb" data-stand>Stand</button>' : ''}</div>`;
}
/** Monat mit beiden Medien: kompakte Zwischenüberschriften „🎧 Hörbücher · 3 · noch 23 Std.“ / „📖 Lesen · 1 · noch 352 S.“ (Etappe 19) */
export function gruppenHTML(shown: Buchartig[]) {
  const H = shown.filter(b => b.medium !== 'lese'),
    Le = shown.filter(b => b.medium === 'lese');
  if (!H.length || !Le.length) return shown.map(rowHTML).join('');
  const kopf = (t: string, L: Buchartig[], z: string) =>
    `<div class="mg">${t} · ${L.length}${z ? ' · ' + z : ''}</div>`;
  const rH = sum(H, rem),
    rL = sum(Le, rem);
  return (
    kopf('🎧 Hörbücher', H, rH ? 'noch ' + hrs(rH) : 'fertig') +
    H.map(rowHTML).join('') +
    kopf('📖 Lesen', Le, rL ? `noch ${Math.round(rL).toLocaleString('de-DE')} S.` : 'fertig') +
    Le.map(rowHTML).join('')
  );
}
export function renderList() {
  const el = $('#list');
  if (!S.books.some(b => !isWish(b))) {
    const busy = store.mode === 'loading';
    el.innerHTML = busy
      ? `<div class="empty"><h2>Wird geladen …</h2><p>Dein gespeicherter Stand wird abgerufen.</p></div>`
      : `<div class="empty"><h2>Deine BuchZeit</h2><p class="tagl">Planen – Dranbleiben – Abhaken</p><p>Hier planst du deine Hörbücher nach Monaten, hakst sie ab und siehst, wie viel du noch hören musst. Dein Plan ist privat – niemand sonst sieht ihn.</p><div class="acts"><button class="btn pri" id="obopen">Jetzt einrichten</button></div></div>`;
    return;
  }
  const cur = curK();
  const ks = S.books.filter(b => !isWish(b)).map(b => kOf(b));
  const first = Math.min(...ks);
  const hi = Math.max(...ks, cur);
  {
    const n = S.books.filter(b => !isWish(b) && issues(b).lvl > 0).length,
      c = document.querySelector('#chips [data-f="chk"]');
    if (c) c.textContent = n ? `Prüfen ${n}` : 'Prüfen';
  }
  const filt = V.filter !== 'all' || !!V.query.trim();
  let h = '';
  {
    const q = V.query.trim().toLowerCase(),
      nw = q ? wishList().filter(b => qHit(b, q)).length : 0;
    if (nw)
      h += `<button class="add qwish" id="qwish">${nw} ${nw === 1 ? 'Treffer' : 'Treffer'} auf der Merkliste ›</button>`;
    h += schonHTML(q);
  }
  const from = filt || V.showPast || first >= cur ? first : cur;
  if (!filt && first < cur)
    h += `<button class="add" id="past">${V.showPast ? 'Vergangene Monate ausblenden' : `Vergangene Monate anzeigen (${MS[first % 12]} ${Math.floor(first / 12)} – ${MS[(cur - 1) % 12]} ${Math.floor((cur - 1) / 12)})`}</button>`;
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
        h += `<div class="m${k === cur ? ' now' : ''}" id="m-${my}-${mm}"><div class="mh"><b>${MN[mm - 1]}${k === cur ? '<span class="tag">aktuell</span>' : ''}</b><span>${
          mb.length
            ? mixText(mb, planOf) +
              ' geplant · ' +
              (R
                ? mixText(mb, rem) +
                  ' offen' +
                  (S.speed !== 1 && mb.some(b => b.medium !== 'lese' && rem(b))
                    ? ` (${hrs(
                        sum(
                          mb.filter(b => b.medium !== 'lese'),
                          rem
                        ) / S.speed
                      )} real)`
                    : '')
                : 'fertig')
            : 'noch leer'
        }</span></div>${monthBadges(k)}${gruppenHTML(shown)}${filt ? '' : `<button class="add" data-ym="${my}-${mm}">+ Buch im ${MN[mm - 1]}</button>`}</div>`;
      }
    h += '</div>';
  }
  el.innerHTML = h || '<p class="meta" style="padding:20px 0">Keine Treffer.</p>';
}

/* ---------- Statistik ---------- */
export let sp: any;
export const MODES = [
  ['month', 'Monat'],
  ['quarter', 'Quartal'],
  ['year', 'Jahr'],
  ['all', 'Gesamt'],
  ['custom', 'Zeitraum']
];
export const ymStr = (k: number) => `${Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, '0')}`;
export const ymParse = (s: any) => {
  const m = /^(\d{4})-(\d{2})$/.exec(s || '');
  return m ? ymi(+m[1], +m[2]) : null;
};
export const mLabel = (k: number) => MS[k % 12] + ' ' + Math.floor(k / 12);
export const mShort = (k: number) => MS[k % 12] + ' ' + String(Math.floor(k / 12)).slice(2);
export function range() {
  const ks = S.books.filter(b => !isWish(b)).map(b => kOf(b)),
    mn = Math.min(...ks),
    mx = Math.max(...ks),
    k = sp.k;
  if (sp.mode === 'month') return [k, k, MN[k % 12] + ' ' + Math.floor(k / 12)];
  if (sp.mode === 'quarter') {
    const a = k - (k % 3);
    return [a, a + 2, `Q${(a % 12) / 3 + 1} ${Math.floor(a / 12)}`];
  }
  if (sp.mode === 'year') {
    const a = k - (k % 12);
    return [a, a + 11, String(Math.floor(a / 12))];
  }
  if (sp.mode === 'all') return [mn, mx, `${mLabel(mn)} – ${mLabel(mx)}`];
  let a = sp.from ?? mn,
    b = sp.to ?? mx;
  if (a > b) [a, b] = [b, a];
  return [a, b, a === b ? mLabel(a) : `${mLabel(a)} – ${mLabel(b)}`];
}
export function cmpHTML(B: Book[] | Buchartig[], Bp: Book[] | Buchartig[], pa: number, pb: number) {
  const f = (X: Buchartig[]) => {
    const d = X.filter(x => x.status === 'done'),
      r = d.filter(x => x.rating);
    return {h: sum(X, heardOf), p: sum(X, planOf), n: d.length, r: r.length ? sum(r, x => x.rating) / r.length : 0};
  };
  const c = f(B),
    p = f(Bp),
    dl = (x: number, y: number, fm: any) => {
      const d = x - y;
      return d ? `<em class="${d > 0 ? 'up' : 'dn'}">${d > 0 ? '+' : '−'}${fm(Math.abs(d))}</em>` : '<em>±0</em>';
    };
  const H = (v: number) => Math.round(v / 60) + ' Std.',
    N = (v: any) => String(v),
    R = (v: number) => v.toLocaleString('de-DE', {maximumFractionDigits: 1});
  return `<div class="cmp"><div class="cmh"><span></span><b>jetzt</b><b>${pa === pb ? mShort(pa) : mShort(pa) + '–' + mShort(pb)}</b><b>Diff.</b></div>
  <div><span>Gehört</span><b>${H(c.h)}</b><b>${H(p.h)}</b>${dl(c.h, p.h, H)}</div>
  <div><span>Geplant</span><b>${H(c.p)}</b><b>${H(p.p)}</b>${dl(c.p, p.p, H)}</div>
  <div><span>Bücher fertig</span><b>${c.n}</b><b>${p.n}</b>${dl(c.n, p.n, N)}</div>
  <div><span>Ø Bewertung</span><b>${c.r ? R(c.r) + ' ★' : '–'}</b><b>${p.r ? R(p.r) + ' ★' : '–'}</b>${c.r && p.r ? dl(c.r, p.r, R) : '<em>–</em>'}</div></div>`;
}
export let statSub = 'ov';
export const setStatSub = (k: string) => (statSub = k);
/* Statistik: welches Medium (nur wählbar, wenn es Bücher zum Lesen gibt) */
export function statMedium(): 'hoer' | 'lese' | 'beide' {
  if (!S.books.some(b => b.medium === 'lese')) return 'hoer';
  return V.statMed === 'lese' || V.statMed === 'beide' ? V.statMed : 'hoer';
}
function medStatHTML(sm: string) {
  if (!S.books.some(b => b.medium === 'lese')) return '';
  return `<div class="seg" id="smed" role="group" aria-label="Medium">${[
    ['hoer', '🎧 Hören'],
    ['lese', '📖 Lesen'],
    ['beide', 'Beides']
  ]
    .map(([k, l]) => `<button type="button" class="chip" data-smed="${k}" aria-pressed="${k === sm}">${l}</button>`)
    .join('')}</div>`;
}
/** Kacheln für „Beides“: Bücher zusammen, Stunden und Seiten getrennt, Format */
export function beideHTML(BA: Buchartig[]) {
  const fertig = BA.filter(x => x.status === 'done'),
    H = BA.filter(x => x.medium !== 'lese'),
    Le = BA.filter(x => x.medium === 'lese'),
    fmtZ = formatZahlen(fertig);
  return `<div class="kp">
    <div><b>${fertig.length} / ${BA.length}</b><span>Bücher fertig (gehört und gelesen)</span></div>
    <div><b>${Math.round(sum(H, heardOf) / 60)} Std.</b><span>gehört von ${Math.round(sum(H, planOf) / 60)} Std.</span></div>
    <div><b>${sum(Le, heardOf).toLocaleString('de-DE')} S.</b><span>gelesen von ${sum(Le, planOf).toLocaleString('de-DE')} S.</span></div>
    <div><b>${fmtZ.druck} · ${fmtZ.ebook} · ${fmtZ.hoer}</b><span>fertig: gedruckt · E-Book · Hörbuch</span></div></div>`;
}
/** fertige Bücher nach Format */
export function formatZahlen(fertig: Buchartig[]) {
  return {
    druck: fertig.filter(x => x.medium === 'lese' && x.fmt !== 'ebook').length,
    ebook: fertig.filter(x => x.medium === 'lese' && x.fmt === 'ebook').length,
    hoer: fertig.filter(x => x.medium !== 'lese').length
  };
}
export function renderStats() {
  const el = $('#vstats');
  if (!S.books.some(b => !isWish(b))) {
    el.innerHTML = '<p class="meta" style="padding:24px 0">Noch keine Bücher im Plan.</p>';
    return;
  }
  const tabs = [
    ['ov', 'Überblick'],
    ['ver', 'Verlauf'],
    ['vt', 'Verteilung'],
    ['hl', 'Highlights']
  ];
  const few = simple() && !V.statAll;
  if (few && !['ov', 'hl'].includes(statSub)) statSub = 'ov';
  const tabHTML = `<div class="asub" role="tablist">${tabs
    .filter(([k]) => !few || k === 'ov' || k === 'hl')
    .map(
      ([k, t]) =>
        `<button role="tab" aria-selected="${statSub === k}" class="${statSub === k ? 'on' : ''}" data-ssub="${k}">${t}</button>`
    )
    .join('')}${few ? '<button type="button" class="lnk smore" data-sall>Mehr Auswertungen</button>' : ''}</div>`;
  if (statSub === 'hl') {
    el.innerHTML = tabHTML + hlHTML();
    return;
  }
  const [a, b, label] = range(),
    m = sp.mode;
  let ctl = `<div class="chips" id="smode">${MODES.map(([k, l]) => `<button class="chip" data-sm="${k}" aria-pressed="${k === m}">${l}</button>`).join('')}</div>`;
  if (m === 'month' || m === 'quarter' || m === 'year')
    ctl += `<div class="snav"><button class="ib2" data-step="-1" aria-label="Zurück">‹</button><b>${esc(label)}</b><button class="ib2" data-step="1" aria-label="Weiter">›</button></div>`;
  else if (m === 'custom')
    ctl += `<div class="g2 snav2"><label>Von<input type="month" id="sfrom" value="${ymStr(a)}"></label><label>Bis<input type="month" id="sto" value="${ymStr(b)}"></label></div>`;
  else ctl += `<div class="snav"><b>${esc(label)}</b></div>`;
  if (m !== 'all')
    ctl += `<label class="chk"><input type="checkbox" id="scmp"${sp.cmp ? ' checked' : ''}> Mit vorherigem Zeitraum vergleichen</label>`;
  /* Medium (Etappe 14b): Hören, Lesen oder beides – Minuten und Seiten werden nie zusammengezählt */
  const SM = statMedium(),
    L = SM === 'lese',
    passt = (x: Buchartig) => (SM === 'lese' ? x.medium === 'lese' : x.medium !== 'lese'),
    imZeitraum = (x: Buchartig) => {
      const k = kOf(x);
      return k >= a && k <= b && !isWish(x);
    },
    BA = S.books.filter(imZeitraum),
    /* „Beides“: Kacheln über alle Bücher, Diagramme und Listen über die Hörbücher */
    B = BA.filter(passt),
    Z = (x: number) => (L ? `${Math.round(x).toLocaleString('de-DE')} S.` : `${Math.round(x / 60)} Std.`),
    ZF = (x: number) => (L ? `${Math.round(x).toLocaleString('de-DE')} Seiten` : fmt(x)),
    spd = L ? 1 : S.speed;
  ctl = medStatHTML(SM) + ctl;
  const pa = a - (b - a + 1),
    pb = a - 1,
    Bp =
      sp.cmp && m !== 'all'
        ? S.books.filter(x => {
            const k = kOf(x);
            return k >= pa && k <= pb && !isWish(x) && passt(x);
          })
        : null;
  if (!B.length && !(SM === 'beide' && BA.length)) {
    el.innerHTML = ctl + tabHTML + '<p class="meta" style="padding:20px 0">Keine Bücher in diesem Zeitraum.</p>';
    return;
  }
  const P = sum(B, planOf),
    H = sum(B, heardOf),
    R = P - H,
    done = B.filter(x => x.status === 'done'),
    dnf = B.filter(x => x.status === 'dnf').length;
  const rated = done.filter(x => x.rating),
    avg = rated.length ? sum(rated, x => x.rating) / rated.length : 0;
  const start = new Date(Math.floor(a / 12), a % 12, 1),
    end = new Date(Math.floor(b / 12), (b % 12) + 1, 0),
    t = new Date();
  const td = new Date(t.getFullYear(), t.getMonth(), t.getDate()),
    day = 864e5;
  let fc;
  if (!R) fc = `In diesem Zeitraum ist alles ${L ? 'gelesen' : 'gehört'}.`;
  else if (td < start) {
    const days = Math.round((+end - +start) / day) + 1;
    fc = `Der Zeitraum beginnt am ${start.toLocaleDateString('de-DE')}. Dafür brauchst du im Schnitt ${ZF(P / spd / days)} pro Tag.`;
  } else if (td > end) fc = `Der Zeitraum ist vorbei. Offen geblieben sind ${ZF(R / spd)}.`;
  else {
    const gone = Math.round((+td - +start) / day) + 1,
      left = Math.round((+end - +td) / day) + 1,
      pace = H / gone,
      need = R / spd / left;
    let x = `Bis zum ${end.toLocaleDateString('de-DE')} brauchst du noch ${ZF(need)} pro Tag.`;
    if (pace > 0) {
      const fin = new Date(td.getTime() + (R / pace) * day);
      x += ` Bei deinem bisherigen Tempo von ${ZF(pace / spd)} pro Tag wärst du am ${fin.toLocaleDateString('de-DE')} fertig, ${fin <= end ? 'also rechtzeitig' : 'also zu spät'}.`;
    }
    fc = x;
  }
  const span = b - a + 1;
  let rows = '',
    rt;
  if (span === 1) {
    rt = 'Bücher';
    rows = B.slice()
      .sort((x, y) => x.order - y.order)
      .map(x => {
        const h = heardOf(x),
          p = x.umfang || 1;
        return `<button class="br wide" data-bid="${esc(x.id)}"><span>${esc(x.title)}</span><span class="t"><i style="width:${Math.min(100, (h / p) * 100)}%"></i></span><em>${L ? `${h} / ${x.umfang} S.` : `${hm(h)} / ${hm(x.umfang)}`}</em></button>`;
      })
      .join('');
  } else {
    const step = span <= 24 ? 1 : 3;
    rt = step === 1 ? 'Monate' : 'Quartale';
    const cols = [];
    for (let k = a - (step === 3 ? a % 3 : 0); k <= b; k += step) {
      const qb = B.filter(x => {
        const kk = kOf(x);
        return kk >= k && kk < k + step;
      });
      if (!qb.length) continue;
      const p = sum(qb, planOf),
        h = sum(qb, heardOf);
      cols.push({
        k,
        lab:
          step === 1
            ? MS[k % 12] + (k % 12 === 0 || !cols.length ? ' ' + String(Math.floor(k / 12)).slice(2) : '')
            : `Q${(k % 12) / 3 + 1} ${String(Math.floor(k / 12)).slice(2)}`,
        p,
        h
      });
    }
    const mx = Math.max(1, ...cols.map(c => Math.max(c.p, c.h)));
    const sel = cols.find(c => c.k === colSel);
    rows = `<div class="cols" style="--n:${cols.length}">${cols.map(c => `<button class="col${c.k === colSel ? ' on' : ''}" data-colk="${c.k}" aria-pressed="${c.k === colSel}" aria-label="${c.lab}: ${Z(c.h)} von ${Z(c.p)}"><em>${L ? Math.round(c.h) : Math.round(c.h / 60)}</em><span class="cb"><i class="cp" style="height:${(c.p / mx) * 100}%"></i><i class="ch" style="height:${(c.h / mx) * 100}%"></i></span><small>${c.lab}</small></button>`).join('')}</div><p class="colsel" aria-live="polite">${sel ? colInfo(sel, step) : 'Säule antippen zeigt die genauen Werte.'}</p><p class="meta">Säule hell: geplant · dunkel: ${L ? 'gelesen (Seiten)' : 'gehört (Std.)'}</p>`;
  }
  const au: Record<string, any> = {};
  for (const x of B) {
    const n = (x.author || 'Unbekannt').replace(/\s+/g, ' ');
    au[n] = (au[n] || 0) + planOf(x);
  }
  const top = Object.entries(au)
      .sort((x, y) => y[1] - x[1])
      .slice(0, 7),
    mx = top.length ? top[0][1] : 1;
  const fin = done
    .filter(x => x.done)
    .sort((x, y) => y.done.localeCompare(x.done))
    .slice(0, 20);
  const lim = (h: string, html: string) => {
    const n = (html.match(/class="br/g) || []).length;
    return `${h}<div class="lim${n > 3 ? '' : ' all'}">${html}</div>${n > 3 ? `<button class="lnk limb">Alle ${n} anzeigen</button>` : ''}`;
  };
  const nh = narHTML(B),
    ni = nh.indexOf('</h2>') + 5,
    np = nh.lastIndexOf('<p class="meta">');
  const narS = np > ni ? lim(nh.slice(0, ni), nh.slice(ni, np)) + nh.slice(np) : nh;
  let body = '';
  if (statSub === 'ov' && SM === 'beide')
    body = beideHTML(BA) + ausgabenHTML(a, b, SM) + `<div class="fc">${esc(fc)}</div>${heatHTML()}`;
  else if (statSub === 'ov')
    body = `<div class="kp">
    <div><b>${Z(H)}</b><span>${L ? 'gelesen' : 'gehört'} von ${Z(P)} (${P ? Math.round((H / P) * 100) : 0} %)</span></div>
    <div><b>${done.length} / ${B.length}</b><span>Bücher fertig${done.filter(x => x.reOf).length ? ` (davon ${done.filter(x => x.reOf).length} erneut)` : ''}${dnf ? `, ${dnf} abgebrochen` : ''}</span></div>
    <div><b>${Z(R / spd)}</b><span>${L ? 'noch zu lesen' : `noch zu hören${S.speed !== 1 ? ' bei ' + spT() : ''}`}</span></div>
    <div><b>${avg ? avg.toLocaleString('de-DE', {maximumFractionDigits: 1}) + ' ★' : '–'}</b><span>Ø Bewertung${rated.length ? ` aus ${rated.length}` : ''}</span></div></div>
    ${ausgabenHTML(a, b, SM)}
    ${Bp ? cmpHTML(B, Bp, pa, pb) : ''}
    <div class="fc">${esc(fc)}</div>
    ${m === 'month' ? `<div class="acts"><button class="btn" data-recap="${a}">Monatsrückblick ansehen</button><button class="btn" data-mcard="${a}">Als Bild</button></div>` : ''}
    ${m === 'year' ? `<div class="acts"><button class="btn" data-ycard="${Math.floor(a / 12)}">Jahresrückblick als Bild</button></div>` : ''}
    ${heatHTML()}`;
  else if (statSub === 'ver')
    body = `<h2>${rt}</h2>${rows}
    ${tempoHTML()}
    ${achHTML()}
    <details class="bcd"><summary><span class="bcn">Fertig ${L ? 'gelesen' : 'gehört'}</span><span class="meta">${done.length} ${done.length === 1 ? 'Buch' : 'Bücher'}</span></summary>${fin.length ? `<ul class="dl">${fin.map(x => `<li><span>${esc(x.title)}${x.rating ? ' <span class="tag">' + '★'.repeat(x.rating) + '</span>' : ''}</span><small>${fdate(x.done)}</small></li>`).join('')}</ul>` : '<p class="meta">In diesem Zeitraum noch nichts abgehakt.</p>'}</details>`;
  else
    body = `${wdHTML(a, b)}${lim(`<h2>Genres${Bp ? ' <small class="meta">(vorher)</small>' : ''}</h2>`, genreBars(B, Bp))}
    ${lim(
      `<h2>Quellen${Bp ? ' <small class="meta">(vorher)</small>' : ''}</h2>`,
      keyBars(
        B,
        Bp,
        (x: any) => srcName(x.src) || 'Ohne Quelle',
        (n: string) => {
          const s = SRC.find(x => x[1] === n);
          return s && (s[0] === 'aud' || s[0] === 'spo') ? `data-src="${s[0]}"` : '';
        }
      )
    )}
    ${lim(`<h2>${L ? 'Meistgelesene' : 'Meistgehörte'} Autorinnen und Autoren</h2>`, top.map(([n, v]) => `<${n === 'Unbekannt' ? 'div' : 'button'} class="br wide"${n === 'Unbekannt' ? '' : ` data-q="${esc(n)}"`}><span>${esc(n)}</span><span class="t"><i style="width:${(v / mx) * 100}%"></i></span><em>${Math.round(v / 60)} Std.</em></${n === 'Unbekannt' ? 'div' : 'button'}>`).join(''))}
    ${narS}`;
  el.innerHTML = ctl + tabHTML + body;
}

/* ---------- Einstellungen ---------- */
export function renderSet() {
  if ($('#pcov')) $('#pcov').checked = S.pcov !== false;
  if ($('#tellask')) $('#tellask').checked = S.tellAsk !== false;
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
  const m = [
    'Gespeichert auf diesem Gerät',
    'Deine Daten bleiben in diesem Browser. Speichere ab und zu eine Sicherung – oder verbinde Google Drive, dann sind sie zusätzlich in deinem Drive und auf allen Geräten.'
  ];
  if (typeof DRV !== 'undefined' && DRV.on) {
    m[0] = 'Gespeichert auf diesem Gerät und in Google Drive';
    m[1] =
      'Jede Änderung wird nach kurzer Zeit mit der Datei in deinem Drive abgeglichen. Andere Geräte holen sich den Stand beim Öffnen.';
  }
  $('#stt').textContent = m[0];
  $('#sttx').textContent = m[1];
  try {
    const sv = (id: string, t: string) => {
      const e = $('#' + id);
      if (e) e.textContent = t;
    };
    sv('sv_spd', spT());
    let cs = '';
    try {
      cs = credSum().short;
    } catch (e) {}
    sv('sv_src', `Guthaben ${S.cred.n} · ${cs}`);
    sv('sv_pace', ($('#pacev').textContent || '').split('≈')[0].replace(/\s+/g, ' ').trim().slice(0, 32));
    const gm = S.books.filter(b => !b.genre && !b.reOf).length;
    sv('sv_gn', gm ? `${gm} ohne Genre` : 'vollständig');
    sv('sv_stt', typeof driveLine === 'function' ? driveLine() : 'nur auf diesem Gerät');
    sv('sv_gam', S.gam !== false ? 'an' : 'aus');
  } catch (e) {}
}

export let QPS = new Set();
/* Reiter als Ansicht-Objekte (Etappe 8); einmal beim ersten Zeichnen angemeldet */
export function ansichtenAnmelden() {
  if (ANSICHTEN.size) return;
  for (const a of [
    new FunktionsAnsicht('plan', 'vplan', renderList),
    new MerklisteAnsicht(),
    new FunktionsAnsicht('stats', 'vstats', renderStats),
    new ReihenAnsicht(),
    new ErfolgeAnsicht(),
    new FunktionsAnsicht('set', 'vset', renderSet)
  ])
    anmelden(a);
  for (const x of ANSICHTEN.values()) x.binden();
}
export function render() {
  migrateSrc();
  V.pdCache = null;
  serStats.c = null;
  try {
    QPS = typeof qPlanSet === 'function' ? qPlanSet() : new Set();
  } catch (e) {
    QPS = new Set();
  }
  renderHero();
  try {
    renderNext();
  } catch (e) {}
  ansichtenAnmelden();
  const a = aktiveAnsicht();
  if (a) {
    a.zeichnen();
    a.gezeichnet++;
  }
  try {
    renderAchTeaser();
  } catch (e) {}
  try {
    uiRender();
  } catch (e) {}
  try {
    leseKnopf();
    medFilterZeigen();
    qMedZeigen();
    erinZeigen();
    spiegeln();
    einstellungenZeigen();
  } catch (e) {}
  $('#undo').disabled = !undoStack.length;
  try {
    maybeRecap();
  } catch (e) {}
}

/* ---------- Kleine Helfer ---------- */

export function goMonth(k: number) {
  view.y = Math.floor(k / 12);
  view.m = (k % 12) + 1;
  render();
}
export function showMonth() {
  V.tab = 'plan';
  setTab();
  S.col[view.y + '-' + Math.ceil(view.m / 3)] = false;
  saveLocal();
  render();
  const el = document.getElementById(`m-${view.y}-${view.m}`);
  if (el) el.scrollIntoView({block: 'start', behavior: 'smooth'});
}
export function placeNear(b: Book, t: Book, after: any) {
  const mb = inMonth(t.year, t.month).filter(x => x.id !== b.id);
  const i = mb.indexOf(t),
    nb = after ? mb[i + 1] : mb[i - 1];
  b.year = t.year;
  b.month = t.month;
  b.order = nb ? (t.order + nb.order) / 2 : t.order + (after ? 1000 : -1000);
  if (nb && Math.abs(b.order - t.order) < 0.001) {
    const all = inMonth(t.year, t.month).filter(x => x.id !== b.id);
    const i2 = all.indexOf(t);
    all.splice(after ? i2 + 1 : i2, 0, b);
    all.forEach((x, j) => (x.order = (j + 1) * 1000));
  }
}

/* Filter Alle / Hören / Lesen: nur sichtbar, wenn es Bücher zum Lesen gibt */
export function medFilterZeigen() {
  const da = S.books.some(b => b.medium === 'lese');
  if (!da && V.medF !== 'all') V.medF = 'all';
  const el = $('#medf');
  if (!el) return;
  el.classList.toggle('hide', !da);
  for (const x of el.querySelectorAll('[data-mf]')) x.setAttribute('aria-pressed', String(x.dataset.mf === V.medF));
}
export function init() {
  $('#medf').addEventListener('click', (e: MouseEvent) => {
    const c = (e.target as HTMLElement).closest('[data-mf]') as HTMLElement | null;
    if (!c) return;
    V.medF = c.dataset.mf;
    render();
  });
  $('#chips').innerHTML = FI.map(
    ([k, l]) => `<button class="chip" data-f="${k}" aria-pressed="${k === V.filter}">${l}</button>`
  ).join('');
  sp = {mode: 'year', k: ymi(T.getFullYear(), T.getMonth() + 1), from: null, to: null};
  $('#vstats').addEventListener('click', (e: any) => {
    const smd = e.target.closest('[data-smed]');
    if (smd) {
      V.statMed = smd.dataset.smed;
      renderStats();
      return;
    }
    if (e.target.closest('[data-sall]')) {
      V.statAll = true;
      renderStats();
      return;
    }
    const c = e.target.closest('[data-sm]');
    if (c) {
      const [a, b] = range();
      const nm = c.dataset.sm;
      if (nm === 'custom') {
        sp.from = a;
        sp.to = b;
      } else if (sp.mode === 'custom' || sp.mode === 'all')
        sp.k =
          Math.min(b, ymi(T.getFullYear(), T.getMonth() + 1)) >= a
            ? Math.min(b, ymi(T.getFullYear(), T.getMonth() + 1))
            : a;
      sp.mode = nm;
      renderStats();
      return;
    }
    const s = e.target.closest('[data-step]');
    if (s) {
      sp.k += +s.dataset.step * (({month: 1, quarter: 3, year: 12} as any)[sp.mode] || 1);
      renderStats();
    }
  });
  $('#vstats').addEventListener('change', (e: any) => {
    if (e.target.id === 'scmp') {
      sp.cmp = e.target.checked;
      renderStats();
      return;
    }
    if (e.target.id === 'sfrom') {
      const v = ymParse(e.target.value);
      if (v != null) {
        sp.from = v;
        renderStats();
      }
    }
    if (e.target.id === 'sto') {
      const v = ymParse(e.target.value);
      if (v != null) {
        sp.to = v;
        renderStats();
      }
    }
  });
  $('#vstats').addEventListener('click', (e: any) => {
    const t = e.target.closest('[data-ssub]');
    if (t) {
      statSub = t.dataset.ssub;
      renderStats();
      const n = document.querySelector('nav.tabs');
      if ($('#vstats').getBoundingClientRect().top < 0) window.scrollTo({top: n.offsetTop});
      return;
    }
    const l = e.target.closest('.limb');
    if (l) {
      const d = l.previousElementSibling;
      if (d && d.classList.contains('lim')) {
        d.classList.add('all');
        l.remove();
      }
    }
  });
  document.addEventListener(
    'toggle',
    e => {
      const d = e.target;
      if (d.tagName === 'DETAILS' && !d.open) {
        const v = d.querySelector('video');
        if (v) v.pause();
      }
    },
    true
  );
}
