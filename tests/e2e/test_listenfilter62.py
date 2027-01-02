"""Etappe 62: Listen in drei Zeilen, „Danke“ mit Rückmeldung, dieselbe Filterleiste in Listen und Plan"""
import pytest
from conftest import add_books
from test_bekommen import setup
from test_merkliste import ym


@pytest.mark.parametrize('lang', ['de', 'en', 'ru'])
def test_drei_zeilen_320px(app, lang):
    pg = app(width=320, height=700, ruhig=True); pg.ev(f"bz.setzeSprache('{lang}')"); setup(pg)
    add_books(pg, [{'id': 'm', 'title': 'Für später', 'umfang': 300, **ym(pg, 1)}]); pg.ev("bz.change(() => bz.toWish(bz.find('m')), '')")
    pg.ev("bz.showTab('wish')"); pg.wait_for_timeout(150)
    assert pg.ev("document.querySelector('[data-wm=list]').getAttribute('aria-pressed')") == 'true'      # Start: Merkliste
    y = pg.ev("Object.fromEntries([...document.querySelectorAll('#wmode [data-wm]')].map(b => [b.dataset.wm, Math.round(b.getBoundingClientRect().top)]))")
    assert y['all'] < y['list'] < y['gift'] == y['got'] == y['tell']
    nav = pg.ev("document.querySelector('nav.tabs').getBoundingClientRect().bottom")
    assert y['all'] - nav >= 8                                                # klebt nicht mehr an der Reiterleiste
    for wm in ('all', 'list', 'gift', 'got', 'tell'):
        pg.click(f'[data-wm={wm}]'); pg.wait_for_timeout(120)
        assert pg.ev("document.querySelectorAll('#vwish .fl').length") == 1, wm
        pg.click('#vwish [data-flauf]')
        assert pg.ev("document.documentElement.scrollWidth") == 320, (lang, wm)
        assert pg.ev("[...document.querySelectorAll('#vwish .fl select, #vwish .fl button')].every(e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= 320.5; })"), (lang, wm)
        pg.click('#vwish [data-flauf]')
    assert not pg.errors


def test_von_wem_und_geschenkstand(app):
    pg = app(ruhig=True); setup(pg)
    pg.ev("bz.showTab('wish')"); pg.click('[data-wm=tell]'); pg.click('#gef [data-flauf]')
    ids = lambda: pg.ev("[...new Set([...document.querySelectorAll('#wres [data-wid]')].map(e => e.dataset.wid))].sort().join('')")
    assert ids() == 'abc'
    pg.select_option('#gef_von', 'Oma'); assert ids() == 'c'
    pg.select_option('#gef_von', ''); pg.select_option('#gef_geschenk', 'rueck'); assert ids() == 'b'
    pg.click('[data-wm=got]'); pg.wait_for_timeout(100); assert ids() == 'b'          # Filter gilt für beide Geschenk-Ansichten
    pg.click('#gef [data-flleer]'); assert ids() == 'abc'
    pg.click('[data-wm=all]'); pg.click('#ab [data-flauf]'); pg.select_option('#ab_von', 'Christina')
    assert pg.ev("[...document.querySelectorAll('#ablist [data-abid]')].map(e => e.dataset.abid).sort().join('')") == 'ab'
    assert not pg.errors


def test_danke_dann_rueckmeldung_dann_erledigt(app):
    pg = app(ruhig=True); setup(pg)
    pg.ev("bz.showTab('wish')"); pg.click('[data-wm=tell]')
    t = pg.text_content('#wres'); assert t.index('Danke sagen') < t.index('Wie war’s?')
    pg.ev("bz.change(() => { const b = bz.find('b'); b.thankAt = b.toldAt = bz.today(); bz.find('a').thankAt = bz.find('c').thankAt = bz.today(); }, '')"); pg.wait_for_timeout(150)
    t = pg.text_content('#wres'); assert 'Danke sagen' not in t and 'Wie war’s?' not in t and 'Erledigt' in t
    assert pg.ev("document.querySelector('[data-wm=tell] small')") is None         # nichts offen: keine Zahl


def test_plan_filter_kombinierbar(app):
    pg = app(ruhig=True)
    add_books(pg, [{'id': 'h', 'title': 'Hören offen', 'umfang': 300, 'src': 'aud', **ym(pg, 0)},
                   {'id': 'l', 'title': 'Lesen offen', 'umfang': 300, 'medium': 'lese', 'src': 'kauf', 'tags': ['Urlaub'], **ym(pg, 0)},
                   {'id': 'r', 'title': 'Läuft', 'umfang': 300, 'stand': 10, 'status': 'run', 'src': 'aud', **ym(pg, 0)}])
    pg.ev("bz.showTab('plan')"); pg.wait_for_timeout(150)
    ids = lambda: pg.ev("[...document.querySelectorAll('#list .row[data-id]')].map(e => e.dataset.id).sort().join('')")
    assert ids() == 'hlr' and pg.ev("document.querySelector('#pf_k').classList.contains('hide')")
    pg.click('#planfl [data-flauf]'); pg.select_option('#pf_quelle', 'aud'); assert ids() == 'hr'
    pg.select_option('#pf_stand', 'open'); assert ids() == 'h'                    # beides zugleich
    assert pg.text_content('#planfl .fl-n') == '2'
    pg.click('#planfl [data-flleer]'); assert ids() == 'hlr'
    pg.ev("bz.PLAN_Z.filter = 'tag:Urlaub'; bz.render()"); assert ids() == 'l' and pg.ev("bz.PLAN_Z.filter") == 'tag:Urlaub'
    pg.ev("bz.PLAN_Z.filter = 'all'; bz.render()")
    pg.fill('#q', 'läuft'); pg.wait_for_timeout(100); assert ids() == 'r' and pg.ev("document.activeElement.id") == 'q'
    assert not pg.errors
