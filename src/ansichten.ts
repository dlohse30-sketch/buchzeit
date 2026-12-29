import {leseKnopf} from './lesetagebuch.js';
import {datum, locale, t, tn, zahl} from './sprache.js';
import type {Schluessel} from './lang/de.js';
import type {Buchartig} from './typen.js';
/* BuchZeit – ansichten */
import {Book, sterne} from './modell.js';
import {covSrc} from './cover.js';
import {hlHTML, tempoHTML, wdHTML} from './verlauf.js';
import {MerklisteAnsicht} from './merkliste.js';
import {DEMO, expFrac, isWish, qHit, wishList} from './grundlagen.js';
import {V} from './zustand.js';
import {ANSICHTEN, FunktionsAnsicht, aktiveAnsicht, anmelden} from './ansicht.js';
import {
  $,
  persist,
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
import {SP, migrateSrc, saveLocal} from './speichern.js';
import {closeSheet, setTab} from './bearbeiten.js';
import {fertigAm, paceDay, renderHint, renderSetPace} from './tempo.js';
import {achHTML, maybeRecap, serStats, weekInfo} from './erfolge.js';
import {dayMap, genreBars, heatHTML, keyBars} from './auswertung.js';
import {credSum, monthBadges, srcSetHTML} from './quellen.js';
import {ReihenAnsicht, narHTML, renderNext} from './reihen.js';
import {ErfolgeAnsicht, qMedZeigen, renderAchTeaser} from './spiel.js';
import {erinnerungHTML} from './entdecken.js';
import {Statistik} from './statistik.js';
import {beideUeberblick, beideVerlauf, beideVerteilung, lesetempo} from './beides.js';
import {alleTags} from './buchextras.js';
import {erinZeigen, spiegeln} from './erinnerung.js';
import {ausgabenHTML} from './ausgaben.js';
import {einstellungenZeigen, extraText} from './einstellungen.js';
import {setzeZeigeTiers, tierHTML} from './tiers.js';
import {EREIGNISSE} from './ereignisse.js';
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
  return `<b>${name}:</b> ${t('col.info', {a: hm(c.h), b: hm(c.p)})}${pc}${h > p + 0.05 ? t('col.mehr') : ''} <button class="lnk" data-ym="${c.k}">${t('allg.imPlanZeigen')}</button>`;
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
        ? t('rueck.ueber', {t: b.title})
        : n === 0
          ? t('rueck.heute', {t: b.title})
          : tn('rueck.in', n, {n, t: b.title})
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
      ? (h ? hrs(h) + ' + ' : '') + Math.round(p).toLocaleString(locale()) + ' ' + t('e.s')
      : Math.round(p) + ' ' + t('e.s')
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
    const L = b.medium === 'lese',
      re = S.books.filter(x => x.reOf === b.id && x.status === 'done').length,
      st =
        b.status === 'done'
          ? `${b.done ? t(L ? 'schon.gelesenAm' : 'schon.gehoertAm', {d: fdate(b.done)}) : t(L ? 'schon.gelesen' : 'schon.gehoert')}${re ? ` ${t('schon.erneut', {n: re})}` : ''}`
          : b.status === 'dnf'
            ? t('schon.abgebrochen')
            : isWish(b)
              ? t('schon.merkliste')
              : b.status === 'run'
                ? t('schon.laeuft', {m: MN[b.month - 1] + ' ' + b.year})
                : t('schon.plan', {m: MN[b.month - 1] + ' ' + b.year});
    return `<li><b>${b.medium === 'lese' ? '📖' : '🎧'} ${esc(b.title)}</b>${b.author ? ` <small>${esc(b.author)}</small>` : ''} – ${st}</li>`;
  };
  return `<div class="box schon"><b>${t('schon.titel')}</b><ul class="dl">${T.slice(0, 6).map(zeile).join('')}</ul>${T.length > 6 ? `<p class="meta">${t('schon.weitere', {n: T.length - 6})}</p>` : ''}</div>`;
}
export function renderHero() {
  const jetzt = new Date(),
    cur = curK(),
    v = ymi(view.y, view.m);
  let sp = S.speed;
  $('#mname').textContent = MN[view.m - 1] + ' ' + view.y;
  const alle = S.books.filter(b => b.year === view.y && b.month === view.m),
    bsL = alle.filter(b => b.medium === 'lese'),
    /* Hauptzahlen in Stunden für Hörbücher; ein Monat nur mit Büchern zum Lesen zeigt Seiten */
    nurLesen = bsL.length > 0 && bsL.length === alle.length,
    bs = nurLesen ? alle : alle.filter(b => b.medium !== 'lese'),
    F = nurLesen ? (x: number) => Math.round(x) + ' ' + t('e.s') : (x: number) => fmt(x),
    Fh = nurLesen ? (x: number) => Math.round(x) + ' ' + t('e.s') : (x: number) => hrs(x);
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
        ? t('hero.nichts')
        : R
          ? nurLesen
            ? F(R)
            : fmt(R / sp)
          : nurLesen
            ? t('hero.allesGelesen')
            : t('hero.allesGehoert');
  if (!bs.length) {
    const nx = S.books
      .filter(b => !isWish(b))
      .map(b => kOf(b))
      .filter(k => k > v)
      .sort((a, b) => a - b)[0];
    sub = t('hero.inMonat');
    if (nx != null)
      pace.push(`<button data-go="${nx}">${t('hero.zu', {m: MN[nx % 12] + ' ' + Math.floor(nx / 12)})}</button>`);
  } else {
    const open = bs.filter(b => rem(b) > 0).length;
    sub = R
      ? `${nurLesen ? t('hero.nochLesen') : sp !== 1 ? t('hero.nochHoerenBei', {x: spT()}) : t('hero.nochHoeren')} · ${t('hero.offen', {a: open, n: bs.length})}`
      : t('hero.fertig', {n: bs.length});
  }
  $('#remsub').textContent = sub;
  $('#tfill').style.width = (P ? Math.min(100, (H / P) * 100) : 0) + '%';
  const mk2 = $('#tmark');
  mk2.classList.add('hide');
  const det = [];
  if (bs.length) {
    if (v === cur) {
      const day = jetzt.getDate(),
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
          `<span class="pill">${F(R / sp / left)} ${t('e.proTag')}</span><span>${t(left === 1 ? 'hero.tagUebrig' : 'hero.tageUebrig', {n: left})}</span>`
        );
      const diff =
        Math.abs(d) < (nurLesen ? 5 : 15)
          ? t('hero.imPlan')
          : t(d < 0 ? 'hero.hinter' : 'hero.vor', {x: F(Math.abs(d) / sp)});
      if (back) {
        pace.push(`<span class="pill warn">${t('hero.rueckstand', {x: F(back / sp)})}</span>`);
        if (R) det.push(`<span>${diff}</span>`);
      } else if (R) pace.push(`<span class="pill${d < -15 ? ' warn' : ''}">${diff}</span>`);
      if (!nurLesen)
        try {
          const pd = paceDay().d * facK(cur),
            can = pd * left;
          if (R) {
            const gap = R - can;
            det.push(
              `<span class="tp">${t('hero.tempo', {p: hm(pd / sp), x: hrs(can / sp)})}${gap > 30 ? t('hero.fehlen', {x: hrs(gap / sp)}) : t('hero.reicht')}.</span>`
            );
          }
        } catch (e) {}
    } else if (v > cur && R) pace.push(`<span class="pill">${F(R / sp / dim)} ${t('e.proTag')}</span>`);
    else if (v < cur && R) pace.push(`<span class="pill warn">${t('hero.vorbei')}</span>`);
    det.push(`<span class="tp">${t(nurLesen ? 'hero.vonGelesen' : 'hero.vonGehoert', {a: Fh(H), b: Fh(P)})}</span>`);
  }
  /* zweite Spur: Bücher zum Lesen neben Hörbüchern */
  if (bsL.length && !nurLesen) {
    const PL = sum(bsL, planOf),
      HL = sum(bsL, heardOf),
      RL = sum(bsL, rem),
      tageRest = v === cur ? dim - jetzt.getDate() + 1 : v > cur ? dim : 0;
    det.push(
      `<span class="tp lspur">${t('hero.lesen', {a: HL, b: PL})}${RL ? ` · ${t('hero.nochS', {n: RL})}${tageRest ? ` · ${t('hero.sProTag', {n: Math.ceil(RL / tageRest)})}` : ''}` : ` · ${t('hero.allesGelesenK')}`}</span>`
    );
  }
  if (v === cur && S.books.length) {
    try {
      const y = jetzt.getFullYear(),
        yb = S.books.filter(b => b.status === 'done' && b.done.startsWith(y + '')),
        ybL = yb.filter(b => b.medium === 'lese'),
        w = weekInfo();
      det.push(
        `<span class="tp">${y}: ${t('hero.jahrBuecher', {n: yb.length})}${yb.filter(b => b.reOf).length ? ` ${t('hero.davonErneut', {n: yb.filter(b => b.reOf).length})}` : ''} · ${hrs(sum(yb, b => (b.medium === 'lese' ? 0 : b.umfang)))}${ybL.length ? ` · ${t('hero.sGelesen', {n: sum(ybL, b => b.umfang).toLocaleString(locale())})}` : ''}${w.has ? ` · ${t(w.streak === 1 ? 'hero.woche' : 'hero.wochen', {n: w.streak})}` : ''}</span>`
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
        : V.filter === 'aud' || V.filter === 'spo' || V.filter === 'ku'
          ? b.src === V.filter
          : V.filter.startsWith('tag:')
            ? (b.tags || []).some((x: string) => x.toLowerCase() === V.filter.slice(4).toLowerCase())
            : b.status === V.filter);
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
  const aktiv = (V.filter && V.filter !== 'all' ? 1 : 0) + (V.medF && V.medF !== 'all' ? 1 : 0);
  if (auf !== undefined) V.fltOpen = auf;
  const offen = !!V.fltOpen || aktiv > 0;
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
  const filt = V.filter !== 'all' || !!V.query.trim();
  let h = '';
  {
    const q = V.query.trim().toLowerCase(),
      nw = q ? wishList().filter(b => qHit(b, q)).length : 0;
    if (!q && V.filter === 'all' && S.hat('entdecken')) h += erinnerungHTML();
    if (nw) h += `<button class="add qwish" id="qwish">${tn('liste.treffer', nw, {n: nw})}</button>`;
    h += schonHTML(q);
  }
  const from = filt || V.showPast || first >= cur ? first : cur;
  if (!filt && first < cur)
    h += `<button class="add" id="past">${V.showPast ? t('pl2.ausblenden') : t('pl2.anzeigen', {a: `${MS[first % 12]} ${Math.floor(first / 12)}`, b: `${MS[(cur - 1) % 12]} ${Math.floor((cur - 1) / 12)}`})}</button>`;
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
export let sp: any;
export const MODES = [
  ['month', 'stat.monat'],
  ['quarter', 'stat.quartal'],
  ['year', 'stat.jahr'],
  ['all', 'stat.gesamt'],
  ['custom', 'stat.zeitraum']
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
  const H = (v: number) => Math.round(v / 60) + ' ' + t('e.std'),
    N = (v: any) => String(v),
    R = (v: number) => v.toLocaleString(locale(), {maximumFractionDigits: 1});
  return `<div class="cmp"><div class="cmh"><span></span><b>${t('cmp.jetzt')}</b><b>${pa === pb ? mShort(pa) : mShort(pa) + '–' + mShort(pb)}</b><b>${t('cmp.diff')}</b></div>
  <div><span>${t('cmp.gehoert')}</span><b>${H(c.h)}</b><b>${H(p.h)}</b>${dl(c.h, p.h, H)}</div>
  <div><span>${t('cmp.geplant')}</span><b>${H(c.p)}</b><b>${H(p.p)}</b>${dl(c.p, p.p, H)}</div>
  <div><span>${t('cmp.fertig')}</span><b>${c.n}</b><b>${p.n}</b>${dl(c.n, p.n, N)}</div>
  <div><span>${t('cmp.bew')}</span><b>${c.r ? R(c.r) + ' ★' : '–'}</b><b>${p.r ? R(p.r) + ' ★' : '–'}</b>${c.r && p.r ? dl(c.r, p.r, R) : '<em>–</em>'}</div></div>`;
}
export let statSub = 'ov';
export const setStatSub = (k: string) => (statSub = k);
/* Statistik: welches Medium (nur wählbar, wenn es Bücher zum Lesen gibt) */
export function statMedium(): 'hoer' | 'lese' | 'beide' {
  /* .37: Wahl am Schalter wird gemerkt; sonst „Beides“, wenn es Hören und Lesen gibt */
  return new Statistik(S.books).startMedium(V.statMed || S.statMed || '');
}
function medStatHTML(sm: string) {
  if (!S.books.some(b => b.medium === 'lese')) return '';
  return `<div class="seg" id="smed" role="group" aria-label="Medium">${[
    ['hoer', 'h.hoeren'],
    ['lese', 'h.lesen'],
    ['beide', 'h.beides']
  ]
    .map(
      ([k, l]) =>
        `<button type="button" class="chip" data-smed="${k}" aria-pressed="${k === sm}">${t(l as Schluessel)}</button>`
    )
    .join('')}</div>`;
}
/** Kacheln für „Beides“: Bücher zusammen, Stunden und Seiten getrennt, Format */
export function beideHTML(BA: Buchartig[]) {
  const fertig = BA.filter(x => x.status === 'done'),
    H = BA.filter(x => x.medium !== 'lese'),
    Le = BA.filter(x => x.medium === 'lese'),
    fmtZ = formatZahlen(fertig);
  return `<div class="kp">
    <div><b>${fertig.length} / ${BA.length}</b><span>${t('bd.fertig')}</span></div>
    <div><b>${Math.round(sum(H, heardOf) / 60)} ${t('e.std')}</b><span>${t('bd.gehoert', {n: Math.round(sum(H, planOf) / 60) + ' ' + t('e.std')})}</span></div>
    <div><b>${sum(Le, heardOf).toLocaleString(locale())} ${t('e.s')}</b><span>${t('bd.gelesen', {n: sum(Le, planOf).toLocaleString(locale()) + ' ' + t('e.s')})}</span></div>
    <div><b>${fmtZ.druck} · ${fmtZ.ebook} · ${fmtZ.hoer}</b><span>${t('bd.format')}</span></div></div>`;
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
    /* .38: leere Statistik erklärt, was hier entsteht, und bietet den ersten Schritt an */
    el.innerHTML = `<div class="leer"><span class="leeri" aria-hidden="true">📊</span><h2>${t('leer.statsT')}</h2><p class="meta">${t('leer.stats')}</p><div class="acts"><button type="button" class="btn pri" data-leerneu>${t('leer.buchNeu')}</button>${DEMO ? '' : `<button type="button" class="btn" data-demo>${t('ob.demo')}</button>`}</div></div>`;
    return;
  }
  const tabs = [
    ['ov', t('stat.ov')],
    ['ver', t('stat.ver')],
    ['vt', t('stat.vt')],
    ['hl', t('stat.hl')],
    /* .41: Tier-Listen (Gruppe Entdecken) */
    ...(S.hat('entdecken') ? [['tier', t('tr.tab')]] : [])
  ];
  const few = !S.hat('statistik') && !V.statAll;
  if (few && !['ov', 'hl', 'tier'].includes(statSub)) statSub = 'ov';
  if (statSub === 'tier' && !S.hat('entdecken')) statSub = 'ov';
  const tabHTML = `<div class="asub" role="tablist">${tabs
    .filter(([k]) => !few || k === 'ov' || k === 'hl' || k === 'tier')
    .map(
      ([k, ti]) =>
        `<button role="tab" aria-selected="${statSub === k}" class="${statSub === k ? 'on' : ''}" data-ssub="${k}">${ti}</button>`
    )
    .join('')}${few ? `<button type="button" class="lnk smore" data-sall>${t('stat.mehr')}</button>` : ''}</div>`;
  if (statSub === 'hl') {
    el.innerHTML = tabHTML + hlHTML();
    return;
  }
  if (statSub === 'tier') {
    el.innerHTML = tabHTML + `<div class="tier-rahmen">${tierHTML()}</div>`;
    return;
  }
  const [a, b, label] = range(),
    m = sp.mode;
  let ctl = `<div class="chips" id="smode">${MODES.map(([k, l]) => `<button class="chip" data-sm="${k}" aria-pressed="${k === m}">${t(l as Schluessel)}</button>`).join('')}</div>`;
  if (m === 'month' || m === 'quarter' || m === 'year')
    ctl += `<div class="snav"><button class="ib2" data-step="-1" aria-label="${t('allg.zurueck')}">‹</button><b>${esc(label)}</b><button class="ib2" data-step="1" aria-label="${t('allg.weiter')}">›</button></div>`;
  else if (m === 'custom')
    ctl += `<div class="g2 snav2"><label>${t('stat.von')}<input type="month" id="sfrom" value="${ymStr(a)}"></label><label>${t('stat.bis')}<input type="month" id="sto" value="${ymStr(b)}"></label></div>`;
  else ctl += `<div class="snav"><b>${esc(label)}</b></div>`;
  if (m !== 'all')
    ctl += `<label class="chk"><input type="checkbox" id="scmp"${sp.cmp ? ' checked' : ''}> ${t('stat.vergleich')}</label>`;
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
    Z = (x: number) =>
      L ? `${Math.round(x).toLocaleString(locale())} ${t('e.s')}` : `${Math.round(x / 60)} ${t('e.std')}`,
    ZF = (x: number) => (L ? `${Math.round(x).toLocaleString(locale())} ${t('e.seiten')}` : fmt(x)),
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
    el.innerHTML = ctl + tabHTML + `<p class="meta" style="padding:20px 0">${t('stat.keineZeitraum')}</p>`;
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
    jetzt = new Date();
  const td = new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate()),
    day = 864e5;
  let fc;
  if (!R) fc = t(L ? 'fc.allesL' : 'fc.allesH');
  else if (td < start) {
    const days = Math.round((+end - +start) / day) + 1;
    fc = t('fc.beginnt', {d: start.toLocaleDateString(locale()), x: ZF(P / spd / days)});
  } else if (td > end) fc = t('fc.vorbei', {x: ZF(R / spd)});
  else {
    const gone = Math.round((+td - +start) / day) + 1,
      left = Math.round((+end - +td) / day) + 1,
      pace = H / gone,
      need = R / spd / left;
    let x = t('fc.bis', {d: end.toLocaleDateString(locale()), x: ZF(need)});
    if (pace > 0) {
      const fin = new Date(td.getTime() + (R / pace) * day);
      x +=
        ' ' + t(fin <= end ? 'fc.tempoOk' : 'fc.tempoSpaet', {x: ZF(pace / spd), d: fin.toLocaleDateString(locale())});
    }
    fc = x;
  }
  const span = b - a + 1;
  let rows = '',
    rt;
  if (span === 1) {
    rt = t('stat.buecher');
    rows = B.slice()
      .sort((x, y) => x.order - y.order)
      .map(x => {
        const h = heardOf(x),
          p = x.umfang || 1;
        return `<button class="br wide" data-bid="${esc(x.id)}"><span>${esc(x.title)}</span><span class="t"><i style="width:${Math.min(100, (h / p) * 100)}%"></i></span><em>${L ? `${h} / ${x.umfang} ${t('e.s')}` : `${hm(h)} / ${hm(x.umfang)}`}</em></button>`;
      })
      .join('');
  } else {
    const step = span <= 24 ? 1 : 3;
    rt = t(step === 1 ? 'stat.monate' : 'stat.quartale');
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
    rows = `<div class="cols" style="--n:${cols.length}">${cols.map(c => `<button class="col${c.k === colSel ? ' on' : ''}" data-colk="${c.k}" aria-pressed="${c.k === colSel}" aria-label="${c.lab}: ${t('stat.von2', {a: Z(c.h), b: Z(c.p)})}"><em>${L ? Math.round(c.h) : Math.round(c.h / 60)}</em><span class="cb"><i class="cp" style="height:${(c.p / mx) * 100}%"></i><i class="ch" style="height:${(c.h / mx) * 100}%"></i></span><small>${c.lab}</small></button>`).join('')}</div><p class="colsel" aria-live="polite">${sel ? colInfo(sel, step) : t('stat.saeule')}</p><p class="meta">${t(L ? 'stat.legendeL' : 'stat.legendeH')}</p>`;
  }
  const au: Record<string, any> = {};
  for (const x of B) {
    const n = (x.author || t('stat.unbekannt')).replace(/\s+/g, ' ');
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
    return `${h}<div class="lim${n > 3 ? '' : ' all'}">${html}</div>${n > 3 ? `<button class="lnk limb">${t('stat.alleN', {n})}</button>` : ''}`;
  };
  const nh = narHTML(B),
    ni = nh.indexOf('</h2>') + 5,
    np = nh.lastIndexOf('<p class="meta">');
  const narS = np > ni ? lim(nh.slice(0, ni), nh.slice(ni, np)) + nh.slice(np) : nh;
  let body = '';
  if (statSub === 'ov' && SM === 'beide')
    body =
      beideUeberblick(BA, heardOf, formatZahlen(BA.filter(x => x.status === 'done')), few) +
      (few ? '' : ausgabenHTML(a, b, SM)) +
      heatHTML(true);
  else if (statSub === 'ver' && SM === 'beide')
    body = beideVerlauf(
      a,
      b,
      BA.filter(x => x.status === 'done' && x.done).sort((p, q) => (q.done || '').localeCompare(p.done || ''))
    );
  else if (statSub === 'vt' && SM === 'beide')
    body = beideVerteilung(BA, Statistik.tageBeides(dayMap().o, S.leseLog, lesetempo().sph), a, b);
  else if (statSub === 'ov')
    body = `<div class="kp">
    <div><b>${Z(H)}</b><span>${t(L ? 'kp.gelesenVon' : 'kp.gehoertVon', {x: Z(P), p: P ? Math.round((H / P) * 100) : 0})}</span></div>
    <div><b>${done.length} / ${B.length}</b><span>${t('kp.fertig')}${done.filter(x => x.reOf).length ? ` ${t('hero.davonErneut', {n: done.filter(x => x.reOf).length})}` : ''}${dnf ? `, ${t('kp.abgebrochen', {n: dnf})}` : ''}</span></div>
    <div><b>${Z(R / spd)}</b><span>${L ? t('hero.nochLesen') : S.speed !== 1 ? t('hero.nochHoerenBei', {x: spT()}) : t('hero.nochHoeren')}</span></div>
    <div><b>${avg ? avg.toLocaleString(locale(), {maximumFractionDigits: 1}) + ' ★' : '–'}</b><span>${t('kp.bewertung')}${rated.length ? ` ${t('kp.aus', {n: rated.length})}` : ''}</span></div></div>
    ${ausgabenHTML(a, b, SM)}
    ${Bp ? cmpHTML(B, Bp, pa, pb) : ''}
    <div class="fc">${esc(fc)}</div>
    ${m === 'month' ? `<div class="acts"><button class="btn" data-recap="${a}">${t('stat.rueckblick')}</button><button class="btn" data-mcard="${a}">${t('allg.alsBild')}</button>${!S.hat('statistik') ? '' : `<button class="btn" data-collage="${Math.floor(a / 12)}-${String((a % 12) + 1).padStart(2, '0')}">${t('cl.knopf')}</button>`}</div>` : ''}
    ${m === 'year' ? `<div class="acts"><button class="btn" data-ycard="${Math.floor(a / 12)}">${t('stat.jahrBild')}</button></div>` : ''}
    ${heatHTML()}`;
  else if (statSub === 'ver')
    body = `<h2>${rt}</h2>${rows}
    ${tempoHTML()}
    ${achHTML()}
    <details class="bcd"><summary><span class="bcn">${t(L ? 'stat.fertigL' : 'stat.fertigH')}</span><span class="meta">${tn('allg.buch', done.length, {n: done.length})}</span></summary>${fin.length ? `<ul class="dl">${fin.map(x => `<li><span>${esc(x.title)}${x.rating ? ' <span class="tag">' + sterne(x.rating) + '</span>' : ''}</span><small>${fdate(x.done)}</small></li>`).join('')}</ul>` : `<p class="meta">${t('stat.nichts')}</p>`}</details>`;
  else
    body = `${wdHTML(a, b)}${lim(`<h2>${t('h.st_genres')}${Bp ? ` <small class="meta">${t('stat.vorher')}</small>` : ''}</h2>`, genreBars(B, Bp))}
    ${lim(
      `<h2>${t('stat.quellen')}${Bp ? ` <small class="meta">${t('stat.vorher')}</small>` : ''}</h2>`,
      keyBars(
        B,
        Bp,
        (x: any) => srcName(x.src) || t('stat.ohneQuelle'),
        (n: string) => {
          const s = SRC.find(x => x[1] === n);
          return s && (s[0] === 'aud' || s[0] === 'spo') ? `data-src="${s[0]}"` : '';
        }
      )
    )}
    ${lim(`<h2>${t(L ? 'stat.autorenL' : 'stat.autorenH')}</h2>`, top.map(([n, v]) => `<${n === t('stat.unbekannt') ? 'div' : 'button'} class="br wide"${n === t('stat.unbekannt') ? '' : ` data-q="${esc(n)}"`}><span>${esc(n)}</span><span class="t"><i style="width:${(v / mx) * 100}%"></i></span><em>${Math.round(v / 60)} ${t('e.std')}</em></${n === t('stat.unbekannt') ? 'div' : 'button'}>`).join(''))}
    ${narS}`;
  el.innerHTML = ctl + tabHTML + body;
}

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
    .map(([k, l]) => `<button class="chip" data-f="${esc(k)}" aria-pressed="${k === V.filter}">${esc(l)}</button>`)
    .join('');
}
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

/** Zeitstempel → lokales Datum „JJJJ-MM-TT“ */
const lokalTag = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
/* .41: Sprung zu Statistik → 🏅 Tiers (aus dem Buch-Fenster oder nach dem Anlegen einer Liste) */
setzeZeigeTiers((id: string) => {
  V.tierId = id;
  V.tab = 'stats';
  statSub = 'tier';
  closeSheet();
  setTab();
  render();
});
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
  $('#fltb').addEventListener('click', () =>
    fltZeigen(!(V.fltOpen || $('#fltb').getAttribute('aria-expanded') === 'true'))
  );
  $('#medf').addEventListener('click', (e: MouseEvent) => {
    const c = (e.target as HTMLElement).closest('[data-mf]') as HTMLElement | null;
    if (!c) return;
    V.medF = c.dataset.mf;
    render();
  });
  chipsZeigen();
  sp = {mode: 'year', k: ymi(T.getFullYear(), T.getMonth() + 1), from: null, to: null};
  $('#vstats').addEventListener('click', (e: any) => {
    const smd = e.target.closest('[data-smed]');
    if (smd) {
      V.statMed = smd.dataset.smed;
      S.statMed = smd.dataset.smed;
      persist();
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
      EREIGNISSE.melden('ansicht:gezeigt', null); /* .42: Unterpunkt geöffnet → evtl. Mini-Tour */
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
