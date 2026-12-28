"""Google-Drive-Abgleich zwischen zwei Geräten (mit Attrappe statt Google)."""
from conftest import add_books


def test_zwei_geraete_gleichen_ab(app, drive):
    A = app()
    add_books(A, [{'id': 'a1', 'title': 'Buch A1', 'umfang': 600, 'year': 2027, 'month': 1},
                  {'id': 'a2', 'title': 'Buch A2', 'umfang': 600, 'year': 2027, 'month': 2}])
    A.ev('bz.driveOn()'); A.wait_for_timeout(1200)
    assert len(drive.data()['books']) == 2
    B = app()
    add_books(B, [{'id': 'b1', 'title': 'Buch B1', 'umfang': 300, 'year': 2027, 'month': 3}])
    B.ev('bz.driveOn()'); B.wait_for_timeout(1200)
    assert sorted(B.ev('bz.S.books.map(x=>x.title)')) == ['Buch A1', 'Buch A2', 'Buch B1']
    A.ev('bz.driveSync(false)'); A.wait_for_timeout(800)
    assert len(A.ev('bz.S.books')) == 3
    # A ändert, B löscht – beides kommt überall an
    A.ev("bz.change(()=>{const x=bz.find('a1');x.stand=200;x.status='run';x.upd=bz.today()},'')"); A.wait_for_timeout(2200)
    B.ev("bz.change(()=>{bz.S.books=bz.S.books.filter(x=>x.id!=='a2')},'')"); B.wait_for_timeout(2200)
    for p in (A, B, A):
        p.ev('bz.driveSync(false)'); p.wait_for_timeout(700)
    for p in (A, B):
        assert sorted(p.ev("bz.S.books.map(x=>x.title+':'+x.stand)")) == ['Buch A1:200', 'Buch B1:0']


def test_zuruecksetzen_mit_drive_gilt_fuer_alle_geraete(app, drive):
    A = app()
    add_books(A, [{'id': f'a{i}', 'title': f'A{i}', 'umfang': 600, 'year': 2027, 'month': 1} for i in range(3)])
    A.ev('bz.driveOn()'); A.wait_for_timeout(1200)
    B = app(); B.ev('bz.driveOn()'); B.wait_for_timeout(1200)
    assert B.ev('bz.S.books.length') == 3
    A.ev("bz.openReset('p')"); A.wait_for_timeout(100)
    assert A.ev("document.querySelector('#rsdrv').checked")
    A.fill('#rsin', 'LÖSCHEN')
    with A.expect_download():
        A.click('#rsok')
    for _ in range(30):                       # auf langsamen Rechnern (GitHub) dauert das Schreiben länger
        A.wait_for_timeout(200)
        if len(drive.data()['books']) == 0: break
    assert len(drive.data()['books']) == 0
    B.ev('bz.driveSync(false)'); B.wait_for_timeout(800)
    assert B.ev('bz.S.books.length') == 0


def test_abgelaufene_anmeldung_oeffnet_kein_fenster(app, drive):
    pg = app(); pg.ev('bz.driveOn()'); pg.wait_for_timeout(1000)
    pg.ev("localStorage.setItem('bzDriveTok',JSON.stringify({t:'x',e:Date.now()-1000}))")
    pg.reload(); pg.wait_for_function('window.bz && bz.DRV'); pg.wait_for_timeout(1200)
    assert pg.ev('bz.DRV.st') == 'auth'
    assert len(pg.context.pages) == 1
    assert not pg.ev("!!document.querySelector('#drvbar')")              # keine Anmelde-Leiste mehr
    assert 'nicht abgeglichen' in pg.ev('bz.driveLine()')
    pg.ev("bz.showTab('set')"); pg.wait_for_timeout(100)
    pg.ev("document.querySelector('#drvsync').click()"); pg.wait_for_timeout(1000)
    assert pg.ev('bz.DRV.st') != 'auth'
