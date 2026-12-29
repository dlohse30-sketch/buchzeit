"""Einfacher Modus und geführte Einrichtung."""
from conftest import add_books

VIS = "(s=>{const e=document.querySelector(s);return !!e&&getComputedStyle(e).display!=='none'})"


def step(pg):
    return pg.ev("document.querySelector('#sh2 h3').textContent")


def dots(pg):
    return pg.ev("document.querySelectorAll('#sh2 .obdots i').length")


def test_neu_einfach_mit_einrichtung(app):
    """.38: Willkommen → Fragen zu dir (Medium, Quelle, Tempo auf einer Seite) → erstes Buch → Vorschau → Sichern."""
    pg = app()
    assert pg.ev("document.body.classList.contains('simple')")
    assert not pg.ev(f"{VIS}('#tab-ach')") and not pg.ev(f"{VIS}('#tab-series')") and pg.ev(f"{VIS}('#tab-stats')")
    pg.click('#obopen'); pg.wait_for_timeout(200)
    assert step(pg) == 'Willkommen bei BuchZeit' and dots(pg) == 4      # ohne Bücher keine Vorschau
    assert pg.ev("document.querySelectorAll('#sh2 .obhi li').length") == 3
    assert pg.ev("document.querySelector('#obnext').textContent") == "Los geht’s"
    pg.click('#obnext'); pg.wait_for_timeout(100)
    assert step(pg) == 'Ein paar Fragen zu dir'
    pg.click('[data-obs="both"]'); pg.wait_for_timeout(100)
    assert not pg.ev("document.querySelector('#sh2 .obaud').open")       # Guthaben freiwillig, eingeklappt
    pg.ev("document.querySelector('#sh2 .obaud').open=true")
    pg.fill('#obcp', '2'); pg.fill('#obcn', '3'); pg.fill('#obspq', '20')
    pg.ev("(()=>{const r=document.querySelector('#obt');r.value=120;r.dispatchEvent(new Event('input',{bubbles:true}))})()")
    assert '2:00' in pg.ev("document.querySelector('#obv').textContent")
    pg.click('#obnext'); pg.wait_for_timeout(100)
    assert step(pg) == 'Dein erstes Buch' and pg.ev("!!document.getElementById('obtt')")   # Eingabe gleich offen
    assert pg.ev("document.querySelector('#obnext').textContent") == 'Später'
    for t, h in [('Elantris', '28'), ('Der Hobbit', '10.5')]:
        pg.fill('#obtt', t); pg.fill('#obth', h); pg.press('#obth', 'Enter'); pg.wait_for_timeout(150)
    assert pg.ev('bz.S.books.length') == 2 and pg.ev("bz.S.books[1].umfang") == 630
    assert step(pg) == 'Deine ersten Bücher'
    assert dots(pg) == 5 and pg.ev("document.querySelector('#obnext').textContent") == 'Weiter'
    pg.click('#obnext'); pg.wait_for_timeout(100)
    assert step(pg) == 'So sieht dein Plan aus' and 'Std. pro Tag' in pg.ev("document.querySelector('#sh2').textContent")
    pg.click('#obplan'); pg.wait_for_timeout(150)
    assert step(pg) == 'Plan sichern' and 'nicht überprüft' in pg.ev("document.querySelector('#sh2').textContent")
    pg.click('#oblater'); pg.wait_for_timeout(200)
    s = pg.ev('({ui:bz.S.ui,onb:bz.S.onb,src:bz.S.defSrc,q:bz.S.spoQ,d:bz.S.perDay,c:bz.S.cred,h:bz.S.hint.drv,tp:bz.S.hint.tp})')
    assert s['ui'] == 'simple' and s['onb'] and s['src'] == 'aud' and s['q'] == 20 and s['d'] == 120 and s['h'] == 'later'
    assert s['c']['per'] == 2 and s['c']['n'] == 3 and s['tp'] == []
    assert pg.ev(f"{VIS}('#fsb')") and '1 von 4' in pg.ev("document.querySelector('#fsb').textContent")
    assert not pg.ev(f"{VIS}('#achb')")


def test_spaeter_ueberspringt_vorschau_und_zurueck(app):
    pg = app()
    pg.ev('bz.openOnboard()'); pg.wait_for_timeout(100)
    pg.click('#obnext'); pg.click('#obnext'); pg.wait_for_timeout(100)
    pg.click('#obnext'); pg.wait_for_timeout(100)            # „Später“
    assert step(pg) == 'Plan sichern' and dots(pg) == 4
    pg.click('#obback'); pg.wait_for_timeout(100)
    assert step(pg) == 'Dein erstes Buch'


def test_erstes_buch_beim_lesen_in_seiten(app):
    """.38: Wer nur liest, gibt beim ersten Buch Seiten statt Stunden an."""
    pg = app()
    pg.ev('bz.openOnboard()'); pg.click('#obnext'); pg.wait_for_timeout(100)
    pg.click('#obmed [data-obm=lese]'); pg.click('#obnext'); pg.wait_for_timeout(100)
    assert 'Seiten' in pg.ev("document.querySelector('label[for=obth]').textContent")
    pg.fill('#obtt', 'Dune'); pg.fill('#obth', '412'); pg.click('#obtadd'); pg.wait_for_timeout(150)
    b = pg.ev("({m:bz.S.books[0].medium,u:bz.S.books[0].umfang})")
    assert b == {'m': 'lese', 'u': 412}


def test_erste_schritte_und_reiter_hinweise(app):
    """.38: „Erste Schritte“ in jeder Ansicht und ausblendbar; Hinweis beim ersten Besuch eines Reiters, einmal."""
    pg = app()
    pg.ev("bz.S.onb=true;bz.S.hint.tp=[];bz.setMode('all')")
    add_books(pg, [{'id': 'a', 'title': 'A', 'umfang': 600, 'year': 2027, 'month': 1}])
    pg.ev("bz.showTab('plan')"); pg.wait_for_timeout(100)
    assert pg.ev(f"{VIS}('#fsb')") and '1 von 4' in pg.ev("document.querySelector('#fsb').textContent")
    pg.ev("document.querySelector('[data-fs=weg]').click()"); pg.wait_for_timeout(100)
    assert not pg.ev(f"{VIS}('#fsb')") and pg.ev('bz.S.hint.fs') == 1
    pg.ev("bz.showTab('stats')"); pg.wait_for_timeout(150)
    assert pg.ev("!!document.querySelector('#vstats .tabtip')")
    pg.ev("document.querySelector('[data-tipok]').click()"); pg.wait_for_timeout(100)
    assert pg.ev("bz.S.hint.tp") == ['stats']
    pg.ev("bz.showTab('plan')"); pg.ev("bz.showTab('stats')"); pg.wait_for_timeout(150)
    assert not pg.ev("!!document.querySelector('#vstats .tabtip')")
    pg.ev("bz.showTab('wish')"); pg.wait_for_timeout(150)
    assert 'Merkliste' in pg.ev("document.querySelector('#vwish .tabtip').textContent")
    # bestehende Nutzer (ohne neue Einrichtung) sehen keine Reiter-Hinweise
    pg.ev("delete bz.S.hint.tp;bz.showTab('ach')"); pg.wait_for_timeout(150)
    assert not pg.ev("!!document.querySelector('#vach .tabtip')")
    assert not pg.errors


def test_leere_statistik_erklaert(app):
    for lang in ('de', 'en', 'ru'):
        pg = app(width=320)
        pg.ev(f"bz.setzeSprache('{lang}');bz.setMode('all');bz.showTab('stats')"); pg.wait_for_timeout(150)
        assert pg.ev("!!document.querySelector('#vstats .leer [data-leerneu]')")
        assert pg.ev("document.documentElement.scrollWidth") <= 320, lang
    pg.click('[data-leerneu]'); pg.wait_for_timeout(150)
    assert pg.ev("!document.getElementById('ov').classList.contains('hide')")


def test_nach_import_zurueck_in_die_einrichtung(app):
    pg = app()
    pg.ev('bz.openOnboard()'); pg.click('#obnext'); pg.click('#obnext'); pg.wait_for_timeout(100)
    pg.ev("bz.V.obRes={...bz.V.ob,st:'books'};bz.V.ob=null;bz.openStand()"); pg.wait_for_timeout(100)
    pg.ev("bz.change(()=>bz.S.books.push(bz.mk({title:'Mistborn',umfang:900})),'')")
    pg.ev('bz.closeSheet2()'); pg.wait_for_timeout(600)
    assert step(pg) == 'Deine ersten Bücher' and 'Mistborn' in pg.ev("document.querySelector('#sh2').textContent")


def test_bestehender_nutzer_alle_funktionen(app):
    pg = app()
    add_books(pg, [{'id': 'a', 'title': 'A', 'umfang': 600, 'year': 2027, 'month': 1}])
    assert not pg.ev("document.body.classList.contains('simple')")
    assert pg.ev(f"{VIS}('#tab-ach')") and pg.ev(f"{VIS}('#tab-series')")
    pg.ev("bz.openSheet('a')"); pg.wait_for_timeout(100)
    assert not pg.ev("!!document.querySelector('#shc .fmore')")


def test_einfach_bleibt_ohne_reihen_und_geschenke(app):
    """.34 (Checkliste Einfach-Modus): nur Plan, Merkliste, Statistik – Reihen erscheinen nicht mehr von selbst,
    keine Wünsche/Bekommen/Erzählen, im Umplanen kein Reihen-Abstand, keine Saisonfaktoren, kein Lücken füllen,
    Filter nur Alle/Offen/Läuft/Fertig. Beim Umschalten bleiben alle Daten erhalten."""
    pg = app()
    pg.ev("bz.setMode('simple')")
    add_books(pg, [{'id': 'a', 'title': 'Mistborn 1', 'series': 'Mistborn 1', 'umfang': 600, 'year': 2027, 'month': 1},
                   {'id': 'b', 'title': 'Mistborn 2', 'series': 'Mistborn 2', 'umfang': 600, 'year': 2027, 'month': 2},
                   {'id': 'g', 'title': 'Geschenk', 'umfang': 600, 'giftFrom': 'Oma', 'giftAt': '2026-12-24', 'owned': True, 'year': 2027, 'month': 2},
                   {'id': 'm', 'title': 'Merk', 'umfang': 600, 'year': 2199, 'month': 12, 'tags': ['Urlaub'], 'rating': 3.5}])
    assert not pg.ev(f"{VIS}('#tab-series')") and not pg.ev(f"{VIS}('#tab-ach')")
    assert pg.ev("[...document.querySelectorAll('#chips .chip')].map(c => c.dataset.f)") == ['all', 'open', 'run', 'done']
    assert not pg.ev("document.querySelector('#list .mbs')")                                  # keine Abo-Hinweise im Plan
    assert pg.ev(f"{VIS}('#setq')") is not None
    pg.ev("bz.V.wmode = 'got'; bz.showTab('wish')"); pg.wait_for_timeout(150)
    assert not pg.ev("document.getElementById('wmode')") and pg.ev('bz.V.wmode') == 'list'
    pg.ev("document.getElementById('replanb').click()"); pg.wait_for_timeout(300)
    assert not pg.ev("document.querySelector('#sh2 #rpgap, #sh2 #rpfill, #sh2 details.sd')")
    pg.ev('bz.closeSheet2()')
    vorher = pg.ev("JSON.stringify(bz.S.books.map(b => JSON.parse(JSON.stringify(b))))")
    pg.ev("bz.setMode('all')"); pg.ev("bz.setMode('simple')"); pg.ev("bz.setMode('all')")
    assert pg.ev("JSON.stringify(bz.S.books.map(b => JSON.parse(JSON.stringify(b))))") == vorher        # kein Datenverlust
    assert pg.ev(f"{VIS}('#tab-series')") and pg.ev(f"{VIS}('#tab-ach')")
    pg.ev("bz.showTab('wish')"); pg.wait_for_timeout(150)
    assert pg.ev("document.querySelectorAll('#wmode .chip').length") == 4
    assert not pg.errors


def test_buchfenster_statistik_einstellungen_einfach(app):
    pg = app()
    pg.ev("bz.setMode('simple')")
    add_books(pg, [{'id': 'a', 'title': 'A', 'umfang': 600, 'year': 2027, 'month': 1, 'status': 'done', 'stand': 600, 'done': '2026-12-01'}])
    pg.ev("bz.openSheet('a')"); pg.wait_for_timeout(100)
    assert pg.ev("!!document.querySelector('#shc .fmore #f_n')") and pg.ev("!!document.querySelector('#shc #f_r')")
    assert not pg.ev("!!document.querySelector('#shc .fmore #f_t')")
    pg.ev("document.querySelector('#shc .fmore').open=true"); pg.fill('#f_n', 'Stefan Kaminski')
    pg.click('#f_save'); pg.wait_for_timeout(100)
    assert pg.ev("bz.find('a').narrator") == 'Stefan Kaminski'
    pg.ev("bz.showTab('stats')")
    assert pg.ev("document.querySelectorAll('#vstats [data-ssub]').length") == 2
    pg.click('[data-sall]'); pg.wait_for_timeout(100)
    assert pg.ev("document.querySelectorAll('#vstats [data-ssub]').length") == 4
    pg.ev("bz.showTab('set')")
    # Etappe 19: im einfachen Modus Profil und „Meine Daten“, der Rest über „Weitere Einstellungen“
    assert pg.ev(f"{VIS}('#outd')") and not pg.ev(f"{VIS}('#erinw')") and pg.ev(f"{VIS}('.advw')")
    pg.click('#advb'); assert pg.ev(f"{VIS}('#erinw')")
    pg.ev("document.getElementById('profd').open = true")
    pg.click('[data-ui="all"]'); pg.wait_for_timeout(100)
    assert pg.ev('bz.S.ui') == 'all' and not pg.ev(f"{VIS}('.advw')") and pg.ev(f"{VIS}('#tab-ach')")


def test_probemodus_zeigt_alle_funktionen(app):
    pg = app()
    pg.ev("bz.setMode('simple')")
    pg.ev('bz.demoStart()'); pg.wait_for_function('window.bz && bz.S.books.length>20'); pg.ev('bz.closeSheet2()')
    assert pg.ev('bz.S.ui') == 'all' and not pg.ev("document.body.classList.contains('simple')")
    assert 'alle Funktionen' in pg.ev("document.querySelector('.demob').textContent")
    pg.ev('bz.demoEnd()'); pg.wait_for_function("window.bz && !document.querySelector('.demob')"); pg.wait_for_timeout(300)
    assert pg.ev('bz.S.ui') == 'simple'


def test_hinweis_plan_sichern(app):
    pg = app()
    pg.ev("bz.setMode('simple');bz.S.hint.drv='later'")
    add_books(pg, [{'title': f'B{i}', 'umfang': 300, 'year': 2027, 'month': 1} for i in range(5)])
    pg.wait_for_function("document.querySelector('#cft')&&document.querySelector('#cft').textContent==='Plan sichern?'", timeout=6000)
    pg.click('#cfno'); assert pg.ev('bz.S.hint.drv') == 'done'


def test_hinweis_mehr_entdecken(app):
    pg = app()
    pg.ev("bz.setMode('simple')")
    add_books(pg, [{'title': f'B{i}', 'umfang': 300, 'year': 2027, 'month': 1} for i in range(10)])
    pg.wait_for_function("document.querySelector('#cft')&&document.querySelector('#cft').textContent==='Mehr entdecken?'", timeout=6000)
    pg.click('#cfok'); pg.wait_for_timeout(100)
    assert pg.ev('bz.S.ui') == 'all' and pg.ev('bz.S.hint.more') == 1


def test_nach_einrichtung_nicht_hinter_dem_plan(app):
    pg = app()
    pg.ev("bz.openOnboard()"); pg.click('#obnext'); pg.click('#obnext'); pg.wait_for_timeout(100)
    k = pg.ev('bz.curK()')
    pg.ev(f"bz.change(()=>bz.S.books.push(bz.mk({{title:'A',umfang:300,year:{k}//12|0,month:{k}%12+1}})),'')".replace('//12|0', '/12|0'))
    pg.ev("bz.closeSheet2()"); pg.ev("bz.render()")
    assert pg.ev('bz.S.onbAt') == pg.ev('bz.today()')
    assert 'hinter dem' not in pg.ev("document.querySelector('#hero').textContent")
