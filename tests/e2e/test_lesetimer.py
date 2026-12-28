"""Etappe 17: Lese-Timer – Start/Stopp, Seite eintragen, Seiten pro Stunde messen, Sicherung."""
from conftest import add_books
from test_merkliste import ym


def _buch(pg):
    add_books(pg, [{'id': 'l1', 'title': 'Dicker Wälzer', 'medium': 'lese', 'umfang': 800, 'stand': 100,
                    'status': 'run', **ym(pg, 0)}])


def test_sph_aus_sitzungen(app):
    pg = app()
    assert pg.ev("bz.sphAus([])") == 0
    assert pg.ev("bz.sphAus([{d:'2027-01-01',s:30,m:60},{d:'2027-01-02',s:20,m:30}])") == 33   # 50 S. in 1,5 Std.
    assert pg.ev("bz.sphAus([{d:'2027-01-01',s:10,m:2}])") == 0                                  # zu kurz: zählt nicht


def test_timer_start_stopp_und_eintragen(app):
    pg = app()
    _buch(pg)
    pg.ev("bz.leseSheet('l1')")
    assert 'Lese-Timer starten' in pg.ev("document.getElementById('sh2').textContent")
    pg.click('#ltstart'); pg.wait_for_timeout(100)
    assert not pg.ev("document.getElementById('ltim').classList.contains('hide')")
    # 30 Minuten zurückdatieren, dann über den Knopf unten anhalten
    pg.ev("const o = JSON.parse(localStorage.getItem('buchzeit.timer')); o.start -= 30*60000; localStorage.setItem('buchzeit.timer', JSON.stringify(o))")
    pg.reload(); pg.wait_for_function('window.bz && bz.S')                      # läuft auch nach dem Neuladen weiter
    assert pg.ev("bz.laufend().id") == 'l1'
    pg.click('#ltim'); pg.wait_for_timeout(150)
    assert '30 Min. gelesen' in pg.ev("document.getElementById('sh2').textContent")
    assert pg.ev("document.getElementById('ltim').classList.contains('hide')")
    pg.fill('#lsw', '130'); pg.click('#lsok'); pg.wait_for_timeout(200)
    assert pg.ev("bz.find('l1').stand") == 130
    assert pg.ev("JSON.parse(JSON.stringify(bz.S.leseSitz))")[-1]['s'] == 30
    assert pg.ev("bz.S.leseTempo.sph") == 60
    pg.ev("bz.leseSheet('l1')")
    assert '60 Seiten pro Stunde (gemessen aus 1 Sitzung)' in pg.ev("document.getElementById('sh2').textContent")


def test_sitzungen_in_sicherung(app):
    pg = app()
    _buch(pg)
    pg.ev("bz.sitzungEintragen(40, 45, '2027-01-03')")
    j = pg.ev("JSON.parse(bz.exportText())")
    assert j['set']['leseSitz'] == [{'d': '2027-01-03', 's': 40, 'm': 45}]
    assert j['set']['leseTempo']['sph'] == 53
