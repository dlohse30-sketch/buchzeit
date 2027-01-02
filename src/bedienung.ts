/* BuchZeit – bedienung: gemeinsame Bedienung: ↶, kleine Schalter, Fokus in Fenstern, Zurück-Taste (Etappe 54) */

import {speedLog} from './grundlagen.js';
import {render, renderHero} from './anschluss.js';
import {closeSheet} from './buchfenster.js';
import {DATEN} from './datenaustausch.js';
import {closeSheet2} from './fenster.js';
import {$, S, persist, spT} from './grundlagen.js';
import {renderList} from './planansicht.js';
import {undo} from './speichern.js';

export function init() {
  $('#undo').addEventListener('click', undo);
  $('#tundo').addEventListener('click', () => {
    $('#toast').classList.add('hide');
    undo();
  });
  document.addEventListener('change', e => {
    if (e.target.id === 'fabimp') {
      const f = [...e.target.files];
      e.target.value = '';
      if (!f.length) return;
      closeSheet2();
      DATEN.importieren('screenshot', f);
    }
  });
  $('#tellask').addEventListener('change', (e: any) => {
    S.tellAsk = e.target.checked;
    persist();
  });
  $('#gedan').addEventListener('change', (e: any) => {
    S.gedAn = e.target.checked;
    persist();
    renderList();
  });
  $('#pcov').addEventListener('change', (e: any) => {
    S.pcov = e.target.checked;
    persist();
    render();
  });
  $('#spd').addEventListener('input', (e: any) => {
    S.speed = Math.round(+e.target.value * 100) / 100;
    speedLog();
    $('#spdv').textContent = spT();
    persist();
    renderHero();
  });
  (() => {
    const ovs = [...document.querySelectorAll('.ov')],
      /* alles außer den Fenstern und der Meldungszeile (Probemodus-Leiste, Hinweisbanner …) */
      bg = () =>
        [...document.body.children].filter(
          el =>
            !el.classList.contains('ov') &&
            !['toast', 'tourb', 'tourhl'].includes(el.id) /* .43: Tour im Fenster bleibt bedienbar */
        );
    const back = new Map();
    let lastOpen = new Set<Element>();
    const sync = () => {
      const open = ovs.filter(o => !o.classList.contains('hide'));
      for (const o of open) if (!lastOpen.has(o)) back.set(o, document.activeElement);
      const any = open.length > 0;
      for (const el of bg()) el.inert = any;
      for (const o of lastOpen)
        if (!open.includes(o)) {
          const el = back.get(o);
          back.delete(o);
          if (el && el.isConnected && !el.closest('.ov.hide')) {
            try {
              el.focus({preventScroll: true});
            } catch (x) {}
          }
        }
      const top = open.includes($('#cf')) ? $('#cf') : open[open.length - 1];
      for (const o of ovs) o.inert = !!top && o !== top && !o.classList.contains('hide');
      if (top && !top.contains(document.activeElement)) {
        const f = top.querySelector('.sh');
        if (f) {
          f.tabIndex = -1;
          try {
            f.focus({preventScroll: true});
          } catch (x) {}
        }
      }
      /* Fenster nach seiner Überschrift benennen (statt „Vorschau“/„Buch“) */
      for (const o of open) {
        const sh = o.querySelector('.sh'),
          h = sh && sh.querySelector('h2, h3');
        if (!h || !h.textContent.trim()) continue;
        if (!h.id) h.id = (sh.id || o.id) + '_t';
        sh.setAttribute('aria-labelledby', h.id);
        sh.removeAttribute('aria-label');
      }
      lastOpen = new Set(open);
    };
    /* Tab am Ende des Fensters springt wieder an den Anfang (und umgekehrt) */
    document.addEventListener('keydown', e => {
      if (e.key !== 'Tab') return;
      const open = ovs.filter(o => !o.classList.contains('hide'));
      const top = open.includes($('#cf')) ? $('#cf') : open[open.length - 1];
      if (!top) return;
      const F = [
        ...top.querySelectorAll('button, [href], input, select, textarea, summary, [tabindex]:not([tabindex="-1"])')
      ].filter(x => !x.disabled && x.getClientRects().length && !x.closest('[inert]'));
      if (!F.length) return;
      const i = F.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) {
        e.preventDefault();
        F[F.length - 1].focus();
      } else if (!e.shiftKey && (i === F.length - 1 || i < 0)) {
        e.preventDefault();
        F[0].focus();
      }
    });
    const mo = new MutationObserver(sync);
    ovs.forEach(o => {
      mo.observe(o, {attributes: true, attributeFilter: ['class']});
      const sh = o.querySelector('.sh');
      if (sh) mo.observe(sh, {childList: true});
    });
  })();
  /* Zurück-Taste schließt das oberste Fenster: ein eigener Verlaufseintrag {bzSheet: 1}, solange ein Fenster offen ist.
     30.12.: Maßgeblich ist der echte Verlauf (history.state.bzSheet), nicht ein eigener Merker – und solange ein
     history.back() noch unterwegs ist (es wirkt verzögert), wird nichts Neues angelegt; abgeglichen wird erst nach dem
     popstate. Vorher konnte ein Fensterwechsel innerhalb dieser Lücke (z. B. Suche zu → „Kein Cover“ auf) die Zählung
     verschieben, und das nächste Schließen sprang aus der App heraus. */
  (() => {
    let skip = false;
    const oben = () => {
      try {
        return !!(history.state && history.state.bzSheet);
      } catch (e) {
        return false;
      }
    };
    const ovs = () => [...document.querySelectorAll('.ov')].filter(o => !o.classList.contains('hide'));
    const closeTop = () => {
      const o = ovs();
      if (!o.length) return;
      const t = o.includes($('#cf')) ? $('#cf') : o[o.length - 1];
      if (t.id === 'cf') $('#cfno').click();
      else if (t.id === 'ov') closeSheet();
      else {
        const x = t.querySelector('[data-close]');
        if (x) x.click();
        else closeSheet2();
      }
    };
    const sync = () => {
      if (skip) return; /* ein history.back() ist unterwegs: nach dem popstate neu abgleichen */
      const open = ovs().length > 0,
        o = oben();
      if (open && !o) {
        try {
          history.pushState({bzSheet: 1}, '');
        } catch (e) {}
      } else if (!open && o) {
        skip = true;
        try {
          history.back();
        } catch (e) {
          skip = false;
        }
      }
    };
    window.addEventListener('popstate', () => {
      if (skip) {
        /* unser eigenes Zurück ist angekommen – inzwischen kann wieder ein Fenster offen sein */
        skip = false;
        sync();
        return;
      }
      /* Zurück-Taste: unser Eintrag ist weg, aber ein Fenster ist noch offen → oberstes schließen */
      if (oben() || !ovs().length) return;
      closeTop();
      setTimeout(sync, 350);
    });
    /* Escape schließt das oberste Fenster */
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && ovs().length) {
        e.preventDefault();
        closeTop();
      }
    });
    const mo = new MutationObserver(() => setTimeout(sync, 0));
    document.querySelectorAll('.ov').forEach(o => mo.observe(o, {attributes: true, attributeFilter: ['class']}));
  })();
}
