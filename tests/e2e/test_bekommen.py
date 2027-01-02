"""Bekommen: geschenkte Bücher nach Personen, Jahresfilter, Danke-Bild, Namensvorschläge, Ändern, Suche, Tabelle."""
from conftest import add_books
from test_merkliste import ym


def setup(pg):
    pg.ev('bz.S.gam=false')
    add_books(pg, [{'id': 'a', 'title': 'Elantris', 'author': 'Brandon Sanderson', 'umfang': 1638, 'owned': True, 'giftFrom': 'Christina', 'giftAt': '2026-12-23', **ym(pg, 1)},
                   {'id': 'b', 'title': 'Sturmklänge', 'author': 'Brandon Sanderson', 'umfang': 1540, 'owned': True, 'giftFrom': 'Christina', 'giftAt': '2025-12-24', 'status': 'done', 'stand': 1540, 'rating': 5, 'done': '2026-02-01', 'year': 2026, 'month': 2},
                   {'id': 'c', 'title': 'Momo', 'umfang': 500, 'owned': True, 'giftFrom': 'Oma', 'giftAt': '2026-05-01', **ym(pg, 2)},
                   {'id': 'w', 'title': 'Ein Wunsch', 'umfang': 300, 'gift': True, **ym(pg, 3)}])


def test_bekommen_ansicht_und_danke(app):
    pg = app(); setup(pg)
    pg.ev("bz.showTab('wish')"); pg.wait_for_timeout(100)
    pg.click('[data-wm=got]'); pg.wait_for_timeout(150)
    txt = pg.ev("document.querySelector('#vwish').textContent")
    assert 'Bekommen (3)' in txt and 'Christina' in txt and '2 Bücher' in txt and 'Oma' in txt
    assert txt.index('Christina') < txt.index('Oma')                       # meiste Geschenke zuerst
    pg.click('#gef [data-flauf]'); pg.select_option('#gef_gjahr', '2026'); pg.wait_for_timeout(150)
    assert pg.ev("document.querySelectorAll('#vwish .gotg .wrow').length") == 2   # Sturmklänge war 2025
    assert not pg.ev("!!document.querySelector('[data-gthank]')")                # Danke hat seit Etappe 62 eine eigene Ansicht
    pg.click('[data-wm=tell]'); pg.click('[data-gthank="Christina"]'); pg.wait_for_timeout(1200)
    assert 'Danke, Christina!' in pg.ev("document.querySelector('#sh2').textContent")
    assert pg.ev("!!document.querySelector('#sh2 .cardimg')")


def test_schenken_mit_vorschlag_und_aendern(app):
    pg = app(); setup(pg)
    pg.ev("bz.giftedSheet(bz.find('w'))"); pg.wait_for_timeout(150)
    assert pg.ev("[...document.querySelectorAll('#sh2 [data-gname]')].map(x=>x.textContent)")[0] == 'Christina'
    pg.fill('#gfrom', 'christina'); pg.click('#gok'); pg.wait_for_timeout(200)
    b = pg.ev("bz.find('w')")
    assert b['giftFrom'] == 'Christina' and b['owned'] and not b['gift']     # gleiche Schreibweise übernommen
    pg.ev("bz.giftedSheet(bz.find('c'))"); pg.wait_for_timeout(150)
    assert pg.ev("document.querySelector('#gfrom').value") == 'Oma'
    pg.fill('#gfrom', 'Opa'); pg.fill('#gat', '2026-06-02'); pg.click('#gok'); pg.wait_for_timeout(200)
    assert pg.ev("[bz.find('c').giftFrom,bz.find('c').giftAt]") == ['Opa', '2026-06-02']
    pg.ev("bz.giftedSheet(bz.find('c'))"); pg.wait_for_timeout(150); pg.click('#gdel'); pg.wait_for_timeout(200)
    assert pg.ev("bz.find('c').giftFrom") == ''


def test_suche_und_tabelle(app):
    pg = app(); setup(pg)
    pg.fill('#q', 'christina'); pg.wait_for_timeout(300)
    assert pg.ev("[...document.querySelectorAll('#list .row')].some(r=>r.textContent.includes('Elantris'))")
    csv = pg.ev("bz.outCsv({w:'plan'})")
    assert 'Geschenk von;Geschenkt am' in csv and 'Christina;23.12.2026' in csv
    pg.ev("t=>{bz.importCsv(t)}", csv.replace('Christina;23.12.2026', 'Mama;24.12.2026')); pg.wait_for_timeout(150)
    pg.click('#cfok'); pg.wait_for_timeout(300)
    assert pg.ev("[bz.find('a').giftFrom,bz.find('a').giftAt]") == ['Mama', '2026-12-24']


def test_danke_auswahl_und_merken(app):
    pg = app(); setup(pg)
    pg.ev("bz.thankShare('Christina')"); pg.wait_for_timeout(600)
    # vorgewählt: alle noch ohne Danke (beide)
    assert pg.ev("[...document.querySelectorAll('#tsel [data-tx]')].filter(x=>x.checked).length") == 2
    pg.click('[data-tq="2026-12-23"]'); pg.wait_for_timeout(300)                 # nur ein Geschenktag
    assert pg.ev("[...document.querySelectorAll('#tsel [data-tx]')].filter(x=>x.checked).map(x=>x.dataset.tx)") == ['a']
    assert '„Elantris“' in pg.ev("document.querySelector('#ttext').textContent")
    pg.fill('#tgreet', 'Liebe Christina,'); pg.wait_for_timeout(100)
    assert pg.ev("document.querySelector('#ttext').textContent").startswith('Liebe Christina,')
    pg.context.grant_permissions(['clipboard-read', 'clipboard-write'])
    pg.click('#tcopy'); pg.wait_for_timeout(300)
    assert 'Danke gesagt?' in pg.ev("document.querySelector('#cft').textContent")
    assert pg.ev("document.querySelector('#cfno').textContent") == 'Später'
    pg.click('#cfok'); pg.wait_for_timeout(300)
    assert pg.ev("bz.find('a').thankAt") == pg.ev('bz.today()') and not pg.ev("bz.find('b').thankAt")
    # beim nächsten Mal nur noch Sturmklänge vorgewählt, Anrede gemerkt
    pg.ev("bz.thankShare('Christina')"); pg.wait_for_timeout(400)
    assert pg.ev("[...document.querySelectorAll('#tsel [data-tx]')].filter(x=>x.checked).map(x=>x.dataset.tx)") == ['b']
    assert pg.ev("document.querySelector('#tgreet').value") == 'Liebe Christina,'
    pg.ev('bz.closeSheet2()')
    assert 'Bedankt am' in pg.ev("bz.outCsv({w:'plan'})")
    pg.ev("bz.openSheet('a')"); pg.wait_for_timeout(150)
    assert 'bedankt am' in pg.ev("document.querySelector('#shc').textContent")


def test_erzaehlen_nach_abhaken(app):
    pg = app(); setup(pg)
    pg.ev("bz.find('a').thought='die Magie der Aons'"); pg.ev("bz.find('a').rating=4")
    pg.ev("bz.showTab('plan')"); pg.wait_for_timeout(150)
    pg.click('#list .row[data-id="a"] [data-ck]'); pg.wait_for_timeout(2200)
    assert 'Wie war’s?' in pg.ev("document.querySelector('#cft').textContent")
    assert 'Christina hat dir „Elantris“ geschenkt' in pg.ev("document.querySelector('#cfm').textContent")
    pg.click('#cfok'); pg.wait_for_timeout(800)
    # nur das gerade gehörte Buch gewählt, Sturmklänge (gehört, nicht erzählt) zum Dazunehmen
    assert pg.ev("[...document.querySelectorAll('#esel [data-ex]')].map(x=>[x.dataset.ex,x.checked])") == [['a', True], ['b', False]]
    t = pg.ev("document.querySelector('#etext').value")
    assert t.startswith('Hallo Christina,') and '„Elantris“ fertig gehört – ★★★★☆.' in t and 'Mir hat besonders gefallen: die Magie der Aons' in t
    assert pg.ev("!!document.querySelector('#sh2 .cardimg')")
    pg.click('#estars'); pg.wait_for_timeout(300)
    assert '★' not in pg.ev("document.querySelector('#etext').value")
    pg.click('#esel [data-ex="b"]'); pg.wait_for_timeout(300)
    assert '„Elantris“ und „Sturmklänge“ fertig gehört' in pg.ev("document.querySelector('#etext').value")
    pg.context.grant_permissions(['clipboard-read', 'clipboard-write'])
    pg.click('#ecopy'); pg.wait_for_timeout(300)
    assert 'Rückmeldung gegeben?' in pg.ev("document.querySelector('#cft').textContent")
    pg.click('#cfok'); pg.wait_for_timeout(300)
    assert pg.ev("[bz.find('a').toldAt,bz.find('b').toldAt]") == [pg.ev('bz.today()')] * 2
    assert 'Erzählt am' in pg.ev("bz.outCsv({w:'plan'})")
    pg.ev("bz.openSheet('a')"); pg.wait_for_timeout(150)
    assert 'Rückmeldung am' in pg.ev("document.querySelector('#shc').textContent")


def test_erzaehlen_bekommen_und_aus(app):
    pg = app(); setup(pg)
    pg.ev("bz.showTab('wish')"); pg.wait_for_timeout(100)
    pg.click('[data-wm=got]'); pg.wait_for_timeout(150)
    assert 'Danke (3)' in pg.ev("document.querySelector('#wmode').textContent")
    assert not pg.ev("!!document.querySelector('[data-gtell]')")                 # Rückmeldung nur unter „Danke“
    pg.click('[data-wm=tell]'); pg.wait_for_timeout(150)
    txt = pg.ev("document.querySelector('#vwish').textContent")
    assert 'Sturmklänge' in txt and 'Rückmeldung offen' in txt and 'Bei 3 Geschenken ist noch etwas offen' in txt and '2 ohne Danke · 1 ohne Rückmeldung' in txt
    assert pg.ev("!!document.querySelector('[data-gtell=\"Christina\"]')") and not pg.ev("!!document.querySelector('[data-gtell=\"Oma\"]')")
    pg.click('[data-gtell="Christina"]'); pg.wait_for_timeout(500)
    assert pg.ev("document.querySelector('#esel').classList.contains('hide')")     # nur ein Buch: keine Auswahl nötig
    assert '„Sturmklänge“ fertig gehört – ★★★★★.' in pg.ev("document.querySelector('#etext').value")
    pg.ev('bz.closeSheet2()')
    pg.ev("bz.S.books.filter(b=>b.giftFrom).forEach(b=>b.thankAt='2026-12-25');bz.find('b').toldAt='2026-12-27'"); pg.ev("bz.showTab('wish')"); pg.wait_for_timeout(150)
    txt = pg.ev("document.querySelector('#vwish').textContent")
    assert '💬 Rückmeldung 27.12.' in txt and 'alles erledigt' in txt and 'Bei allen Geschenken ist alles erledigt' in txt
    pg.ev("bz.S.books.forEach(b=>b.thankAt='');bz.find('b').toldAt=''")
    # Erinnerung abgeschaltet: nach dem Abhaken keine Frage
    pg.ev("bz.S.tellAsk=false"); pg.ev("bz.showTab('plan')"); pg.wait_for_timeout(150)
    pg.click('#list .row[data-id="a"] [data-ck]'); pg.wait_for_timeout(2200)
    assert pg.ev("document.querySelector('#cf').classList.contains('hide')")
    # Import: Spalte Erzählt am
    csv = pg.ev("bz.outCsv({w:'plan'})")
    assert 'Christina;23.12.2026;;;' in csv          # Geschenk von; Geschenkt am; Bedankt am; Erzählt am (leer); danach Lese-Spalten
    pg.ev("t=>{bz.importCsv(t)}", csv.replace('Christina;23.12.2026;;;', 'Christina;23.12.2026;;01.01.2027;', 1)); pg.wait_for_timeout(150)
    pg.click('#cfok'); pg.wait_for_timeout(300)
    assert pg.ev("bz.find('a').toldAt") == '2027-01-01'


def test_merken_kacheln_nie_abgeschnitten_und_einheitlich(app):
    """.33: Merkliste/Wünsche/Bekommen/Danke (seit Etappe 52 auch Alle Bücher) als Kacheln, auf 320 px in allen Sprachen ganz sichtbar;
    Bekommen und Erzählen mit gleichem Kopf (ohne Punkt am Anfang) und gleicher Karte."""
    for lang in ('de', 'en', 'ru'):
        pg = app(width=320)
        pg.ev(f"bz.setzeSprache('{lang}')"); setup(pg)
        pg.ev("bz.showTab('wish')"); pg.wait_for_timeout(100)
        for wm in ('got', 'tell'):
            pg.click(f'[data-wm={wm}]'); pg.wait_for_timeout(150)
            r = pg.ev("""[...document.querySelectorAll('#wmode .chip')].map(c => {const r = c.getBoundingClientRect();
                return [r.left >= 0 && r.right <= innerWidth + 0.5, c.scrollWidth <= c.clientWidth + 1]})""")
            assert len(r) == 5 and all(a and b for a, b in r), (lang, wm, r)
            assert pg.ev("document.documentElement.scrollWidth") <= 320, (lang, wm)
            assert pg.ev("document.querySelector('#vwish h2').classList.contains('sr')")
            ks = pg.ev("[...document.querySelectorAll('#vwish .gotk .meta')].map(e => e.textContent)")
            assert ks and not any(k.strip().startswith('·') for k in ks), (lang, wm, ks)
        assert not pg.errors
    pg = app(); setup(pg)
    pg.ev("bz.showTab('wish')"); pg.click('[data-wm=got]'); pg.wait_for_timeout(150)
    k = pg.ev("document.querySelector('#vwish .gotk .meta').textContent")
    assert k.startswith('2 Bücher · ') and k.endswith('2 noch ohne Danke'), k
    got = pg.ev("[...document.querySelectorAll('#vwish [data-wid=b] small')].map(e => e.textContent)")
    pg.click('[data-wm=tell]'); pg.wait_for_timeout(150)
    tell = pg.ev("[...document.querySelectorAll('#vwish [data-wid=b] small')].map(e => e.textContent)")
    assert got == tell[:2] == tell[2:] and got[0].startswith('Brandon Sanderson · ✓ gehört') and '★★★★★' in got[0], (got, tell)
    assert '🎁 24.12.2025' in got[1] and '💬 Rückmeldung offen' in got[1]
    assert pg.ev("document.querySelector('#vwish .gotk .meta').textContent") == '2 ohne Danke · 1 ohne Rückmeldung'
    assert pg.ev("document.querySelectorAll('#gef_gjahr option').length") == 3          # Jahresfilter auch hier


def test_erneutes_abhaken_behaelt_das_fertig_datum(app):
    """.33: ein schon fertiges Buch behält sein Datum, wenn es noch einmal (z. B. per Screenshot) abgehakt wird."""
    pg = app()
    b = {'status': 'done', 'done': '2026-12-20', 'umfang': 100, 'stand': 100}
    assert pg.ev(f"(() => {{const b = {b}; bz.Book.prototype.fertigAm.call(b, '2026-12-28'); return b.done}})()".replace('True', 'true')) == '2026-12-20'
    assert pg.ev("(() => {const b = {status: 'run', umfang: 100, stand: 40}; bz.Book.prototype.fertigAm.call(b, '2026-12-28'); return [b.done, b.status, b.stand].join()})()") == '2026-12-28,done,100'
