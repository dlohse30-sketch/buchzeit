"""Etappe 20: Deutsch / Englisch – Erkennung, Umschalter, feste Texte, Einheiten, Monate."""
from conftest import add_books
from test_merkliste import ym


def test_erkennung(app):
    pg = app()
    assert pg.ev("bz.erkennen(['de-DE'])") == 'de'
    assert pg.ev("bz.erkennen(['de-AT', 'en'])") == 'de'
    assert pg.ev("bz.erkennen(['fr-FR'])") == 'en'
    assert pg.ev("bz.erkennen(['en-US'])") == 'en'
    assert pg.ev("bz.erkennen([])") == 'en'
    assert pg.ev("bz.sprache()") == 'de'                         # Testbrowser: de-DE


def test_umschalten_und_zurueck(app):
    pg = app()
    add_books(pg, [{'id': 'a', 'title': 'Buch', 'umfang': 90, **ym(pg, 0)}])
    pg.ev("bz.showTab('set')")
    pg.click('#langseg [data-lang=en]'); pg.wait_for_timeout(150)
    assert pg.ev("document.documentElement.lang") == 'en'
    assert pg.ev("document.querySelector('#tab-stats .tl').textContent") == 'Stats'
    assert pg.ev("document.querySelector('#tab-wish .tl').textContent") == 'Lists'
    pg.ev("bz.showTab('plan')"); pg.wait_for_timeout(100)
    assert pg.ev("document.getElementById('q').placeholder").startswith('Search title, author, narrator')
    assert pg.ev("bz.fmt(90)") == '1 h 30 min'
    assert 'January' in pg.ev("bz.MN.join(' ')")
    pg.reload(); pg.wait_for_function('window.bz && bz.S')
    assert pg.ev("bz.sprache()") == 'en'                         # gemerkt
    assert pg.ev("document.querySelector('#tab-stats .tl').textContent") == 'Stats'
    pg.ev("bz.setzeSprache('de')")
    assert pg.ev("document.querySelector('#tab-stats .tl').textContent") == 'Statistik'
    assert pg.ev("bz.fmt(90)") == '1 Std. 30 Min.'
    assert pg.ev("bz.MN[2]") == 'März'
    assert not pg.errors


def test_csv_englisch_hin_und_zurueck(app):
    """Englische Tabelle: Kopf, Komma-Trenner, Punkt als Dezimalzeichen, ISO-Datum – und sie lässt sich wieder laden (auch auf Deutsch)."""
    pg = app()
    add_books(pg, [{'id': 'a', 'title': 'Way of Kings', 'author': 'Sanderson', 'umfang': 90, 'stand': 90,
                    'status': 'done', 'done': '2026-12-01', 'owned': True, **ym(pg, 0)}])
    pg.ev("bz.setzeSprache('en')")
    csv = pg.ev("bz.outCsv({w: 'plan'})")
    kopf = csv.lstrip('\ufeff').split('\r\n')[0]
    assert kopf.startswith('Area,List,Year,Month,Title,Author')
    zeile = csv.split('\r\n')[1]
    assert 'Way of Kings' in zeile and '1.50' in zeile and 'listened' in zeile and '2026-12-01' in zeile and ',yes,' in zeile
    # wieder einlesen: Stand und Datum gehen nicht verloren
    pg.ev("bz.setzeSprache('de')")
    pg.ev("t => { bz.S.books[0].stand = 0; bz.S.books[0].status = 'open'; bz.S.books[0].done = ''; bz.importCsv(t) }", csv)
    pg.wait_for_timeout(200)
    pg.click('#cfok'); pg.wait_for_timeout(200)
    b = pg.ev("bz.S.books[0]")
    assert b['status'] == 'done' and b['stand'] == 90 and b['done'] == '2026-12-01' and b['owned']
    assert not pg.errors


def test_sprachwahl_auch_im_einfachen_modus(app):
    """Der Umschalter Deutsch / English steht unter „Mein Profil“ – auch in der einfachen Ansicht."""
    pg = app()
    pg.ev("bz.setMode('simple')")
    pg.ev("bz.showTab('set')")
    assert pg.ev("document.body.classList.contains('simple')")
    assert pg.is_visible('#langseg [data-lang=en]')
    pg.click('#langseg [data-lang=en]'); pg.wait_for_timeout(150)
    assert pg.ev("bz.sprache()") == 'en'
    assert not pg.errors


def test_ansichten_auf_englisch(app):
    """Plan, Merkliste, Wunschliste, Erfolge und Reihen zeichnen sich auf Englisch ohne Fehler und ohne deutsche Reste."""
    pg = app()
    add_books(pg, [{'id': 'a', 'title': 'Band Eins', 'series': 'Saga 1', 'umfang': 600, 'status': 'done', 'done': pg.ev("bz.today()"), **ym(pg, 0)},
                   {'id': 'b', 'title': 'Band Zwei', 'series': 'Saga 2', 'umfang': 600, **ym(pg, 1)}])
    pg.ev("bz.setzeSprache('en')")
    for tab, sec, wort, nicht in [('ach', 'ach', 'Level', 'Stufe'), ('series', 'ser', 'series', 'Reihen'), ('wish', 'wish', 'Wishlist', 'Merkliste'), ('stats', 'stats', 'Overview', 'Überblick')]:
        pg.ev(f"bz.showTab('{tab}')"); pg.wait_for_timeout(100)
        txt = pg.ev(f"document.querySelector('#v{sec}').innerText")
        assert wort in txt, (tab, txt[:300])
        assert nicht not in txt, (tab, txt[:300])
    pg.ev("bz.setzeSprache('de')")
    assert not pg.errors


def test_genres_je_sprache(app):
    """Standard-Genres erscheinen in der gewählten Sprache, werden in jeder Sprache erkannt; eigene bleiben unverändert."""
    pg = app()
    add_books(pg, [{'id': 'g1', 'title': 'Krimi', 'genre': 'Krimi & Thriller', 'umfang': 60, **ym(pg, 0)},
                   {'id': 'g2', 'title': 'Eigen', 'genre': 'Weltraumoper', 'umfang': 60, **ym(pg, 0)}])
    assert pg.ev("bz.genreName('Classics')") == 'Klassiker'
    pg.ev("bz.setzeSprache('en')")
    assert pg.ev("bz.genreName('Krimi & Thriller')") == 'Crime & thriller'
    assert pg.ev("bz.genreName('Weltraumoper')") == 'Weltraumoper'
    assert pg.ev("bz.genreKey('Classics')") == pg.ev("bz.genreKey('klassiker')") == 'gn.klassiker'
    csv = pg.ev("bz.outCsv({w: 'plan'})")
    assert csv.split('\r\n')[0].rstrip().endswith(',Genre') and 'Crime & thriller' in csv
    pg.ev("bz.setzeSprache('de')")
    pg.ev("t => { bz.find('g1').genre = ''; bz.importCsv(t) }", csv); pg.wait_for_timeout(200)
    pg.click('#cfok'); pg.wait_for_timeout(200)
    assert pg.ev("bz.genreName(bz.find('g1').genre)") == 'Krimi & Thriller'
    assert not pg.errors


def test_anleitung_englisch(app):
    """Die englische Anleitung hat dieselben Kapitel und gleich viele Schritte und Tipps; sie erscheint nach dem Umschalten."""
    pg = app()
    g, ge, r, re_, n, ne, gr, rr, nr = pg.ev("bz.anleitungZahl()")
    assert (g, r) == (ge, re_) == (gr, rr) and n == ne == nr
    pg.ev("bz.setzeSprache('en')")
    h = pg.ev("bz.guideHTML()")
    assert 'How it works' in h and 'First steps' in h and 'So geht' not in h
    pg.ev("bz.setzeSprache('de')")
    assert "So geht's" in pg.ev("bz.guideHTML()")
    assert not pg.errors


def test_audible_guthaben_aus_wunschliste(app, tmp_path):
    """Englische Audible-Wunschliste: Bücher und Guthaben samt Tag des nächsten Guthabens werden übernommen."""
    pg = app(); pg.ev('bz.S.gam=false')
    pg.ev("bz.setzeSprache('en')")
    txt = ('Wish List\nYou have 0 credits\nNext credit arrives on Jan 11, 2027.\n49 Titles Title: A-Z\n'
           'Das siebte Kreuz\nBy Anna Seghers\n14h 2m\nLibrary Discover Profile')
    pg.ev(f"window.__ocrStub=[{txt!r}]; bz.S.cred.n=3")
    from PIL import Image
    f = tmp_path / 'w.png'; Image.new('RGB', (40, 80), 'white').save(f)
    pg.ev("bz.menue('buch')"); pg.set_input_files('#fabimp', str(f)); pg.wait_for_selector('#impgo', timeout=10000)
    h = pg.ev("document.querySelector('#sh2 .chg').textContent")
    assert 'Audible credits' in h and 'Das siebte Kreuz' in h
    pg.click('#impgo'); pg.wait_for_timeout(300)
    assert pg.ev("[bz.S.cred.n, bz.S.cred.tag]") == [0, 11]
    assert pg.ev("bz.S.books.some(b=>b.title==='Das siebte Kreuz' && b.author==='Anna Seghers')")
    pg.ev("bz.setzeSprache('de')")
    assert not pg.errors


def test_nichts_breiter_als_der_bildschirm(app):
    """Version .30: nichts (auch kein unsichtbarer Screenreader-Text) macht die Seite breiter als das Handy."""
    for lang in ('de', 'en', 'ru'):
        pg = app(width=360)
        pg.ev(f"bz.setzeSprache('{lang}')")
        pg.ev('bz.demoStart()'); pg.wait_for_function('window.bz && bz.S.books.length>20'); pg.ev('bz.closeSheet2()')
        for tab in ('plan', 'stats', 'series', 'ach', 'wish', 'set'):
            pg.ev(f"bz.showTab('{tab}')"); pg.wait_for_timeout(150)
            assert pg.ev("document.documentElement.scrollWidth") <= 360, (lang, tab)
        assert not pg.errors


def test_infoseite_dreisprachig(browser, base_url):
    """Etappe 21: Infoseite und Datenschutz in DE/EN/RU, hreflang, Hinweis nach Browsersprache (Etappe 64), Umschalter merkt sich die Wahl."""
    for loc, ziel in (('ru-RU', 'info.ru.html'), ('de-DE', 'info.html'), ('fr-FR', 'info.en.html')):
        ctx = browser.new_context(locale=loc); pg = ctx.new_page()
        pg.goto(base_url + 'info.html'); pg.wait_for_load_state()
        assert pg.url.endswith('info.html')                       # Etappe 64: keine Weiterleitung, nur ein Hinweis
        if ziel != 'info.html':
            pg.click('.sprachhinweis a'); pg.wait_for_load_state()
        assert pg.url.endswith(ziel), (loc, pg.url)
        h = pg.evaluate("[...document.querySelectorAll('link[rel=alternate]')].map(l => l.hreflang).sort().join()")
        assert h == 'de,en,ru,x-default'
        ctx.close()
    ctx = browser.new_context(locale='de-DE'); pg = ctx.new_page()
    pg.goto(base_url + 'datenschutz.html'); pg.click('nav.lang a[hreflang=en]'); pg.wait_for_load_state()
    assert pg.url.endswith('datenschutz.en.html') and pg.evaluate("localStorage.getItem('buchzeit.lang')") == 'en'
    assert 'mailto:' in pg.content()
    pg.goto(base_url + 'info.html'); pg.wait_for_load_state()
    assert pg.inner_text('.sprachhinweis') == 'This page in English →'   # Wahl gilt auch für die Infoseite
    pg.goto(base_url); pg.wait_for_function('window.bz && bz.S')          # … und für die App samt ihren Links
    assert pg.evaluate("document.querySelector('a[data-i18n-seite=info]').getAttribute('href')") == 'info.en.html'
    ctx.close()


def test_video_je_sprache(app):
    """Etappe 21: das Teaser-Video kommt in der gewählten Sprache."""
    pg = app()
    assert pg.ev("document.querySelector('video[data-vid]').src").endswith('teaser.de.mp4')
    pg.ev("bz.setzeSprache('ru')")
    assert pg.ev("document.querySelector('video[data-vid]').src").endswith('teaser.ru.mp4')
    assert pg.ev("document.querySelector('video[data-vid]').poster").endswith('teaser.ru.jpg')
    pg.ev("bz.setzeSprache('de')")
