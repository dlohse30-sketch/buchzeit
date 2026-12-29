/* BuchZeit – einfach: einfacher Modus, geführte Einrichtung, erste Schritte und einmalige Hinweise */
import type {Schluessel} from './lang/de.js';
import {sprache, t, tn} from './sprache.js';
import {V} from './zustand.js';
import {GRUPPEN} from './bibliothek.js';
import type {Gruppe} from './bibliothek.js';
import {$, DEMO, MN, S, curK, esc, hm, hrs, isWish, mk, persist, serKey, simple, today} from './grundlagen.js';
import {ask, close2Hooks, closeSheet2, openSheet2, sheetOnly, toast} from './fenster.js';
import {change} from './speichern.js';
import {render} from './ansichten.js';
import {openSheet, setTab} from './bearbeiten.js';
import {runImport} from './import.js';
import {computePlan} from './tempo.js';
import {DRV, driveOn} from './drive.js';
import {guideGo} from './anleitung.js';
import {tourAuto} from './tour.js';

const planBooks = () => S.books.filter(b => !isWish(b) && !b.reOf);
/* Reihen mit mindestens zwei Büchern im Plan */
export function serCount() {
  const c: Record<string, any> = {};
  for (const b of planBooks()) {
    const k = serKey(b);
    if (k) c[k] = (c[k] || 0) + 1;
  }
  return Object.values(c).filter(n => n >= 2).length;
}
export function setMode(m: string) {
  /* .36: „Benutzerdefiniert“ startet mit dem, was gerade zu sehen ist */
  if (m === 'custom' && S.ui !== 'custom') S.uiF = GRUPPEN.filter(g => S.hat(g));
  S.ui = m;
  S.uiT = Date.now();
  if (m === 'simple' && !S.uiAt) S.uiAt = today();
  if (m === 'all') S.hint.more = 1;
  persist();
  render();
}

/* ---------- Anzeige je nach Modus (nach jedem render) ---------- */
export function uiRender() {
  const si = simple(),
    hs = si && serCount() > 0;
  document.body.classList.toggle('simple', si);
  document.body.classList.toggle('hasser', hs);
  if (!si) document.body.classList.remove('advon');
  /* .36: Funktionsgruppen – Klassen am body (Reiter) und Einstellungs-Bereiche mit data-gruppe */
  for (const g of GRUPPEN) document.body.classList.toggle('no-' + g, !S.hat(g));
  for (const el of document.querySelectorAll('[data-gruppe]'))
    el.classList.toggle('gon', S.hat((el as HTMLElement).dataset.gruppe as Gruppe));
  /* .38: ein Bereich mit eingeschalteter Gruppe (z. B. Erinnerungen in „Erinnerungen & Extras“) bleibt sichtbar */
  for (const b of document.querySelectorAll('#vset details.bereich:not([data-gruppe])'))
    b.classList.toggle('gon', !!b.querySelector('[data-gruppe].gon'));
  if (!S.hat('erfolge')) $('#achb').classList.add('hide');
  const modus = S.ui === 'custom' ? 'custom' : si ? 'simple' : 'all';
  for (const b of document.querySelectorAll('#uiseg [data-ui]'))
    b.setAttribute('aria-pressed', String(b.dataset.ui === modus));
  const ux = $('#uix');
  if (ux)
    ux.textContent =
      t(modus === 'custom' ? 'ui.customInfo' : si ? 'ob.uixEinfach' : 'ob.uixAlle') +
      (DEMO ? ' ' + t('ob.uixProbe') : '');
  const gr = $('#uigr');
  if (gr) {
    gr.classList.toggle('hide', modus !== 'custom');
    gr.innerHTML =
      modus === 'custom'
        ? GRUPPEN.map(
            g =>
              `<label class="chk"><input type="checkbox" data-gr="${g}"${S.hat(g) ? ' checked' : ''}> <span>${t(('gr.' + g) as Schluessel)}<small>${t(('gr.' + g + 'Info') as Schluessel)}</small></span></label>`
          ).join('')
        : '';
  }
  const ab = $('#advb');
  if (ab) {
    const on = document.body.classList.contains('advon');
    ab.textContent = t(on ? 'adv.weniger' : 'adv.mehr');
    ab.setAttribute('aria-expanded', on);
  }
  renderFirst();
  tabTipp();
  if (!V.hintT) V.hintT = setTimeout(maybeHint, 1500);
}

/* ---------- Erste Schritte (nur im gewählten einfachen Modus) ---------- */
export function firstSteps() {
  return [
    ['book', t('fs.book'), S.books.some(b => !b.reOf)],
    /* .38: Stand eintragen gehört zu den ersten Schritten */
    [
      'stand',
      t('fs.stand'),
      S.books.some(b => (b.stand || 0) > 0 || b.status === 'done') || Object.keys(S.log || {}).length > 0
    ],
    ['done', t('fs.done'), S.books.some(b => b.status === 'done')],
    ['save', t('fs.save'), !!(DRV && DRV.on) || !!S.hint.bk]
  ];
}
function renderFirst() {
  const el = $('#fsb');
  if (!el) return;
  const F = firstSteps(),
    n = F.filter(x => x[2]).length;
  /* .38: in jeder Ansicht, bis alles erledigt oder ausgeblendet ist – nicht mit Beispieldaten */
  if (DEMO || !S.onb || S.hint.fs || n === F.length) {
    el.classList.add('hide');
    return;
  }
  el.classList.remove('hide');
  el.innerHTML = `<b>${t('fs.titel', {n, m: F.length})}</b><ul>${F.map(([k, ti, ok]) => `<li class="${ok ? 'ok' : ''}">${ok ? `<span aria-hidden="true">✓</span> ${ti}` : `<button type="button" class="lnk" data-fs="${k}">○ ${ti}</button>`}</li>`).join('')}</ul><button type="button" class="lnk fsweg" data-fs="weg">${t('fs.weg')}</button>`;
}

/* ---------- .38: Hinweis beim ersten Besuch eines Reiters ---------- */
const TIPP: Record<string, string> = {wish: 'vwish', stats: 'vstats', series: 'vser', ach: 'vach'};
function tabTipp() {
  const tab = V.tab,
    id = TIPP[tab];
  if (!id || DEMO || !S.tippZeigen(tab)) return;
  const v = document.getElementById(id);
  if (!v || v.querySelector('.tabtip')) return;
  const x =
    tab === 'wish' ? t('tip.wish') + (S.hat('geschenke') ? ' ' + t('tip.wishG') : '') : t(('tip.' + tab) as Schluessel);
  v.insertAdjacentHTML(
    'afterbegin',
    `<div class="box tabtip" role="note"><p>💡 ${x}</p><button type="button" class="btn" data-tipok="${tab}">${t('tip.ok')}</button></div>`
  );
}
document.addEventListener('click', (e: MouseEvent) => {
  if ((e.target as HTMLElement).closest('[data-leerneu]')) return openSheet(null);
  const b = (e.target as HTMLElement).closest('[data-tipok]') as HTMLElement | null;
  if (!b) return;
  S.tippGesehen(b.dataset.tipok || '');
  persist();
  const box = b.closest('.tabtip');
  if (box) box.remove();
});

/* ---------- Einmalige Hinweise ---------- */
async function maybeHint() {
  V.hintT = null;
  if (DEMO || V.hintDone) return;
  if (!$('#ov2').classList.contains('hide') || !$('#ov').classList.contains('hide')) {
    V.hintT = setTimeout(maybeHint, 4000);
    return;
  }
  const n = planBooks().length;
  if (S.hint.drv === 'later' && !(DRV && DRV.on) && n >= 5) {
    V.hintDone = true;
    S.hint.drv = 'done';
    persist();
    if (await ask(t('ob.sichernFrage'), t('ob.sichernText'), t('ob.driveVerbinden'), t('allg.spaeter'))) driveOn();
    return;
  }
  const days = S.uiAt ? Math.round((Date.parse(today()) - Date.parse(S.uiAt)) / 864e5) : 0;
  if (S.ui === 'simple' && !S.hint.more && (n >= 10 || days >= 30)) {
    V.hintDone = true;
    S.hint.more = 1;
    persist();
    if (await ask(t('ob.mehrFrage'), t('ob.mehrText'), t('ob.alleZeigen'), t('allg.spaeter'))) setMode('all');
  }
}

/* ---------- Geführte Einrichtung ---------- */
const OBSRC = [
  ['aud', 'Audible'],
  ['spo', 'Spotify'],
  ['both', 'h.beides'],
  ['oth', 'src.oth']
];
function obSteps() {
  /* .38: kürzer – eigener Willkommens-Schritt, Tempo auf derselben Seite wie Hören/Lesen */
  const s = ['hi', 'src', 'books'];
  if (planBooks().some(b => b.status !== 'done')) s.push('prev');
  s.push('save');
  return s;
}
export function openOnboard(st?: any) {
  sheetOnly('ob');
  V.ob = st || {
    st: 'hi',
    src: S.defSrc || 'aud',
    day: 60,
    cp: 1,
    cn: 0,
    spq: S.spoQ || 12,
    med: S.defMed || 'hoer',
    seiten: S.leseTempo.perDay || 30,
    add: false
  };
  obShow();
}
function obApply() {
  const o = V.ob;
  if (!o) return;
  if (!S.onbAt) S.onbAt = today();
  const H = o.med !== 'lese';
  /* Etappe 14c: hören, lesen oder beides – bestimmt das Medium neuer Bücher und die Monatsaufgaben */
  S.defMed = o.med || 'hoer';
  if (o.med === 'lese' || o.med === 'beide') {
    S.qMed = o.med;
    S.leseTempo.perDay = o.seiten;
  }
  if (H) {
    S.defSrc = o.src === 'both' ? 'aud' : o.src;
    S.pm = 'own';
    S.perDay = o.day;
    if (o.src === 'aud' || o.src === 'both') S.cred = {n: o.cn, per: o.cp, k: curK()};
    if (o.src === 'spo' || o.src === 'both') S.spoQ = o.spq;
  }
  if (!S.ui) {
    S.ui = 'simple';
    S.uiT = 1;
    S.uiAt = today();
  }
  persist();
}
function obGo(dir: number) {
  const L = obSteps(),
    i = L.indexOf(V.ob.st);
  obApply();
  const j = i + dir;
  if (j < 0) return;
  if (j >= L.length) return obFinish();
  V.ob.st = L[j];
  V.ob.add = false;
  obShow();
}
export function obFinish(drv?: boolean) {
  if (!V.ob) return;
  obApply();
  S.onb = true;
  /* .38: ab jetzt einmalige Hinweise beim ersten Besuch der Reiter */
  if (!Array.isArray(S.hint.tp)) S.hint.tp = [];
  if (!S.onbAt) S.onbAt = today();
  if (S.hint.drv !== 'done') S.hint.drv = 'later';
  persist();
  closeSheet2();
  render();
  if (drv) driveOn();
  else setTimeout(tourAuto, 800); /* .39: danach einmal die Tour */
}
function prevHTML() {
  const p = computePlan(S.perDay),
    g = new Map();
  for (const x of p.res) {
    const e = g.get(x.k) || {n: 0, m: 0};
    e.n++;
    e.m += x.b.umfang - (x.b.stand || 0);
    g.set(x.k, e);
  }
  const rows = [...g]
    .sort((a, b) => a[0] - b[0])
    .slice(0, 8)
    .map(
      ([k, e]) =>
        `<li><span><b>${MN[k % 12]} ${Math.floor(k / 12)}</b><span class="meta">${tn('allg.buch', e.n, {n: e.n})} · ${hrs(e.m)}</span></span></li>`
    )
    .join('');
  const end = Math.max(...p.res.map((x: any) => x.k), curK());
  return `<p class="meta">${t('ob.prevIntro', {x: hm(S.perDay)})}</p><ul class="chg obprev">${rows}</ul>${g.size > 8 ? `<p class="meta">${t('ob.prevMehr', {n: g.size - 8})}</p>` : ''}<p>${t('ob.prevEnde', {m: MN[end % 12], y: Math.floor(end / 12)})}</p><p class="meta">${t('ob.prevSpaeter')}</p>`;
}
function obShow() {
  const o = V.ob,
    L = obSteps(),
    i = Math.max(0, L.indexOf(o.st)),
    nb = planBooks().length + S.books.filter(isWish).length,
    dots = `<div class="obdots" aria-label="${t('ob.schritt', {i: i + 1, n: L.length})}">${L.map((_, j) => `<i class="${j === i ? 'on' : j < i ? 'ok' : ''}"></i>`).join('')}</div>`,
    back = i ? `<button type="button" class="btn" id="obback">${t('allg.zurueck')}</button>` : '',
    nav = (lbl: string, pri = true) =>
      `<div class="acts obnav"><button type="button" class="btn${pri ? ' pri' : ''}" id="obnext">${lbl}</button>${back}</div>`;
  let h = '';
  if (o.st === 'hi') {
    h = `<h3>${t('ob.willkommen')}</h3>${dots}<p class="tagl">${t('ob.tagline')}</p>
  <ul class="obhi"><li>${t('ob.hi1')}</li><li>${t('ob.hi2')}</li><li>${t('ob.hi3')}</li></ul>
  <details class="bcd tvd"><summary><span class="bcn">▶ ${t('ob.video')}</span><span class="meta">1:45</span></summary><video class="tvid" controls playsinline preload="none" poster="media/teaser.${sprache()}.jpg" src="media/teaser.${sprache()}.mp4" aria-label="${t('ob.videoAl')}"></video></details>
  <p class="meta">${t('ob.privat')}</p>
  ${nav(t('ob.losGehts'))}
  <div class="acts"><button type="button" class="btn" data-demo>${t('ob.demo')}</button></div>
  <p class="meta"><a href="#" id="obdrv">${t('ob.schonGeraet')}</a> · <a href="#" data-guide>${t('h.anleitung')}</a></p>`;
  } else if (o.st === 'src') {
    const A = o.src === 'aud' || o.src === 'both',
      P = o.src === 'spo' || o.src === 'both';
    h = `<h3>${t('ob.duTitel')}</h3>${dots}
  <span class="lbl">${t('ob.medFrage')}</span>
  <div class="seg" id="obmed">${(
    [
      ['hoer', 'h.hoeren'],
      ['lese', 'h.lesen'],
      ['beide', 'h.beides']
    ] as const
  )
    .map(
      ([k, l]) =>
        `<button type="button" class="chip" data-obm="${k}" aria-pressed="${k === (o.med || 'hoer')}">${t(l)}</button>`
    )
    .join('')}</div>
  ${
    o.med === 'lese'
      ? ''
      : `<span class="lbl">${t('ob.woHoeren')}</span>
  <div class="seg" id="obsrc">${OBSRC.map(([k, l]) => `<button type="button" class="chip" data-obs="${k}" aria-pressed="${k === o.src}">${t(l as Schluessel)}</button>`).join('')}</div>`
  }
  ${o.med !== 'lese' && A ? `<details class="bcd obaud"${o.audOffen ? ' open' : ''}><summary><span class="bcn">${t('ob.audOpt')}</span></summary><div class="g2"><div><label class="f" for="obcp">${t('ob.audPro')}</label><input type="number" id="obcp" min="0" max="12" inputmode="numeric" value="${o.cp}"></div><div><label class="f" for="obcn">${t('ob.audUebrig')}</label><input type="number" id="obcn" min="0" max="99" inputmode="numeric" value="${o.cn}"></div></div></details>` : ''}
  ${o.med !== 'lese' && P ? `<label class="f" for="obspq">${t('ob.spoPro')}</label><input type="number" id="obspq" min="0" max="200" inputmode="numeric" value="${o.spq}">` : ''}
  ${
    o.med === 'lese'
      ? ''
      : `<label class="f" for="obt">${t('ob.hoerTag')} <b id="obv">${hm(o.day)} ${t('e.std')}</b></label>
  <input type="range" id="obt" min="15" max="300" step="15" value="${o.day}" class="rng" aria-label="${t('ob.hoerTagAl')}">`
  }
  ${
    o.med === 'hoer' || !o.med
      ? ''
      : `<label class="f" for="obsp">${t('ob.leseTag')} <b id="obspv">${o.seiten} ${t('e.seiten')}</b></label>
  <input type="range" id="obsp" min="5" max="150" step="5" value="${o.seiten}" class="rng" aria-label="${t('ob.leseTagAl')}">`
  }
  <p class="meta">${t('ob.tagInfo')}</p>
  ${nav(t('allg.weiter'))}`;
  } else if (o.st === 'books') {
    const B = S.books.filter(b => !b.reOf).slice(-6),
      LS = o.med === 'lese',
      form = o.add || !nb;
    h = `<h3>${t(nb ? 'ob.ersteBuecher' : 'ob.erstesBuch')}</h3>${dots}
  <p class="meta">${t(LS ? 'ob.erstesInfoL' : 'ob.erstesInfo')}</p>
  ${
    form
      ? `<div class="box obform"><label class="f" for="obtt">${t('f.titel')}</label><input type="text" id="obtt" autocomplete="off"><div class="g2"><div><label class="f" for="obta">${t('f.autor')}</label><input type="text" id="obta" autocomplete="off"></div><div><label class="f" for="obth">${t(LS ? 'csv.h.seiten' : 'csv.h.laenge')}</label><input type="number" id="obth" min="0" max="${LS ? 20000 : 200}" step="${LS ? 1 : 0.5}" inputmode="decimal"></div></div><div class="acts"><button type="button" class="btn pri" id="obtadd">${t('fab.titel')}</button></div></div>`
      : `<div class="acts"><button type="button" class="btn" id="obadd">${t('fab.tippen')}</button></div>`
  }
  <span class="lbl">${t('ob.oderScreens')}</span>
  <div class="acts"><span class="btn filebtn" id="obimp">${t('ob.import')}<input type="file" id="obf" accept="image/*" multiple aria-label="${t('ob.importAl')}"></span></div>
  ${nb ? `<p><b>${tn('ob.imPlan', nb, {n: nb})}</b></p><ul class="dl obbl">${B.map(b => `<li><span>${esc(b.title)}</span><small>${isWish(b) ? '🔖 ' + t('f.merkliste') : b.medium === 'lese' ? b.umfang + ' ' + t('e.seiten') : hrs(b.umfang)}</small></li>`).join('')}</ul>` : ''}
  ${nav(t(nb ? 'allg.weiter' : 'allg.spaeter'), !!nb)}`;
  } else if (o.st === 'prev') {
    h = `<h3>${t('ob.soPlan')}</h3>${dots}${prevHTML()}
  <div class="acts obnav"><button type="button" class="btn pri" id="obplan">${t('allg.uebernehmen')}</button><button type="button" class="btn" id="obnext">${t('ob.soLassen')}</button>${back}</div>`;
  } else {
    h = `<h3>${t('fs.save')}</h3>${dots}
  <p>${t('ob.driveText')}</p>
  <p class="meta">${t('ob.driveHinweis')}</p>
  <div class="acts obnav"><button type="button" class="btn pri" id="obdrvon">${t('ob.driveVerbinden')}</button><button type="button" class="btn" id="oblater">${t('allg.spaeter')}</button>${back}</div>
  <p class="meta">${t('ob.ohneDrive')}</p>`;
  }
  openSheet2(`<div class="ob">${h}</div>`);
}
function obAddBook() {
  const ti = $('#obtt').value.trim();
  if (!ti) {
    $('#obtt').setAttribute('aria-invalid', 'true');
    $('#obtt').focus();
    return;
  }
  const a = $('#obta').value.trim(),
    L = S.defMed === 'lese',
    x = +String($('#obth').value).replace(',', '.') || 0,
    umfang = L ? Math.round(x) : Math.round(x * 60),
    k = curK();
  change(
    () =>
      S.books.push(
        mk({
          title: ti,
          author: a,
          umfang,
          year: Math.floor(k / 12),
          month: (k % 12) + 1,
          ...(L ? {medium: 'lese'} : {src: S.defSrc})
        })
      ),
    ''
  );
  toast(t('m.hinzu', {t: ti}));
  V.ob.add = true; /* Eingabe bleibt offen für das nächste Buch */
  obShow();
  setTimeout(() => $('#obtt') && $('#obtt').focus(), 60);
}
function obPlan() {
  const q = computePlan(S.perDay);
  change(() => {
    q.res.forEach((x: any, i: number) => {
      x.b.year = Math.floor(x.k / 12);
      x.b.month = (x.k % 12) + 1;
      x.b.order = (i + 1) * 10;
    });
  }, t('ob.verteilt'));
  obGo(1);
}

export function init() {
  /* nach dem Screenshot-Import zurück in die Einrichtung */
  close2Hooks.push(() => {
    if (!V.obRes || V.ob) return;
    const r = V.obRes;
    setTimeout(() => {
      if (V.ob) return;
      if (!$('#ov2').classList.contains('hide')) return; /* z. B. Sammelband-Frage: später fortsetzen */
      V.obRes = null;
      openOnboard(r);
    }, 350);
  });
  $('#sh2').addEventListener('click', (e: any) => {
    if (!V.ob) return;
    const t = e.target,
      c = t.closest('[data-obs]');
    if (c) {
      V.ob.src = c.dataset.obs;
      obShow();
      return;
    }
    const cm = t.closest('[data-obm]');
    if (cm) {
      V.ob.med = cm.dataset.obm;
      obShow();
      return;
    }
    const id = t.id;
    if (id === 'obnext') obGo(1);
    else if (id === 'obback') obGo(-1);
    else if (id === 'obplan') obPlan();
    else if (id === 'obadd') {
      V.ob.add = true;
      obShow();
      setTimeout(() => $('#obtt') && $('#obtt').focus(), 60);
    } else if (id === 'obtadd') obAddBook();
    else if (id === 'obdrvon') obFinish(true);
    else if (id === 'oblater') obFinish();
    else if (id === 'obdrv') {
      e.preventDefault();
      V.ob = null;
      closeSheet2();
      driveOn();
    }
  });
  $('#sh2').addEventListener('keydown', (e: any) => {
    if (V.ob && e.key === 'Enter' && ['obtt', 'obta', 'obth'].includes(e.target.id)) {
      e.preventDefault();
      obAddBook();
    }
  });
  $('#sh2').addEventListener('input', (e: any) => {
    if (!V.ob) return;
    const id = e.target.id,
      v = +e.target.value;
    if (id === 'obt') {
      V.ob.day = v;
      $('#obv').textContent = hm(v) + ' ' + t('e.std');
    }
    if (id === 'obsp') {
      V.ob.seiten = v;
      $('#obspv').textContent = v + ' ' + t('e.seiten');
    }
    if (id === 'obcp') V.ob.cp = Math.max(0, Math.min(12, Math.round(v) || 0));
    if (id === 'obcn') V.ob.cn = Math.max(0, Math.min(99, Math.round(v) || 0));
    if (id === 'obspq') V.ob.spq = Math.max(0, Math.min(200, Math.round(v) || 0));
  });
  $('#sh2').addEventListener('change', (e: any) => {
    if (V.ob && e.target.id === 'obf') {
      const f = [...e.target.files];
      e.target.value = '';
      if (!f.length) return;
      obApply();
      V.obRes = {...V.ob, st: 'books', add: false};
      V.ob = null;
      runImport(f);
    }
  });
  $('#list').addEventListener('click', (e: any) => {
    if (e.target.closest('#obopen')) openOnboard();
  });
  /* Ansicht umschalten, weitere Einstellungen */
  $('#vset').addEventListener('click', (e: any) => {
    const u = e.target.closest('[data-ui]');
    if (u) {
      setMode(u.dataset.ui);
      toast(
        t(u.dataset.ui === 'simple' ? 'ob.einfach' : u.dataset.ui === 'custom' ? 'ui.customToast' : 'ob.alleSichtbar')
      );
      return;
    }
    const gr = e.target.closest('[data-gr]');
    if (gr) {
      const g = gr.dataset.gr as Gruppe;
      S.uiF = GRUPPEN.filter(x => (x === g ? gr.checked : S.uiF.includes(x)));
      S.uiT = Date.now();
      persist();
      render();
      return;
    }
    if (e.target.id === 'advb') {
      document.body.classList.toggle('advon');
      uiRender();
    }
  });
  /* Erste Schritte */
  $('#fsb').addEventListener('click', (e: any) => {
    const b = e.target.closest('[data-fs]');
    if (!b) return;
    const k = b.dataset.fs;
    if (k === 'book') openSheet(null);
    else if (k === 'done') toast(t('fs.doneTipp'));
    else if (k === 'stand') toast(t('fs.standTipp'));
    else if (k === 'weg') {
      S.hint.fs = 1;
      persist();
      renderFirst();
    } else {
      V.tab = 'set';
      setTab();
      guideGo({tab: 'set', open: 'Speichern'});
    }
  });
}
