"""Rundgang, ＋-Knopf, Rückgängig, Probemodus, Zurücksetzen, Anleitung."""
from conftest import add_books


def test_rundgang_alle_tabs_mit_beispieldaten(app):
    pg = app()
    assert pg.ev("!!document.querySelector('#obopen')")          # leerer Plan: „Jetzt einrichten“
    pg.ev('bz.demoStart()'); pg.wait_for_function('window.bz && bz.S.books.length>20'); pg.ev('bz.closeSheet2()')
    for t in ['plan', 'stats', 'series', 'ach', 'set']:
        pg.ev(f"bz.showTab('{t}');document.querySelectorAll('details').forEach(d=>d.open=true)")
        pg.wait_for_timeout(150)
        assert len(pg.ev('document.body.innerText')) > 800, t
    for js in ['bz.openStand()', "bz.openSheet(bz.S.books[3].id)"]:
        pg.ev(js); pg.wait_for_timeout(150); pg.ev('bz.closeSheet2()')
    assert pg.ev("document.querySelector('.demob')!==null")


def test_aendern_und_rueckgaengig(app):
    pg = app()
    add_books(pg, [{'id': 'a', 'title': 'Buch A', 'umfang': 600, 'year': 2027, 'month': 1}])
    pg.ev("bz.change(()=>{bz.find('a').stand=120;bz.find('a').status='run'},'')")
    assert pg.ev("bz.find('a').stand") == 120
    pg.ev('bz.undo()')
    assert pg.ev("bz.find('a').stand") == 0


def test_plus_knopf_menue(app):
    pg = app()
    pg.ev("bz.menue('buch')"); pg.wait_for_timeout(150)
    assert pg.ev("['#fabimp','#hzziel','#hzsuch','#hzneu'].every(s=>document.querySelector(s))")
    pg.click('#hzneu'); pg.wait_for_timeout(150)
    assert not pg.ev("document.querySelector('#ov').classList.contains('hide')")


def test_hoerstand_ueber_plus_mit_screenshot(app):
    from conftest import ocr_text
    pg = app()
    add_books(pg, [{'id': 'h', 'title': 'Held aller Zeiten', 'author': 'Brandon Sanderson', 'umfang': 1800, 'stand': 400, 'status': 'run', 'year': 2026, 'month': 12}])
    pg.ev('t=>{window.__ocrStub=[t]}', ocr_text('player-held.txt'))
    pg.ev("bz.menue('stand')"); pg.set_input_files('#hsf', {'name': 'x.png', 'mimeType': 'image/png', 'buffer': b'x'})
    pg.wait_for_function("document.querySelector('#hsmsg')&&/Erkannt/.test(document.querySelector('#hsmsg').textContent)")
    assert 'Held aller Zeiten' in pg.ev("document.querySelector('#hsmsg').textContent")


def test_hoerstand_neuer_player_ohne_titel(app):
    from conftest import ocr_text
    pg = app()
    add_books(pg, [{'id': 'rr', 'title': 'Red Rising (Band 1)', 'author': 'Pierce Brown', 'umfang': 1005, 'stand': 100, 'status': 'run', 'year': 2026, 'month': 12},
                   {'id': 'rr2', 'title': 'Red Rising 2', 'author': 'Pierce Brown', 'umfang': 1100, 'year': 2027, 'month': 1}])
    pg.ev('t=>{window.__ocrStub=[t]}', ocr_text('player-redrising-neu.txt'))
    pg.ev("bz.menue('stand')"); pg.set_input_files('#hsf', {'name': 'x.png', 'mimeType': 'image/png', 'buffer': b'x'})
    pg.wait_for_function("document.querySelector('#hsmsg')&&/Erkannt/.test(document.querySelector('#hsmsg').textContent)")
    assert 'Red Rising (Band 1)' in pg.ev("document.querySelector('#hsmsg').textContent")
    # ohne Autor im Bild: Restzeit wird für das gewählte Buch übernommen
    pg.ev('bz.closeSheet2()')
    pg.ev('t=>{window.__ocrStub=[t]}', 'Kapitel 12\n12:57 14 St. 8 M. verbleibend -12:21')
    pg.ev("bz.menue('stand')"); pg.set_input_files('#hsf', {'name': 'x.png', 'mimeType': 'image/png', 'buffer': b'x'})
    pg.wait_for_function("document.querySelector('#hsmsg')&&/Restzeit gelesen/.test(document.querySelector('#hsmsg').textContent)")
    assert '14:08' in pg.ev("document.querySelector('#hsmsg').textContent")
    pg.click('#hsvok')
    assert pg.ev("[document.querySelector('#hsh').value, document.querySelector('#hsm').value]") == ['14', '8']


def test_hoerstand_restzeit_unter_einer_stunde_landet_in_den_feldern(app):
    """Fehler aus dem Alltag (29.12.): „49min 19s verbleibend“ wurde erkannt, die Felder blieben aber leer – und die
    Vorschau zeigte „100 % gehört“. Jetzt stehen 0 Std. 49 Min. in den Feldern; leere Felder gelten nie als „fertig“."""
    pg = app()
    add_books(pg, [{'id': 'rr', 'title': 'Red Rising (Band 1)', 'author': 'Pierce Brown', 'umfang': 1005, 'stand': 100, 'status': 'run', 'year': 2026, 'month': 12, 'narrator': 'Marco Sven Reinbold'}])
    pg.ev('t=>{window.__ocrStub=[t]}', 'Red Rising\nRed Rising 1\nHörbuch · 16h 45m\nVON GESPROCHEN VON\nPierce Brown Marco Sven Reinbold\nRed Rising | Kapitel 49\n49min 30s verbleibend')
    pg.ev("bz.menue('stand')"); pg.set_input_files('#hsf', {'name': 'x.png', 'mimeType': 'image/png', 'buffer': b'x'})
    pg.wait_for_function("document.querySelector('#hsmsg')&&/0:49/.test(document.querySelector('#hsmsg').textContent)")
    pg.click('#hsvok')
    assert pg.ev("[document.querySelector('#hsh').value, document.querySelector('#hsm').value]") == ['0', '49']
    assert '95 %' in pg.ev("document.querySelector('#hsp').textContent")
    pg.fill('#hsh', ''); pg.fill('#hsm', ''); pg.dispatch_event('#hsm', 'input')
    assert 'Stand eintragen' in pg.ev("document.querySelector('#hsp').textContent")
    pg.click('#hssave'); pg.wait_for_timeout(200)
    assert pg.ev("bz.S.books[0].status") == 'run' and pg.ev("bz.S.books[0].stand") == 100


def test_probemodus_laesst_eigenen_plan_unberuehrt(app):
    pg = app()
    add_books(pg, [{'id': 'mein', 'title': 'Mein Buch', 'umfang': 600, 'year': 2027, 'month': 1}])
    pg.ev('bz.demoStart()'); pg.wait_for_function('window.bz && bz.S.books.length>20'); pg.ev('bz.closeSheet2()')
    pg.ev("bz.change(()=>{bz.S.books.pop()},'')")
    pg.click('#demoend'); pg.wait_for_function('window.bz && bz.S.books.length===1')
    assert pg.ev('bz.S.books[0].title') == 'Mein Buch'
    assert pg.ev("!document.querySelector('.demob')")


def test_zuruecksetzen_drei_stufen(app):
    pg = app()
    add_books(pg, [{'id': 'a', 'title': 'Buch A', 'umfang': 600, 'year': 2027, 'month': 1}])
    pg.ev("bz.logDelta(60)")
    for lv, word in [('a', 'löschen'), ('p', 'LÖSCHEN'), ('x', 'LOESCHEN')]:
        pg.ev('bz.closeSheet2()'); pg.ev(f"bz.openReset('{lv}')"); pg.wait_for_timeout(100)
        assert pg.ev("document.querySelector('#rsok').disabled")
        pg.fill('#rsin', word)
        with pg.expect_download():
            pg.click('#rsok')
        pg.wait_for_timeout(400)
        if lv == 'a':
            assert pg.ev('bz.S.books.length') == 1
        if lv == 'p':
            assert pg.ev('bz.S.books.length') == 0 and pg.ev('Object.keys(bz.S.log).length') == 0
    pg.wait_for_function('window.bz && bz.S && bz.S.onb===false')


def test_anleitung_zeigen_springt_an_die_stelle(app):
    pg = app()
    pg.ev("bz.showTab('set');document.querySelector('#setguide').open=true"); pg.wait_for_timeout(100)
    assert not pg.ev(r"/\{\w+\}/.test(document.querySelector('#guide').innerText)")   # alle Platzhalter ersetzt
    for i, tab in [(1, 'set'), (2, 'set'), (3, 'plan'), (5, 'plan'), (7, 'wish'), (8, 'wish'), (9, 'stats'), (10, 'series'), (11, 'ach')]:
        pg.ev("bz.showTab('set');document.querySelector('#setguide').open=true")
        pg.ev(f"document.querySelectorAll('#guide [data-ggo]')[{i-1}].click()"); pg.wait_for_timeout(150)
        assert pg.ev('bz.tab') == tab


def test_beispieldaten_vollstaendig(app):
    """Die Beispieldatei zeigt alle Bereiche: Merkliste, Wünsche mit eigener Liste, Cover, Gedanken, Sprecher."""
    pg = app(ruhig=True)   # Rückblick der Beispieldaten gilt als gesehen
    pg.ev("bz.covSet('echt','data:image/jpeg;base64,AAAA')"); pg.wait_for_timeout(100)
    pg.ev('bz.demoStart()'); pg.wait_for_function('window.bz && bz.S.books.length>20'); pg.ev('bz.closeSheet2()')
    pg.wait_for_timeout(500)
    assert pg.ev('bz.wishList().length') == 6                            # Merkliste bleibt Merkliste (kein Datumsversatz)
    assert pg.ev('bz.giftList().length') >= 5
    assert any(l['n'] == 'Für Oma' for l in pg.ev('Object.values(bz.S.gl)'))
    assert pg.ev("bz.S.books.filter(b=>b.thought).length") >= 3
    assert pg.ev("bz.S.books.filter(b=>b.medium!=='lese' && !b.narrator).length") == 0
    assert pg.ev("bz.S.books.filter(b=>b.medium==='lese').length") == 6 and pg.ev("Object.keys(bz.S.leseLog).length") > 5
    assert pg.ev("bz.S.books.every(b=>!!bz.covOf(b.id))")                 # Beispiel-Cover …
    assert not pg.ev("bz.covOf('echt')")                                   # … im eigenen Speicher, getrennt von deinen
    pg.click('#demoend'); pg.wait_for_timeout(1200); pg.wait_for_function('window.bz && bz.S')
    pg.wait_for_timeout(400)
    assert pg.ev("bz.covOf('echt')") and not pg.ev("bz.covOf('h0')")


def test_beispieldaten_je_sprache(app):
    """Etappe 21: „Ausprobieren“ lädt die Beispieldaten in der gewählten Sprache, mit Büchern zum Lesen."""
    for lang, titel in (('en', 'The Hobbit'), ('ru', 'Хоббит')):
        pg = app()
        pg.ev(f"bz.setzeSprache('{lang}')")
        pg.ev('bz.demoStart()'); pg.wait_for_function('window.bz && bz.S.books.length>20'); pg.ev('bz.closeSheet2()')
        assert pg.ev(f"bz.S.books.some(b => b.title === '{titel}')")
        assert pg.ev("bz.S.books.filter(b => b.medium === 'lese').length") == 6
        assert not pg.errors
