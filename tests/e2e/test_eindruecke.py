"""hardcover-ideen, Teil 2b: Eindrücke als freie Tags – im Buch bei den Chips, Vorschläge, Filter in der Merkliste
(Eindruck × Format × Länge), alte Sicherungen und Export, 320 px DE/EN/RU."""
import json

import pytest
from conftest import add_books

WY, WM = 2199, 12
MEHR = "document.querySelectorAll('#shc details.fmore').forEach(d => d.open = true)"


def _merk(pg):
    add_books(pg, [
        {'id': 'h1', 'title': 'Kurzes Hörbuch', 'umfang': 300, 'year': WY, 'month': WM, 'eindr': ['spannend']},
        {'id': 'h2', 'title': 'Langes Hörbuch', 'umfang': 900, 'year': WY, 'month': WM},
        {'id': 'l1', 'title': 'Kurzes E-Book', 'umfang': 200, 'medium': 'lese', 'fmt': 'ebook', 'year': WY, 'month': WM},
        {'id': 'l2', 'title': 'Dicker Roman', 'umfang': 600, 'medium': 'lese', 'year': WY, 'month': WM, 'eindr': ['duester']}])


def test_freie_eindruecke_im_buch_bleiben_beim_antippen_der_chips(app):
    pg = app(ruhig=True); pg.ev("bz.setMode('all')")
    _merk(pg)
    pg.ev("bz.openSheet('h1')"); pg.ev(MEHR)
    pg.fill('#f_eii', 'schnell, Episch'); pg.press('#f_eii', 'Enter'); pg.wait_for_timeout(100)
    assert pg.ev("bz.draft.eindr") == ['spannend', 'schnell', 'Episch']
    assert pg.ev("[...document.querySelectorAll('#f_ei #f_eif [data-ei]')].map(c => c.textContent)") == ['schnell', 'Episch']
    # feste Chips antippen: freie bleiben (bearbeiten.ts, gezielte Anpassung)
    pg.click('#f_ei [data-ei="duester"]'); pg.click('#f_ei [data-ei="spannend"]'); pg.wait_for_timeout(100)
    assert pg.ev("bz.draft.eindr") == ['duester', 'schnell', 'Episch']
    # freien Chip antippen: heraus, noch einmal: wieder drin
    pg.click('#f_eif [data-ei="Episch"]')
    assert pg.ev("bz.draft.eindr") == ['duester', 'schnell']
    pg.click('#f_eif [data-ei="Episch"]')
    assert pg.ev("bz.draft.eindr") == ['duester', 'schnell', 'Episch']
    pg.click('#f_save'); pg.wait_for_timeout(200)
    pg.reload(); pg.wait_for_function('window.bz && bz.S')
    assert pg.ev("bz.find('h1').eindr") == ['duester', 'schnell', 'Episch']
    # Vorschlag in einem anderen Buch, ohne Doppelte
    pg.ev("bz.openSheet('h2')"); pg.ev(MEHR)
    assert pg.ev("[...document.querySelectorAll('#f_eivor [data-einew]')].map(c => c.dataset.einew)") == ['Episch', 'schnell']
    pg.click('#f_eivor [data-einew="schnell"]'); pg.wait_for_timeout(100)
    pg.fill('#f_eii', 'SCHNELL'); pg.click('#f_eiok'); pg.wait_for_timeout(100)
    assert pg.ev("bz.draft.eindr") == ['schnell']
    pg.click('#f_save'); pg.wait_for_timeout(200)
    assert not pg.errors


def test_alte_sicherung_und_export_mit_freien_eindruecken(app):
    pg = app(ruhig=True); pg.ev("bz.setMode('all')")
    alt = {'app': 'buchzeit', 'v': 2, 'exported': '2026-11-01', 'set': {'gam': False},
           'books': [{'id': 'a', 'title': 'Alt', 'umfang': 300, 'year': 2026, 'month': 12, 'eindr': ['lustig', 'unbekannt-alt']}]}
    pg.ev(f"(bz.importText({json.dumps(json.dumps(alt))}), 0)"); pg.wait_for_timeout(150)
    pg.click('#cfok'); pg.wait_for_timeout(300)
    assert pg.ev("bz.find('a').eindr") == ['lustig', 'unbekannt-alt']       # nichts geht verloren
    pg.ev("bz.change(() => { bz.find('a').eindr = ['schnell', 'lustig'] }, '')")
    d = json.loads(pg.ev("bz.exportText()"))
    assert d['books'][0]['eindr'] == ['schnell', 'lustig']
    pg.ev(f"(bz.importText({json.dumps(json.dumps(d))}), 0)"); pg.wait_for_timeout(150)
    pg.click('#cfok'); pg.wait_for_timeout(300)
    assert pg.ev("bz.find('a').eindr") == ['lustig', 'schnell']             # feste zuerst, freie dahinter
    assert not pg.errors


def test_merkliste_filter_eindruck_format_laenge_kombiniert(app):
    pg = app(ruhig=True); pg.ev("bz.setMode('all')")
    _merk(pg)
    pg.ev("bz.change(() => { bz.find('h2').eindr = ['schnell']; bz.find('l1').eindr = ['schnell']; bz.find('l1').gift = true }, '')")
    pg.ev("bz.showTab('wish')"); pg.wait_for_timeout(150)
    pg.click('#mf [data-flauf]')
    ids = lambda: pg.ev("[...document.querySelectorAll('#wlist [data-wid]')].map(r => r.dataset.wid)")
    assert sorted(ids()) == ['h1', 'h2', 'l1', 'l2']
    opts = pg.ev("[...document.querySelectorAll('#mf_ei option')].map(o => o.value)")
    assert sorted(opts) == ['', 'duester', 'schnell', 'spannend'], opts
    pg.select_option('#mf_ei', 'schnell'); pg.wait_for_timeout(100)
    assert sorted(ids()) == ['h2', 'l1']
    pg.select_option('#mf_laenge', 'kurz'); pg.wait_for_timeout(100)
    assert ids() == ['l1']
    pg.select_option('#mf_format', 'hoer'); pg.wait_for_timeout(100)
    assert ids() == [] and pg.ev("!!document.querySelector('#wres .wcnt')")
    pg.select_option('#mf_laenge', 'lang'); pg.wait_for_timeout(100)
    assert ids() == ['h2']
    pg.select_option('#mf_ei', ''); pg.select_option('#mf_format', 'lese'); pg.wait_for_timeout(100)
    assert ids() == ['l2']
    # mit den Chips oben kombinierbar
    pg.select_option('#mf_laenge', ''); pg.click('#wfi [data-wf="gift"]'); pg.wait_for_timeout(100)
    assert ids() == ['l1']
    assert not pg.errors


def test_einfach_ohne_filterzeile(app):
    pg = app(ruhig=True); pg.ev("bz.setMode('simple')")
    _merk(pg)
    pg.ev("bz.showTab('wish')"); pg.wait_for_timeout(150)
    assert not pg.ev("!!document.getElementById('mf')") and not pg.ev("!!document.getElementById('lsov')")
    pg.fill('#wq', 'gibt es nicht'); pg.wait_for_timeout(100)
    assert pg.ev("document.querySelectorAll('#wres [data-wid]').length") == 0          # Suche geht auch ohne Filter
    assert not pg.errors


@pytest.mark.parametrize('lang', ['de', 'en', 'ru'])
def test_eindruecke_320px(app, lang):
    pg = app(width=320, height=700, ruhig=True)
    pg.ev(f"bz.setzeSprache('{lang}')"); pg.ev("bz.setMode('all')")
    _merk(pg)
    pg.ev("bz.change(() => { bz.find('h1').eindr = ['spannend', 'sehr schnell erzählt', 'episch'] }, '')")
    pg.ev("bz.showTab('wish')"); pg.wait_for_timeout(150)
    ueber = """(sel) => [...document.querySelectorAll(sel)].filter(e => e.getBoundingClientRect().right > innerWidth + .5).length"""
    pg.click('#mf [data-flauf]')
    assert pg.evaluate(ueber, '#mf select') == 0, lang
    assert pg.ev("document.documentElement.scrollWidth") == 320
    pg.ev("bz.openSheet('h2')"); pg.ev(MEHR); pg.wait_for_timeout(100)
    assert pg.evaluate(ueber, '#f_ei .chip, #f_eiw .chip, #f_eiw input, #f_eiw .btn') == 0, lang
    assert pg.ev("document.getElementById('f_eii').placeholder") == pg.ev("bz.tr('ei.ph')")
    assert pg.ev("document.documentElement.scrollWidth") == 320
    assert not pg.errors
