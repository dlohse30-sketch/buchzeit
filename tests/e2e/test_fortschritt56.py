"""Etappen 55 und 56: Kapitel/Track und Merkhilfe am Buch, Dialog „Stand aktualisieren“, einmaliger Sicherungs-Hinweis."""
import pytest
from conftest import add_books, ocr_text

B = [{'id': 'a', 'title': 'Erstes Hörbuch', 'umfang': 1200, 'stand': 300, 'status': 'run', 'year': 2026, 'month': 11},
     {'id': 'b', 'title': 'Zweites Hörbuch', 'umfang': 600, 'stand': 60, 'status': 'run', 'year': 2026, 'month': 11},
     {'id': 'l', 'title': 'Lesebuch', 'medium': 'lese', 'umfang': 300, 'stand': 40, 'status': 'run', 'year': 2026, 'month': 11}]
ZEIT = "[+document.querySelector('#hsh').value, +document.querySelector('#hsm').value]"


def start(app, **k):
    pg = app(ruhig=True, **k); add_books(pg, B); pg.ev("bz.setMode('all');bz.closeSheet2()")
    return pg


def auf(pg):
    pg.click('#menuk'); pg.click('#sd-stand'); pg.wait_for_selector('#hsb')


def test_kapitel_merkhilfe_ohne_hoerkalender(app):
    pg = start(app); log = pg.ev('JSON.stringify(bz.S.log)')
    auf(pg); pg.click('#fdd summary')
    pg.fill('#fdtr', 'Kapitel 7'); assert not pg.is_visible('#fdp1')             # keine reine Zahl
    pg.fill('#fdtr', '7'); pg.fill('#fdge', '10'); pg.click('#fdp1')
    assert pg.input_value('#fdtr') == '8'
    assert 'geschätzt' in pg.ev("document.querySelector('#fdsch').textContent") and pg.ev(ZEIT) == [15, 0]   # nur angezeigt
    pg.fill('#fdmh', 'Sie stehen vor dem Turm'); pg.click('#hssave'); pg.wait_for_timeout(200)
    b = pg.ev("bz.find('a')")
    assert (b['trackFreitext'], b['tracksGesamt'], b['merkhilfe'], b['stand']) == ('8', 10, 'Sie stehen vor dem Turm', 300)
    assert pg.ev('JSON.stringify(bz.S.log)') == log                              # Schätzung nie ungefragt im Hörkalender
    assert 'Stand gespeichert' in pg.ev("document.querySelector('#toast').textContent")
    assert pg.ev('document.activeElement.id') == 'menuk'                         # Fokus zurück auf das ☰
    pg.click('#tundo'); pg.wait_for_timeout(100)
    assert pg.ev("bz.find('a').merkhilfe === undefined && bz.find('a').trackFreitext === undefined")
    # bewusst übernommen: dann zählt es
    auf(pg); pg.ev("document.querySelector('#fdd').open=true"); pg.fill('#fdtr', '8'); pg.fill('#fdge', '10'); pg.click('#fdueb')
    assert pg.ev(ZEIT) == [6, 0]
    pg.click('#hssave'); pg.wait_for_timeout(200)
    assert pg.ev("bz.find('a').stand") == 840
    assert '8/10' in pg.ev("document.querySelector('.row[data-id=a]').textContent")
    assert not pg.errors


def test_buchwechsel_und_vorauswahl(app):
    pg = start(app); auf(pg)
    pg.select_option('#hsb', 'b'); assert pg.ev(ZEIT) == [9, 0]
    pg.click('#hsp15'); assert pg.ev(ZEIT) == [8, 45]
    pg.ev("document.querySelector('#fdd').open=true"); pg.fill('#fdmh', 'Merke B'); pg.click('#hssave'); pg.wait_for_timeout(200)
    assert pg.ev("bz.find('b').stand") == 75
    auf(pg); assert pg.input_value('#hsb') == 'b' and pg.input_value('#fdmh') == 'Merke B'     # zuletzt gehört
    pg.select_option('#hsb', 'a'); assert pg.input_value('#fdmh') == '' and pg.ev(ZEIT) == [15, 0]   # alles zusammen neu
    pg.select_option('#hsb', 'l'); pg.wait_for_selector('#lsw')                                  # Lesebuch: Seiten
    pg.fill('#lsmh', 'Seite mit Karte'); pg.fill('#lsw', '55'); pg.click('#lsok'); pg.wait_for_timeout(200)
    assert pg.ev("[bz.find('l').stand, bz.find('l').merkhilfe]") == [55, 'Seite mit Karte']
    pg.keyboard.press('Escape')
    assert not pg.errors


def test_screenshot_ist_ein_vorschlag(app):
    pg = app(ruhig=True)
    add_books(pg, [{'id': 'h', 'title': 'Held aller Zeiten', 'author': 'Brandon Sanderson', 'umfang': 1800, 'stand': 400, 'status': 'run', 'year': 2026, 'month': 12}])
    pg.ev('t=>{window.__ocrStub=[t]}', ocr_text('player-held.txt'))
    auf(pg); vor = pg.ev(ZEIT)
    bild = {'name': 'x.png', 'mimeType': 'image/png', 'buffer': b'x'}
    pg.set_input_files('#hsf', bild); pg.wait_for_selector('#hsvok')
    assert pg.ev(ZEIT) == vor and 'vorher 6:40' in pg.ev("document.querySelector('#hsvor').textContent")
    pg.click('#hssave'); assert pg.is_visible('#hsvok') and pg.ev("bz.find('h').stand") == 400    # nichts still gespeichert
    pg.click('#hsvno'); assert not pg.is_visible('#hsvor') and pg.ev(ZEIT) == vor
    pg.ev('t=>{window.__ocrStub=[t]}', ocr_text('player-held.txt'))
    pg.set_input_files('#hsf', bild); pg.wait_for_selector('#hsvok'); pg.click('#hsvok')
    assert pg.ev(ZEIT) != vor
    pg.click('#hssave'); pg.wait_for_timeout(200); assert pg.ev("bz.find('h').stand") != 400
    assert not pg.errors


def test_felder_bleiben_in_sicherung_und_nach_neuladen(app):
    pg = start(app)
    pg.ev("bz.change(()=>Object.assign(bz.find('a'),{trackFreitext:'3',tracksGesamt:20,merkhilfe:'X'}),'')"); pg.wait_for_timeout(500)
    roh = pg.ev("bz.exportText()"); assert '"merkhilfe":"X"' in roh.replace(': ', ':')
    assert '"trackFreitext"' not in pg.ev("JSON.stringify(bz.find('b'))")          # leere Felder werden nicht gespeichert
    pg.reload(); pg.wait_for_function('window.bz&&bz.S&&bz.S.books.length')
    assert pg.ev("[bz.find('a').trackFreitext, bz.find('a').tracksGesamt]") == ['3', 20]


def test_sicherungs_hinweis_einmal(app):
    pg = start(app); pg.ev("window.__bzNoBk=false;localStorage.removeItem('buchzeit.bkhv');void bz.backupHinweis()")
    pg.wait_for_timeout(100)
    assert 'neue Sicherung' in pg.ev("document.querySelector('#cf').textContent") and not pg.ev("document.querySelector('#cf').classList.contains('hide')")
    pg.ev("document.querySelector('#cf').querySelectorAll('button')[1].click()"); pg.wait_for_timeout(100)
    assert pg.ev("bz.backupHinweis()") is False
    pg2 = app(ruhig=True); pg2.ev('window.__bzNoBk=false')
    assert pg2.ev("bz.backupHinweis()") is False and pg2.ev("localStorage.getItem('buchzeit.bkhv')") == '5'   # leerer Start: kein Hinweis


@pytest.mark.parametrize('lang', ['de', 'en', 'ru'])
def test_dialog_320px(app, lang):
    pg = start(app, width=320, height=640); pg.ev(f"bz.setzeSprache('{lang}')"); auf(pg)
    pg.ev("document.querySelector('#fdd').open=true"); pg.fill('#fdtr', '8'); pg.fill('#fdge', '10')
    r = pg.ev("""({breit: document.documentElement.scrollWidth, raus: [...document.querySelectorAll('#sh2 *')].filter(e => e.offsetParent && e.getBoundingClientRect().right > innerWidth + .5).map(e => e.id || e.tagName)})""")
    assert r == {'breit': 320, 'raus': []}, (lang, r)
    assert not pg.errors
