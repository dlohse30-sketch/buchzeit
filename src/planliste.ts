/* BuchZeit – planliste: die Liste im Plan: antippen, abhaken, ziehen, verschieben, Filter, Monate blättern (Etappe 54) */
import {openStand} from './anschluss.js';
import {goMonth, showMonth, placeNear} from './planhelfer.js';
import {saveLocal} from './anschluss.js';
import {openSheet} from './anschluss.js';
import {render} from './anschluss.js';
import {GERAET} from './ablage.js';

import {BuchAbgehaktEvent, EREIGNISSE} from './ereignisse.js';
import {$, MN, S, endOrder, find, inMonth, kOf, today, view, ymi} from './grundlagen.js';

import {leseSheet} from './lesetagebuch.js';
import {Book} from './modell.js';
import {renderList} from './planansicht.js';
import {setTab} from './reiter.js';
import {change} from './speichern.js';
import {t} from './sprache.js';
import {PLAN_Z, V} from './zustand.js';
/* Ansage nach dem Verschieben: welches Buch, welcher Platz in welchem Monat (Bildschirmleser lesen die Meldung vor) */
export function moveMsg(b: Book) {
  const mb = inMonth(b.year, b.month);
  return t('m.platz', {
    t: b.title || t('allg.buch'),
    i: mb.indexOf(b) + 1,
    n: mb.length,
    m: MN[b.month - 1],
    y: b.year
  });
}
export function moveStep(b: any, dir: number) {
  const mb = inMonth(b.year, b.month),
    i = mb.indexOf(b),
    nb = mb[i + dir];
  change(
    () => {
      if (nb) {
        const o = b.order;
        b.order = nb.order;
        nb.order = o;
      } else {
        let k = kOf(b) + dir;
        b.year = Math.floor(k / 12);
        b.month = (k % 12) + 1;
        const o = inMonth(b.year, b.month).map(x => x.order);
        b.order = dir < 0 ? (o.length ? Math.max(...o) : 0) + 1000 : (o.length ? Math.min(...o) : 0) - 1000;
      }
    },
    () => moveMsg(b)
  );
}

/* ---------- Liste: Tippen, Abhaken, Ziehen ---------- */
export let list: any;

export let drag: any = null;
export const clearMarks = () => document.querySelectorAll('.db,.da').forEach(x => x.classList.remove('db', 'da'));

export function endDrag(e: any) {
  if (!drag || e.pointerId !== drag.pid) return;
  const {row, id, tgt, after} = drag;
  drag = null;
  row.classList.remove('dragging');
  row.style.transform = '';
  clearMarks();
  const b = find(id);
  if (!tgt || !b) return;
  if (tgt.classList.contains('add')) {
    const [y, m] = tgt.dataset.ym.split('-').map(Number);
    change(
      () => {
        b.order = endOrder(y, m, b.id);
        b.year = y;
        b.month = m;
      },
      () => moveMsg(b)
    );
  } else {
    const t = find(tgt.dataset.id);
    if (!t || t.id === id) return;
    change(
      () => placeNear(b, t, after),
      () => moveMsg(b)
    );
  }
}

export function init() {
  list = $('#list');
  list.addEventListener('click', (e: any) => {
    if (e.target.closest('#past')) {
      PLAN_Z.showPast = !PLAN_Z.showPast;
      renderList();
      return;
    }
    if (e.target.closest('#qwish')) {
      V.wq = PLAN_Z.query;
      V.wmode = 'list';
      V.wf = 'all';
      V.tab = 'wish';
      setTab();
      render();
      window.scrollTo({top: document.querySelector('nav.tabs').offsetTop});
      return;
    }
    const q = e.target.closest('[data-q]');
    if (q) {
      S.col[q.dataset.q] = !S.col[q.dataset.q];
      saveLocal();
      renderList();
      return;
    }
    const add = e.target.closest('.add');
    if (add) {
      const [y, m] = add.dataset.ym.split('-').map(Number);
      openSheet(null, {year: y, month: m});
      return;
    }
    const row = e.target.closest('.row');
    if (!row) return;
    const b = find(row.dataset.id);
    if (!b) return;
    if (e.target.closest('[data-stand]')) {
      if (b.medium === 'lese') leseSheet(b.id);
      else openStand(b.id);
      return;
    }
    if (e.target.closest('[data-ck]')) {
      const was = b.status === 'done';
      change(
        () => {
          if (was) {
            b.status = 'open';
            b.stand = 0;
            b.done = '';
          } else {
            b.status = 'done';
            b.stand = b.umfang;
            b.done = today();
            b.upd = today();
          }
        },
        was ? t('m.wiederOffen', {t: b.title}) : t('m.abgehakt', {t: b.title})
      );
      /* .41/.44: abgehakt melden (die Tier-Listen bieten dann „Einordnen“ an) */
      if (!was) EREIGNISSE.melden(new BuchAbgehaktEvent(b.id, today(), b.medium === 'lese' ? 'lese' : 'hoer'));
      return;
    }
    if (e.target.closest('[data-ed]')) openSheet(b.id);
  });
  list.addEventListener('pointerdown', (e: any) => {
    const g = e.target.closest('[data-grip]');
    if (!g) return;
    e.preventDefault();
    const row = g.closest('.row');
    drag = {row, id: row.dataset.id, y0: e.pageY, pid: e.pointerId, tgt: null, after: false};
    try {
      g.setPointerCapture(e.pointerId);
    } catch (x) {}
    row.classList.add('dragging');
  });
  list.addEventListener('pointermove', (e: any) => {
    if (!drag || e.pointerId !== drag.pid) return;
    if (e.clientY < 90) scrollBy(0, -14);
    else if (e.clientY > innerHeight - 90) scrollBy(0, 14);
    drag.row.style.transform = `translateY(${e.pageY - drag.y0}px)`;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const t = el && (el.closest('.row:not(.dragging)') || el.closest('.add'));
    clearMarks();
    drag.tgt = t || null;
    if (!t) return;
    const r = t.getBoundingClientRect();
    drag.after = t.classList.contains('row') && e.clientY > r.top + r.height / 2;
    t.classList.add(drag.after ? 'da' : 'db');
  });
  list.addEventListener('pointerup', endDrag);
  list.addEventListener('pointercancel', endDrag);
  $('#chips').addEventListener('click', (e: any) => {
    const c = e.target.closest('[data-f]');
    if (!c) return;
    PLAN_Z.filter = c.dataset.f;
    for (const x of document.querySelectorAll('#chips [data-f]'))
      x.setAttribute('aria-pressed', String(x.dataset.f === PLAN_Z.filter));
    renderList();
  });
  $('#q').addEventListener('input', (e: any) => {
    PLAN_Z.query = e.target.value;
    renderList();
  });
  $('#prev').addEventListener('click', () => goMonth(ymi(view.y, view.m) - 1));
  $('#next').addEventListener('click', () => goMonth(ymi(view.y, view.m) + 1));
  $('#mname').addEventListener('click', showMonth);
  /* Etappe 19: „Details“ startet immer zugeklappt (weniger Scrollen) */
  $('#hdet').addEventListener('toggle', () => {
    try {
      GERAET.textSetzen('buchzeit.det', $('#hdet').open ? '1' : '0');
    } catch (e) {}
  });
  $('#pace').addEventListener('click', (e: any) => {
    const g = e.target.closest('[data-go]');
    if (g) {
      goMonth(+g.dataset.go);
      showMonth();
    }
  });
  list.addEventListener('keydown', (e: any) => {
    const g = e.target.closest('[data-grip]');
    if (!g || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
    e.preventDefault();
    const id = g.closest('.row').dataset.id,
      b = find(id);
    if (!b) return;
    moveStep(b, e.key === 'ArrowUp' ? -1 : 1);
    requestAnimationFrame(() => {
      const n = document.querySelector(`.row[data-id="${CSS.escape(id)}"] [data-grip]`);
      if (n) n.focus();
    });
  });
}
