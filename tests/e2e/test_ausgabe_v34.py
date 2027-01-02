"""Etappe 22 Teil 2 (.34): Datenformat für Ausgabe, Tags, Zitate; Umstellung alter Daten; dreisprachig."""


def test_umstellung_alte_quelle_kindle(app):
    pg = app()
    b = pg.ev("JSON.parse(JSON.stringify(bz.mk({title: 'K', medium: 'lese', src: 'kin', umfang: 300})))")
    assert (b['src'], b['fmt'], b['plat']) == ('kauf', 'ebook', 'kin')
    b = pg.ev("JSON.parse(JSON.stringify(bz.mk({title: 'P', medium: 'lese', src: 'ku', fmt: 'ebook', plat: 'tol', umfang: 300})))")
    assert (b['src'], b['plat']) == ('ku', 'tol') and 'einb' not in b and 'bes' not in b
    b = pg.ev("JSON.parse(JSON.stringify(bz.mk({title: 'D', medium: 'lese', einb: 'hc', bes: ['farb', 'quatsch', 'samm'], plat: 'kin', umfang: 300})))")
    assert (b['einb'], b['bes']) == ('hc', ['farb', 'samm']) and 'plat' not in b
    h = pg.ev("JSON.parse(JSON.stringify(bz.mk({title: 'H', umfang: 300, einb: 'hc', plat: 'kin'})))")
    assert 'einb' not in h and 'plat' not in h                                          # Hörbücher bleiben wie bisher


def test_tags_zitate_isbn_saeubern(app):
    pg = app()
    b = pg.ev("JSON.parse(JSON.stringify(bz.mk({title: 'T', tags: [' Urlaub ', 'urlaub', 'Lesekreis', '', 5], zitate: [{t: ' Ein Satz ', s: 'S. 12', d: '2026-12-01'}, {t: '  '}], isbn: '978-3-608-93819-7'})))")
    assert b['tags'] == ['Urlaub', 'Lesekreis'] and b['zitate'] == [{'t': 'Ein Satz', 's': 'S. 12', 'd': '2026-12-01'}]
    assert b['isbn'] == '9783608938197'
    assert pg.ev("bz.isbnOk('978-3-608-93819-7')") and not pg.ev("bz.isbnOk('9783608938190')")
    assert pg.ev("bz.isbnOk('3-608-93819-0')") is not None
    assert 'tags' not in pg.ev("JSON.parse(JSON.stringify(bz.mk({title: 'x'})))")


def test_quellen_lesen_dreisprachig(app):
    pg = app()
    for lang, ku, abo in (('de', 'Kindle Unlimited', 'Abo'), ('en', 'Kindle Unlimited', 'Subscription'), ('ru', 'Kindle Unlimited', 'Подписка')):
        pg.ev(f"bz.setzeSprache('{lang}')")
        pg.ev("bz.openSheet(null)"); pg.click('#f_med [data-med=lese]'); pg.wait_for_timeout(100)
        t = pg.ev("document.getElementById('f_src').textContent")
        assert ku in t and abo in t, (lang, t)
        pg.ev("bz.closeSheet()")


from conftest import add_books

MEHR = "document.querySelectorAll('#shc details.fmore').forEach(d => d.open = true)"


def _lese(pg):
    y = int(pg.ev('bz.today()')[:4])
    add_books(pg, [{'id': 'p1', 'title': 'Gedruckt', 'umfang': 300, 'medium': 'lese', 'year': y, 'month': 12},
                   {'id': 'e1', 'title': 'Digital', 'umfang': 300, 'medium': 'lese', 'fmt': 'ebook', 'src': 'ku', 'year': y, 'month': 12}])


def test_ausgabe_im_buch_fenster(app):
    for lang in ('de', 'en', 'ru'):
        pg = app(); pg.ev(f"bz.setzeSprache('{lang}')"); pg.ev('bz.S.gam=false'); _lese(pg)
        pg.ev("bz.openSheet('p1')"); pg.ev(MEHR); pg.ev("document.getElementById('f_ausg').open = true")
        assert pg.ev("!document.getElementById('f_druckw').classList.contains('hide')")
        assert pg.ev("document.getElementById('f_platw').classList.contains('hide')")
        pg.click('[data-einb=hc]'); pg.click('[data-bes=farb]'); pg.click('[data-bes=samm]')
        pg.fill('#f_isbn', '978-3-608-93819-0'); pg.wait_for_timeout(50)
        assert pg.ev("!document.getElementById('f_isbnw').classList.contains('hide')")      # falsche Prüfziffer
        pg.click('#f_save'); pg.wait_for_timeout(100)
        assert pg.ev("!!document.getElementById('f_isbn')")                                  # nicht gespeichert
        pg.fill('#f_isbn', '978-3-608-93819-7'); pg.click('#f_save'); pg.wait_for_timeout(150)
        b = pg.ev("JSON.parse(JSON.stringify(bz.find('p1')))")
        assert (b['einb'], b['bes'], b['isbn']) == ('hc', ['farb', 'samm'], '9783608938197'), lang
        pg.ev("bz.openSheet('e1')"); pg.ev(MEHR); pg.ev("document.getElementById('f_ausg').open = true")
        pg.click('[data-plat=tol]'); pg.click('#f_save'); pg.wait_for_timeout(150)
        b = pg.ev("JSON.parse(JSON.stringify(bz.find('e1')))")
        assert b['plat'] == 'tol' and b['src'] == 'ku' and 'einb' not in b
        assert not pg.errors


def test_tags_und_filter(app):
    pg = app(); pg.ev('bz.S.gam=false'); _lese(pg); pg.ev("bz.setMode('all')")
    pg.ev("bz.openSheet('p1')"); pg.ev(MEHR)
    pg.fill('#f_tagi', 'Urlaub, Lesekreis'); pg.press('#f_tagi', 'Enter')
    assert pg.ev("bz.draft.tags") == ['Urlaub', 'Lesekreis']
    pg.click('[data-tagweg=Lesekreis]')
    assert pg.ev("bz.draft.tags") == ['Urlaub']
    pg.click('#f_save'); pg.wait_for_timeout(150)
    pg.ev("bz.showTab('plan')"); pg.wait_for_timeout(150)
    assert pg.ev("!!document.querySelector('#pf_liste option[value=Urlaub]')") and pg.ev("!!document.querySelector('#pf_quelle option[value=ku]')")
    pg.ev("bz.PLAN_Z.filter='tag:Urlaub'; bz.render()")
    assert 'Gedruckt' in pg.ev("document.getElementById('list').textContent") and 'Digital' not in pg.ev("document.getElementById('list').textContent")
    pg.ev("bz.PLAN_Z.filter='ku'; bz.render()")
    assert 'Digital' in pg.ev("document.getElementById('list').textContent") and 'Gedruckt' not in pg.ev("document.getElementById('list').textContent")
    pg.ev("bz.PLAN_Z.filter='all'; bz.openSheet('e1')"); pg.ev(MEHR)
    assert pg.ev("!!document.querySelector('[data-tagneu=Urlaub]')")                         # Vorschlag
    assert not pg.errors


def test_zitate_ocr_karte_und_erinnerung(app):
    for lang in ('de', 'en', 'ru'):
        pg = app(); pg.ev(f"bz.setzeSprache('{lang}')"); pg.ev('bz.S.gam=false'); _lese(pg)
        pg.ev("bz.openSheet('p1')"); pg.ev(MEHR)
        pg.click('#f_ztneu'); pg.wait_for_timeout(100)
        pg.ev("window.__ocrStub = ['Es war ein-\\nmal ein klei-\\nner Satz.']")
        pg.set_input_files('#zt_f', {'name': 'seite.png', 'mimeType': 'image/png', 'buffer': b'\\x89PNG'})
        pg.wait_for_function("document.getElementById('zt_t').value.length > 0")
        assert pg.ev("document.getElementById('zt_t').value") == 'Es war einmal ein kleiner Satz.'
        pg.fill('#zt_s', 'S. 12'); pg.click('#zt_ok'); pg.wait_for_timeout(100)
        assert pg.ev("bz.draft.zitate.length") == 1
        pg.click('[data-ztkarte="0"]'); pg.wait_for_function("!!document.querySelector('#zimg img')", timeout=8000)
        pg.ev('bz.closeSheet2()'); pg.click('#f_save'); pg.wait_for_timeout(150)
        assert pg.ev("bz.find('p1').zitate[0].s") == 'S. 12'
        assert not pg.errors


def test_collage_und_stapel_quest(app):
    for lang in ('de', 'en', 'ru'):
        pg = app(); pg.ev(f"bz.setzeSprache('{lang}')"); pg.ev('bz.S.gam=true'); h = pg.ev('bz.today()'); y = int(h[:4])
        add_books(pg, [{'id': f's{i}', 'title': f'Stapel {i}', 'umfang': 300, 'owned': True, 'year': y, 'month': 12} for i in range(4)]
                  + [{'id': 'f1', 'title': 'Fertig', 'umfang': 300, 'status': 'done', 'stand': 300, 'done': h, 'year': y, 'month': int(h[5:7])}])
        z = pg.ev(f"bz.StapelQuest.neu(bz.S.books, 3, '{y}-11-15')")
        assert z['bis'] == f'{y}-12-31' and sorted(z['ids']) == ['s0', 's1', 's2', 's3']
        pg.ev("bz.showTab('ach')"); pg.wait_for_timeout(150)
        pg.click('[data-stq="3"]'); pg.wait_for_timeout(150)
        assert pg.ev("bz.S.stq.n") == 3 and pg.ev("!!document.querySelector('#vach .stq .lvlt')")
        pg.ev(f"bz.change(() => {{const b = bz.find('s1'); b.status='done'; b.stand=300; b.done='{h}'}}, '')")
        assert pg.ev(f"bz.StapelQuest.stand(bz.S.stq, bz.S.books, '{h}').ist") == 1
        pg.ev("bz.showTab('stats')"); pg.wait_for_timeout(150)
        pg.ev("bz.setStatSub && bz.setStatSub('ov')")
        pg.ev(f"bz.collageFenster('{h[:7]}')"); pg.wait_for_function("!!document.querySelector('#climg img')", timeout=8000)
        assert pg.ev("document.getElementById('clname').textContent")
        assert not pg.errors


def test_buchfenster_neue_teile_passen_auf_320px(app):
    """Ausgabe-, Tag- und Zitat-Bereich: nichts steht rechts über oder ist abgeschnitten (DE/EN/RU, 320 px)."""
    for lang in ('de', 'en', 'ru'):
        pg = app(width=320); pg.ev(f"bz.setzeSprache('{lang}')"); pg.ev('bz.S.gam=false'); _lese(pg)
        pg.ev("bz.change(() => {const b = bz.find('p1'); b.tags = ['Urlaub']; b.zitate = [{t: 'Ein langes Zitat, das über mehrere Zeilen gehen muss, damit wir es prüfen.', s: 'S. 1', d: '2026-12-01'}]}, '')")
        pg.ev("bz.openSheet('p1')"); pg.ev(MEHR); pg.ev("document.getElementById('f_ausg').open = true")
        aus = pg.ev("""[...document.querySelectorAll('#f_tagw .chip, #f_tagw button, #f_ztw button, #f_ztw q, #f_ausw .chip, #f_ausw .btn')].filter(c => {
            const r = c.getBoundingClientRect(); return r.width && (r.right > innerWidth + 0.5 || c.scrollWidth > c.clientWidth + 1)}).map(c => c.textContent)""")
        assert aus == [], (lang, aus)
        assert not pg.errors
