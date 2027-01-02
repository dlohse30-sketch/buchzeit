"""Etappen 57 und 58: Kapitel aus dem Player-Screenshot, KI-Rückfall nur auf Tipp, Feedback, Offline-Hinweis, Alter der Sicherung."""
import pytest
from conftest import add_books, ocr_text
from test_ki import _anfragen, _antwort, _api, _einschalten, _png

BILD = {'name': 'x.png', 'mimeType': 'image/png', 'buffer': _png()}


def shot(pg, text):
    pg.ev('t=>{window.__ocrStub=[t]}', text); pg.ev("bz.closeSheet2();bz.openStand()")
    pg.set_input_files('#hsf', BILD)
    pg.wait_for_function("(()=>{const m=document.querySelector('#hsmsg');return m&&!m.querySelector('.spin')&&m.textContent.length>3})()")


def test_kapitel_aus_dem_player(app):
    pg = app(ruhig=True)
    add_books(pg, [{'id': 'rr', 'title': 'Red Rising (Band 1)', 'author': 'Pierce Brown', 'umfang': 1005, 'stand': 100, 'status': 'run', 'year': 2026, 'month': 11}])
    shot(pg, ocr_text('player-redrising-neu.txt'))
    t = pg.ev("document.querySelector('#hsvor').textContent")
    assert 'Kapitel 12' in t and '12 Min. im Track' in t and 'vorher 1:40' in t
    assert pg.input_value('#fdtr') == ''                                         # erst nach „Übernehmen“
    pg.click('#hsvok'); assert pg.input_value('#fdtr') == '12' and pg.input_value('#fdpo') == '12'
    pg.click('#hssave'); pg.wait_for_timeout(200)
    assert pg.ev("[bz.find('rr').trackFreitext, bz.find('rr').trackPosition, bz.find('rr').stand]") == ['12', 12, 157]
    # weniger als bisher: nur ein Hinweis, entschieden wird per Tipp
    shot(pg, 'Red Rising | Kapitel 3\n15 Std. 0 Min. verbleibend'); assert 'weniger als dein bisheriger' in pg.ev("document.querySelector('#hsvor').textContent")
    # nur das Kapitel lesbar: Vorschlag ohne Zeit
    shot(pg, 'Track 5 von 40\n3:21 -2:10'); pg.click('#hsvok')
    assert pg.input_value('#fdtr') == '5' and pg.input_value('#fdge') == '40'
    assert not pg.errors


def test_ki_nur_als_rueckfall_und_auf_tipp(app):
    pg = app(ruhig=True); req = _anfragen(pg)
    add_books(pg, [{'id': 'h', 'title': 'Held aller Zeiten', 'umfang': 1800, 'stand': 400, 'status': 'run', 'year': 2026, 'month': 11}])
    shot(pg, 'xx'); assert not pg.ev("!!document.querySelector('#hski')")        # ohne Schlüssel kein KI-Knopf
    log = _api(pg, _antwort({'titel': 'Held aller Zeiten', 'restMinuten': 1200, 'laengeMinuten': None, 'kapitel': 21, 'kapitelGesamt': 80, 'minutenImKapitel': 4}))
    _einschalten(pg)
    shot(pg, 'xx'); assert pg.is_visible('#hski') and log == [] and not any('googleapis' in u for u in req)
    pg.click('#hski'); pg.wait_for_selector('#hsvok')
    assert len(log) == 1 and 'Kapitel 21/80' in pg.ev("document.querySelector('#hsvor').textContent")
    assert pg.ev("bz.find('h').stand") == 400                                    # nur Vorschlag
    pg.click('#hsvok'); pg.click('#hssave'); pg.wait_for_timeout(200)
    assert pg.ev("[bz.find('h').stand, bz.find('h').trackFreitext]") == [600, '21']
    assert not pg.errors


@pytest.mark.parametrize('lang', ['de', 'en', 'ru'])
def test_feedback_und_sicherung_320px(app, lang):
    pg = app(ruhig=True, width=320, height=640); pg.ev(f"bz.setzeSprache('{lang}')")
    pg.ev("bz.showTab('set');document.querySelectorAll('#vset details').forEach(d=>d.open=true)"); pg.wait_for_timeout(100)
    a = pg.ev("(a=>({h:a.href,t:a.target,r:a.rel}))(document.querySelector('#fbl'))")
    assert a['h'].startswith('https://forms.cloud.microsoft/') and {'de': 'lang=de-DE', 'en': 'lang=en-US', 'ru': 'lang=ru-RU'}[lang] in a['h']
    assert a['t'] == '_blank' and 'noopener' in a['r']
    r = pg.ev("""({breit: document.documentElement.scrollWidth, raus: [...document.querySelectorAll('.fb-box *, #bkalt')].filter(e => e.getBoundingClientRect().right > innerWidth + .5).length})""")
    assert r == {'breit': 320, 'raus': 0}
    assert not pg.errors


def test_alter_der_sicherung_und_schalter(app):
    pg = app(ruhig=True)
    add_books(pg, [{'id': 'a', 'title': 'A', 'umfang': 600, 'year': 2026, 'month': 11}])
    pg.ev("bz.SP.bk={at:Date.now()-21*864e5,n:30,first:Date.now()-20*864e5,later:0};bz.showTab('set');document.querySelectorAll('#vset details').forEach(d=>d.open=true)")
    assert pg.ev("document.querySelector('#bkalt').textContent") == 'Letzte Sicherung vor 21 Tagen'
    assert pg.ev('bz.SP.bkDue()') is True
    pg.click('#bkerin'); assert pg.ev('bz.SP.bkDue()') is False
    pg.reload(); pg.wait_for_function('window.bz&&bz.S'); assert pg.ev('bz.SP.bkErinnern') is False     # gemerkt
    pg.ev("bz.SP.bkErinnern=true"); assert pg.ev('bz.SP.bkErinnern') is True


def test_offline_hinweis(app):
    pg = app(ruhig=True); da = "!document.querySelector('#offb').classList.contains('hide')"
    assert not pg.ev(da)
    pg.context.set_offline(True); pg.wait_for_function(da)
    assert 'Alles andere läuft weiter' in pg.ev("document.querySelector('#offb').textContent")
    pg.context.set_offline(False); pg.wait_for_function('!(' + da + ')')


def test_datenschutz_nennt_forms(app):
    import pathlib
    w = pathlib.Path(__file__).resolve().parents[2]
    for f in ['datenschutz.html', 'datenschutz.en.html', 'datenschutz.ru.html']:
        s = (w / f).read_text()
        assert 'id="feedback"' in s and 'Microsoft Forms' in s and 'privacystatement' in s, f
