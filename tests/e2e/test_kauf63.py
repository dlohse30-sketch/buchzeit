"""Etappe 63: „Gekauft“ bei Merkliste und im Buch-Fenster, Auswertung der Ausgaben"""
import pytest
from conftest import add_books
from test_merkliste import ym

SUMME = "(() => { const k = bz.curK(); return bz.ausgaben(k, k, 'beide').summe; })()"


@pytest.mark.parametrize('lang', ['de', 'en', 'ru'])
def test_gekauft_auf_der_merkliste_320px(app, lang):
    pg = app(width=320, height=700, ruhig=True); pg.ev(f"bz.setzeSprache('{lang}')")
    add_books(pg, [{'id': 'm', 'title': 'Ein ziemlich langer Titel für später', 'author': 'Ada', 'umfang': 600, 'src': 'aud', 'gift': True, 'preis': 1200, **ym(pg, 1)},
                   {'id': 'n', 'title': 'Schon da', 'umfang': 600, 'owned': True, **ym(pg, 1)}])
    pg.ev("bz.change(() => ['m', 'n'].forEach(i => bz.toWish(bz.find(i))), ''); bz.S.cred.n = 0; bz.showTab('wish')"); pg.wait_for_timeout(150)
    assert pg.ev("[...document.querySelectorAll('[data-wkauf]')].map(e => e.dataset.wkauf)") == ['m']
    assert pg.ev("document.documentElement.scrollWidth") == 320
    pg.click('[data-wkauf=m]'); pg.wait_for_selector('#kf_ok')
    assert pg.ev("document.querySelector('[data-kfart=audible]').getAttribute('aria-pressed')") == 'true'      # kein Guthaben da
    assert pg.input_value('#kf_c') == '12,00'                                   # Preis aus dem Buch vorgeschlagen
    pg.click('[data-kfart=extern]'); pg.fill('#kf_c', '9,99'); pg.fill('#kf_t', 'Thalia')
    assert pg.ev("[...document.querySelectorAll('#sh2 button, #sh2 input')].every(e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= 320.5; })")
    pg.click('#kf_ok'); pg.wait_for_timeout(300)
    b = pg.ev("bz.find('m')")
    assert b['owned'] and not b['gift'] and b['src'] == 'oth' and not b.get('preis')
    assert pg.ev(SUMME) == 999                                                  # einmal, nicht zusätzlich zum alten Preis
    pg.ev("bz.openSheet('m')"); pg.wait_for_timeout(150)
    assert 'Thalia' in pg.text_content('#shc') and not pg.ev("!!document.querySelector('[data-a=kauf]')")
    assert not pg.errors


def test_guthaben_einloesen_und_zurueck(app):
    pg = app(ruhig=True)
    add_books(pg, [{'id': 'a', 'title': 'Alpha', 'umfang': 600, 'src': 'aud', **ym(pg, 0)}])
    pg.ev("bz.S.cred = {...bz.S.cred, n: 2, per: 1, k: bz.curK()}; bz.S.kosten = {aud: 995, spo: 0}")
    vor = pg.ev(SUMME)
    pg.ev("bz.openSheet('a')"); pg.wait_for_timeout(150); pg.click('[data-a=kauf]'); pg.wait_for_selector('#kf_ab')
    assert pg.is_checked('#kf_ab'); pg.click('#kf_ok'); pg.wait_for_timeout(300)
    assert pg.ev("bz.find('a').owned") and pg.ev("bz.S.cred.n") == 1 and pg.ev(SUMME) == vor       # Abo ist schon gezählt
    pg.ev("document.querySelector('#undo').click()"); pg.wait_for_timeout(300)
    assert not pg.ev("bz.find('a').owned") and pg.ev("bz.S.cred.n") == 2
    assert pg.ev("bz.S.buchungen.filter(x => !x.weg).length") == 0
    assert not pg.errors


def test_auswertung(app):
    pg = app(width=320, height=700, ruhig=True)
    add_books(pg, [{'id': 'a', 'title': 'Alpha', 'umfang': 600, 'stand': 600, 'status': 'done', 'done': pg.ev('bz.today()'), 'src': 'aud', 'owned': True, **ym(pg, 0)},
                   {'id': 'o', 'title': 'Omega', 'umfang': 300, 'stand': 300, 'status': 'done', 'done': pg.ev('bz.today()'), 'src': 'oth', 'preis': 1000, **ym(pg, 0)}])
    pg.ev("bz.S.kosten = {aud: 1000, spo: 0}; bz.S.cred = {...bz.S.cred, per: 1}; bz.S.buchungen = [{id: 'g', art: 'guthaben', d: bz.today(), c: 2000, n: 3, t: 1}]")
    L = pg.ev("(() => { const k = bz.curK(); return bz.kostenProStunde(k, k); })()")
    assert [(x['k'], x['cent']) for x in L] == [('aud', 300), ('einzel', 200)]       # 30 € auf 10 Std., 10 € auf 5 Std.
    pg.ev("bz.S.statMed = 'hoer'; bz.showTab('stats'); document.querySelector('[data-sm=year]').click()"); pg.wait_for_timeout(200)
    pg.click('.ka > summary')
    t = pg.text_content('.ka')
    assert 'Ausgaben je Monat' in t and '3,00 € pro gehörter Stunde' in t and 'Ein Guthaben kostet im Schnitt' in t
    assert pg.ev("document.querySelectorAll('.ka .col').length") == 12
    jahr = pg.ev("(() => { const y = Math.floor(bz.curK() / 12) * 12; return [bz.ausgabenSaeulen(y, y + 11, 'hoer').reduce((s, x) => s + x.c, 0), bz.ausgaben(y, y + 11, 'hoer').summe]; })()")
    assert jahr[0] == jahr[1]
    assert pg.ev("document.documentElement.scrollWidth") == 320 and not pg.errors
