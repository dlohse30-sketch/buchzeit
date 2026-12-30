"""hardcover-ideen, Teil 3: Erscheinungskalender – Fenster über „Alle anzeigen“ am Kasten „Bald erscheint“."""
import json

import pytest
from conftest import add_books

WY, WM = 2199, 12   # Merkliste (modell.ts: WY/WM)


def _buecher(pg):
    add_books(pg, [
        {'id': 'm3', 'title': 'März-Band', 'series': 'Saga 62', 'umfang': 300, 'rel': '2027-03-10', 'year': 2027, 'month': 1},
        {'id': 'j2', 'title': 'Januar B', 'umfang': 300, 'rel': '2027-01-20', 'year': WY, 'month': WM},
        {'id': 'j1', 'title': 'Januar A', 'umfang': 300, 'rel': '2027-01-05', 'year': 2027, 'month': 1},
        {'id': 'alt', 'title': 'Schon erschienen', 'umfang': 300, 'rel': '2026-10-01', 'year': 2026, 'month': 11},
        {'id': 'fe', 'title': 'Fertig', 'umfang': 300, 'rel': '2027-02-01', 'status': 'done', 'done': '2026-11-01',
         'year': 2026, 'month': 11},
        {'id': 'oh', 'title': 'Saga ohne Termin', 'series': 'Saga 63', 'umfang': 300, 'year': WY, 'month': WM},
        {'id': 'of', 'title': 'Fremd ohne Termin', 'series': 'Andere 2', 'umfang': 300, 'year': WY, 'month': WM}])
    pg.ev("bz.folgen('Saga', 'merk')")


def _oeffnen(pg):
    pg.ev("bz.showTab('series')"); pg.wait_for_timeout(150)
    pg.click('#vser #baldalle'); pg.wait_for_timeout(150)


def test_kalender_reihenfolge_einordnung_und_ohne_termin_am_ende(app):
    pg = app(ruhig=True)
    _buecher(pg)
    vorher = pg.ev("JSON.stringify(bz.S.books)")
    _oeffnen(pg)
    r = pg.ev("""(() => ({monate: [...document.querySelectorAll('#ekw h4.ekm')].map(h => h.id || h.textContent),
        ids: [...document.querySelectorAll('#ekw [data-ek]')].map(li => li.dataset.ek),
        frueh: !!document.querySelector('#ekw [data-ek="m3"] .w2'),
        merk: document.querySelector('#ekw [data-ek="j2"] .meta').textContent,
        plan: document.querySelector('#ekw [data-ek="j1"] .meta').textContent}))()""")
    assert len(r['monate']) == 3 and r['monate'][-1] == 'ekohne', r
    assert r['ids'] == ['j1', 'j2', 'm3', 'oh'], r          # chronologisch, Vergangenes/Fertiges/Fremdes fehlt
    assert r['frueh'] and r['merk'] == pg.ev("bz.tr('f.merkliste')")
    assert pg.ev("bz.tr('ek.imPlan', {m: ''})").strip(': ') in r['plan']
    assert pg.ev("JSON.stringify(bz.S.books)") == vorher   # nur Anzeige
    with pg.expect_download() as d:
        pg.click('#ekw [data-relics=j1]')
    assert d.value.suggested_filename.endswith('.ics')
    assert not pg.errors


def test_kalender_leer_und_ohne_termin_ignoriert_ohne_folgen(app):
    pg = app(ruhig=True)
    add_books(pg, [{'id': 'oh', 'title': 'Ohne', 'series': 'Saga 63', 'umfang': 300, 'year': WY, 'month': WM}])
    pg.ev("bz.ERSCHEINUNGEN.oeffnen()"); pg.wait_for_timeout(100)
    assert pg.ev("!!document.getElementById('ekleer') && !document.getElementById('ekohne')")
    assert not pg.errors


@pytest.mark.parametrize('lang', ['de', 'en', 'ru'])
def test_kalender_320px(app, lang):
    pg = app(width=320, height=700, ruhig=True)
    pg.ev(f"bz.setzeSprache('{lang}')")
    _buecher(pg)
    _oeffnen(pg)
    r = pg.ev("""(() => ({breit: document.documentElement.scrollWidth,
        ueber: [...document.querySelectorAll('#sh2 li, #sh2 h4, #sh2 button, #vser #baldalle')]
          .filter(e => e.getBoundingClientRect().right > innerWidth + .5).length,
        titel: document.querySelector('#sh2 h3').textContent}))()""")
    assert r['breit'] == 320 and r['ueber'] == 0, (lang, r)
    assert r['titel'] == pg.ev("bz.tr('ek.titel')"), (lang, r)
    assert not pg.errors


@pytest.mark.parametrize('lang', ['de', 'en', 'ru'])
def test_was_ist_neu_30_8_sichtbar_320px(app, lang):
    pg = app(width=320, height=700); pg.ev(f"bz.setzeSprache('{lang}')")
    add_books(pg, [{'id': 'a', 'title': 'Buch', 'umfang': 300, 'year': 2026, 'month': 11}])
    pg.ev("bz.S.gam=false;bz.change(()=>{},'');localStorage.setItem('buchzeit.seen','2026.12.30.7')")
    pg.reload(); pg.wait_for_function('window.bz && bz.S'); pg.wait_for_timeout(2600)
    t = pg.ev("document.querySelector('#ov2').classList.contains('hide') ? '' : document.querySelector('#sh2').innerText")
    for i in range(3):
        soll = pg.ev(f"(() => {{ const p = bz.NEWS.find(n => n.v === '2026.12.30.8').p[{i}]; return ({{de: p.t, en: p.en, ru: p.ru}})['{lang}'] }})()")
        assert soll[:30] in t, (lang, i, soll[:30], t[:400])
    r = pg.ev("""(() => ({breit: document.documentElement.scrollWidth,
        ueber: [...document.querySelectorAll('#sh2 li, #sh2 button')].filter(e => e.getBoundingClientRect().right > innerWidth + .5).length,
        zeig: document.querySelectorAll('#sh2 [data-ngo]').length}))()""")
    # „Zeigen“-Knöpfe aller Versionen seit 30.7 (spätere Versionen kommen dazu), 30.8 selbst hat zwei
    assert pg.ev("bz.NEWS.find(n => n.v === '2026.12.30.8').p.filter(p => p.go).length") == 2
    zeig = pg.ev("bz.NEWS.filter(n => bz.newsUser(n) && bz.vKey(n.v) > bz.vKey('2026.12.30.7')).flatMap(n => n.p).filter(p => p.go).length")
    assert r == {'breit': 320, 'ueber': 0, 'zeig': zeig}, (lang, r)
    assert not pg.errors
