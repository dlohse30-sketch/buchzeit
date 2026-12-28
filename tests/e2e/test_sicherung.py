"""Hinweis „noch nicht gesichert“: nach 20 Änderungen oder 48 Stunden; Drive-Abgleich oder Sicherungsdatei zählt als Sicherung."""
from conftest import add_books
from test_merkliste import ym


def bar(pg):
    return pg.ev("(document.querySelector('#bkbar')||{}).textContent||''")


def test_hinweis_nach_20_aenderungen_ohne_drive(app):
    pg = app(); pg.ev('window.__bzNoBk=false')
    add_books(pg, [{'id': 'a', 'title': 'Elantris', 'umfang': 600, **ym(pg, 0)}])
    for i in range(18):
        pg.ev(f"bz.change(()=>{{bz.find('a').stand={i + 1}}},'')")
    assert bar(pg) == ''                                     # 19 Änderungen: noch nichts
    pg.ev("bz.change(()=>{bz.find('a').stand=30},'')")
    assert '20 Änderungen noch nicht gesichert' in bar(pg) and 'Sicherung speichern' in bar(pg)
    pg.click('#bklater'); pg.wait_for_timeout(100)
    assert bar(pg) == ''
    pg.ev("bz.change(()=>{bz.find('a').stand=31},'')")
    assert bar(pg) == ''                                     # „Später“: 24 Stunden Ruhe
    pg.ev('bz.SP.bk.later=0; bz.bkCheck()')
    with pg.expect_download():
        pg.click('#bkgo')
    pg.wait_for_timeout(200)
    assert bar(pg) == '' and pg.ev('bz.SP.bk.n') == 0 and pg.ev('bz.SP.bk.at') > 0
    # bleibt nach dem Neuladen gemerkt (pro Gerät)
    pg.reload(); pg.wait_for_function('window.bz && bz.S'); pg.ev('window.__bzNoBk=false')
    assert pg.ev('bz.SP.bk.n') == 0


def test_hinweis_nach_48_stunden(app):
    pg = app(); pg.ev('window.__bzNoBk=false')
    add_books(pg, [{'id': 'a', 'title': 'Elantris', 'umfang': 600, **ym(pg, 0)}])
    pg.ev('bz.SP.bk={at:0,n:1,first:Date.now()-47*3600e3,later:0}; bz.bkCheck()')
    assert bar(pg) == ''
    pg.ev('bz.SP.bk.first=Date.now()-49*3600e3; bz.bkCheck()')
    assert '1 Änderung noch nicht gesichert' in bar(pg)


def test_drive_abgleich_zaehlt_als_sicherung(app, drive):
    pg = app(); pg.ev('window.__bzNoBk=false')
    add_books(pg, [{'id': 'a', 'title': 'Elantris', 'umfang': 600, **ym(pg, 0)}])
    pg.ev('bz.driveOn()'); pg.wait_for_timeout(1200)
    assert pg.ev('bz.SP.bk.n') == 0
    # Anmeldung abgelaufen: Änderungen sammeln sich, kein Fenster, keine Leiste – bis zur Schwelle
    pg.ev("bz.DRV.tok=null; bz.DRV.exp=0")
    for i in range(20):
        pg.ev(f"bz.change(()=>{{bz.find('a').stand={i + 1}}},'')")
    pg.wait_for_function("bz.DRV.st === 'auth'", timeout=8000)
    assert pg.ev('bz.DRV.st') == 'auth' and len(pg.context.pages) == 1
    assert 'noch nicht in Google Drive gesichert' in bar(pg) and 'Jetzt abgleichen' in bar(pg)
    pg.click('#bkgo'); pg.wait_for_timeout(1500)
    assert pg.ev('bz.DRV.st') == 'ok' and bar(pg) == '' and pg.ev('bz.SP.bk.n') == 0
