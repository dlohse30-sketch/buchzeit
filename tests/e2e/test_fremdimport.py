"""Etappe 14c (2): Import aus Goodreads, StoryGraph und League of Comic Geeks; eigene Tabelle mit Lese-Spalten."""
from conftest import add_books
from test_merkliste import ym

GOODREADS = (
    'Book Id,Title,Author,Author l-f,Additional Authors,ISBN,ISBN13,My Rating,Average Rating,Publisher,Binding,'
    'Number of Pages,Year Published,Original Publication Year,Date Read,Date Added,Bookshelves,'
    'Bookshelves with positions,Exclusive Shelf,My Review,Spoiler,Private Notes,Read Count,Owned Copies\n'
    '1,"Der Weg der Könige (Die Sturmlicht-Chroniken, #1)",Brandon Sanderson,"Sanderson, Brandon",,'
    '"=""3453317785""","=""9783453317789""",5,4.6,Heyne,Paperback,1200,2011,2010,2024/03/15,2024/01/02,,,read,,,,1,1\n'
    '2,Kurz gelesen,Anna Autorin,"Autorin, Anna",,,,0,4.0,X,Kindle Edition,200,2020,2020,,2024/01/02,,,currently-reading,,,,0,0\n'
    '3,Will ich lesen,Bert Autor,"Autor, Bert",,,,0,4.0,X,Hardcover,300,2020,2020,,2024/01/02,to-read,,to-read,,,,0,0\n'
    '4,Gehört bei Audible,Clara C,"C, Clara",,,,4,4.0,X,Audible Audio,0,2020,2020,2024/05/01,2024/01/02,,,read,,,,0,0\n'
    '5,Schon da,Dora D,"D, Dora",,,,3,4.0,X,Paperback,250,2020,2020,2024/02/10,2024/01/02,,,read,,,,0,0\n'
)
STORYGRAPH = (
    'Title,Authors,Contributors,ISBN/UID,Format,Read Status,Date Added,Last Date Read,Dates Read,Read Count,'
    'Moods,Pace,Character- or Plot-Driven?,Strong Character Development?,Loveable Characters?,Diverse Characters?,'
    'Flawed Characters?,Star Rating,Review,Content Warnings,Content Warning Description,Tags,Owned?\n'
    'Projekt Hail Mary,Andy Weir,,9783453321304,digital,read,2024/01/01,2024/04/02,2024/03/20-2024/04/02,1,,,,,,,,4.5,,,,,Yes\n'
    'Abgebrochen,"Eva E, Fred F",,,print,did-not-finish,2024/01/01,2024/02/02,,1,,,,,,,,,,,,,No\n'
    'Projekt Hail Mary,Andy Weir,,9783453321304,digital,read,2024/01/01,2024/04/02,,1,,,,,,,,4.5,,,,,Yes\n'
)
LOCG = (
    'Series,Issue,Title,Publisher,Release Date,Format,Read,Wish List,Rating,UPC\n'
    'Batman,125,,DC Comics,2022-06-14,Comic,Yes,No,4,76194134182012511\n'
    'Batman,126,,DC Comics,2099-07-12,Comic,No,No,,\n'
    'Saga,61,,Image,2023-01-25,Digital,No,Yes,,\n'
)


def _import(pg, csv):
    pg.ev("t=>{bz.importCsv(t)}", csv); pg.wait_for_timeout(200)
    return pg.ev("document.querySelector('#cfm').textContent")


def test_goodreads(app):
    pg = app()
    pg.ev("bz.S.gam=false")   # keine Monatsaufgaben-Wahl dazwischen (z. B. am Monatsende)
    add_books(pg, [{'id': 'sd', 'title': 'Schon da', 'author': 'Dora D', 'medium': 'lese', 'umfang': 250,
                    'stand': 250, 'status': 'done', 'done': '2024-02-10', 'rating': 3, 'year': 2024, 'month': 2}])
    msg = _import(pg, GOODREADS)
    assert 'Goodreads' in pg.ev("document.getElementById('cft').textContent")
    assert '1 schon vorhanden · 4 neu · 0 geändert' in msg
    pg.click('#cfok'); pg.wait_for_timeout(300)
    b = pg.ev("JSON.parse(JSON.stringify(bz.S.books.find(b => b.title === 'Der Weg der Könige')))")
    assert b['series'] == 'Die Sturmlicht-Chroniken 1' and b['umfang'] == 1200 and b['medium'] == 'lese'
    assert b['status'] == 'done' and b['done'] == '2024-03-15' and (b['year'], b['month']) == (2024, 3)
    assert b['rating'] == 5 and b['isbn'] == '9783453317789' and b['owned']
    k = pg.ev("JSON.parse(JSON.stringify(bz.S.books.find(b => b.title === 'Kurz gelesen')))")
    assert k['fmt'] == 'ebook' and k['status'] == 'run'
    assert pg.ev("bz.isWish(bz.S.books.find(b => b.title === 'Will ich lesen'))")
    assert pg.ev("bz.S.books.find(b => b.title === 'Gehört bei Audible').medium") == 'hoer'
    # zweiter Import derselben Datei: nichts doppelt
    pg.ev("t=>{bz.importCsv(t)}", GOODREADS); pg.wait_for_timeout(200)
    assert pg.ev("bz.S.books.filter(b => b.title === 'Der Weg der Könige').length") == 1
    assert pg.ev("document.getElementById('ov2').classList.contains('hide')")   # nur Hinweis „Alles schon da“


def test_storygraph_dubletten_und_aenderung(app):
    pg = app()
    add_books(pg, [{'id': 'hm', 'title': 'Projekt Hail Mary', 'author': 'Andy Weir', 'medium': 'lese',
                    'umfang': 550, 'stand': 100, 'status': 'run', 'note': 'meine Notiz', **ym(pg, 0)}])
    msg = _import(pg, STORYGRAPH)
    assert '0 schon vorhanden · 1 neu · 1 geändert' in msg      # Zeile 3 ist eine Dublette in der Tabelle
    pg.click('#cfok'); pg.wait_for_timeout(300)
    hm = pg.ev("JSON.parse(JSON.stringify(bz.find('hm')))")
    assert hm['status'] == 'done' and hm['done'] == '2024-04-02' and hm['rating'] == 4.5 and hm['fmt'] == 'ebook'
    assert hm['note'] == 'meine Notiz' and hm['stand'] == 550
    ab = pg.ev("JSON.parse(JSON.stringify(bz.S.books.find(b => b.title === 'Abgebrochen')))")
    assert ab['status'] == 'dnf' and ab['author'] == 'Eva E'
    pg.click('#undo'); pg.wait_for_timeout(200)
    assert pg.ev("bz.find('hm').status") == 'run'


def test_league_of_comic_geeks(app):
    pg = app()
    msg = _import(pg, LOCG)
    assert '3 neu' in msg
    pg.click('#cfok'); pg.wait_for_timeout(300)
    b = pg.ev("JSON.parse(JSON.stringify(bz.S.books.find(b => b.title === 'Batman #125')))")
    assert b['series'] == 'Batman 125' and b['rel'] == '2022-06-14' and b['status'] == 'done' and b['rating'] == 4
    neu = pg.ev("JSON.parse(JSON.stringify(bz.S.books.find(b => b.title === 'Batman #126')))")
    assert (neu['year'], neu['month']) == (2099, 7) and neu['rel'] == '2099-07-12'   # erscheint später: im Erscheinungsmonat
    assert pg.ev("bz.isWish(bz.S.books.find(b => b.title === 'Saga #61'))")
    assert pg.ev("bz.S.books.find(b => b.title === 'Saga #61').fmt") == 'ebook'


def test_eigene_tabelle_mit_lese_spalten(app):
    pg = app()
    add_books(pg, [{'id': 'l1', 'title': 'Leih', 'medium': 'lese', 'src': 'bib', 'rueck': '2027-02-01',
                    'fmt': 'ebook', 'uebers': 'Ü. Setzer', 'umfang': 320, 'stand': 40, 'status': 'run', **ym(pg, 0)},
                   {'id': 'h1', 'title': 'Hör', 'umfang': 600, 'stand': 60, **ym(pg, 0)}])
    csv = pg.ev("bz.outCsv({w:'plan'})")
    kopf = csv.split('\r\n')[0]
    for s in ['Medium', 'Format', 'Übersetzer', 'Rückgabe', 'Seiten', 'Bei Seite']:
        assert s in kopf
    zeile = [z for z in csv.split('\r\n') if z.split(';')[4] == 'Leih'][0].split(';')
    assert zeile[-7:-1] == ['Lesen', 'E-Book', 'Ü. Setzer', '01.02.2027', '320', '40'] and zeile[8] == '' and zeile[-1] == ''   # letzte Spalte: Genre (.29)
    # geänderte Tabelle zurück: Seitenstand und Übersetzer übernehmen
    pg.ev("t=>{bz.importCsv(t)}", csv.replace(';320;40', ';330;120').replace('Ü. Setzer', 'Neu Ü')); pg.wait_for_timeout(200)
    pg.click('#cfok'); pg.wait_for_timeout(300)
    l = pg.ev("JSON.parse(JSON.stringify(bz.find('l1')))")
    assert (l['umfang'], l['stand'], l['uebers'], l['medium'], l['rueck']) == (330, 120, 'Neu Ü', 'lese', '2027-02-01')
    assert pg.ev("bz.find('h1').umfang") == 600


def test_erkennung_und_hilfen(app):
    pg = app()
    assert pg.ev("bz.quelleErkennen(['Title','Author','Exclusive Shelf'])") == 'goodreads'
    assert pg.ev("bz.quelleErkennen(['Title','Authors','ISBN/UID','Read Status'])") == 'storygraph'
    assert pg.ev("bz.quelleErkennen(['Series','Issue','Publisher'])") == 'locg'
    assert pg.ev("bz.quelleErkennen(['Bereich','Titel','Autor'])") is None
    assert pg.ev("bz.datumAus('03/15/2024')") == '2024-03-15'
    assert pg.ev("bz.titelReihe('Ohne Reihe').series") == ''
