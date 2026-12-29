"""„Neu in dieser Version“ nach einem Update und „Was ist neu“ zum Nachlesen."""
from conftest import add_books


def popup(pg):
    pg.wait_for_timeout(2600)
    return pg.ev("document.querySelector('#ov2').classList.contains('hide')?null:document.querySelector('#sh2').innerText")


def test_neu_nach_update(app):
    pg = app()
    assert popup(pg) is None                                   # erster Start ohne Bücher: nichts
    add_books(pg, [{'id': 'a', 'title': 'Buch', 'umfang': 300, 'year': 2027, 'month': 1}])
    pg.ev("bz.S.gam=false;bz.change(()=>{},'');localStorage.removeItem('buchzeit.seen')")
    pg.reload(); pg.wait_for_function('window.bz && bz.S')
    t = popup(pg)
    assert t and 'Neu in dieser Version' in t
    assert t.count('Version 2') == min(10, pg.ev("bz.NEWS_N"))          # höchstens 10 Versionen
    assert pg.ev("'Version '+bz.vName(bz.NEWS.find(bz.newsUser).v)") in t     # die neueste (nicht interne) ist dabei
    # „Zeigen ›“ schließt und springt hin (die neuesten Einträge haben nicht immer einen Link: dann „Weiter“)
    pg.ev("(document.querySelector('#sh2 [data-ngo]') || [...document.querySelectorAll('#sh2 button')].find(b => /Weiter/.test(b.textContent))).click()"); pg.wait_for_timeout(300)
    assert pg.ev("document.querySelector('#ov2').classList.contains('hide')")
    pg.reload(); pg.wait_for_function('window.bz && bz.S')
    assert popup(pg) is None                                   # nur einmal
    # nur, was seit der zuletzt gesehenen Version neu ist
    pg.ev("localStorage.setItem('buchzeit.seen','2026-12-23-11')")
    pg.reload(); pg.wait_for_function('window.bz && bz.S')
    t = popup(pg)
    assert t and 'Merkliste: Bücher für irgendwann' not in t and 'Version 23.12.2026-11' not in t
    pg.ev('bz.closeSheet2()')
    # Nachlesen in der Anleitung
    pg.ev("bz.showTab('set');document.querySelector('#setguide').open=true;document.querySelector('#newsb').click()"); pg.wait_for_timeout(200)
    t = pg.ev("document.querySelector('#sh2').innerText")
    assert 'Was ist neu' in t and pg.ev("bz.NEWS.find(bz.newsUser).p[0].t.slice(0, 30)") in t   # neuester Eintrag, nicht ein fester alter Text
    # „Ansehen“ führt zur passenden Stelle (die Liste zeigt nur die letzten Einträge, daher der erste Knopf)
    pg.ev("(document.querySelector('#sh2 [data-ngo]') || document.querySelector('#sh2 [data-close]') || document.querySelector('#sh2 button')).click()"); pg.wait_for_timeout(300)
    assert pg.ev("document.querySelector('#ov2').classList.contains('hide')")


def test_versionsnummern_und_interne_versionen(app):
    pg = app()
    # neue Form JJJJ.MM.TT.n: vergleichbar mit der alten, am selben Tag jünger
    keys = pg.ev("['2026-12-28-40','2026.12.28.1','2026.12.28.2','2026.12.29.1','2026-12-27-99'].map(bz.vKey)")
    assert sorted(keys) == [keys[4], keys[0], keys[1], keys[2], keys[3]]
    assert pg.ev("bz.vName('2026.12.28.1')") == '2026.12.28.1' and pg.ev("bz.vName('2026-12-23-11')") == '23.12.2026-11'
    assert pg.ev("document.querySelector('#vno').textContent") == pg.ev('self.BZ_VERSION')
    # rein technische Versionen: kein Fenster nach dem Update, nur unter „Technische Änderungen“
    add_books(pg, [{'id': 'a', 'title': 'Buch', 'umfang': 300, 'year': 2027, 'month': 1}])
    pg.ev("bz.S.gam=false;bz.change(()=>{},'');localStorage.setItem('buchzeit.seen','2026-12-28-39')")
    pg.reload(); pg.wait_for_function('window.bz && bz.S')
    t = popup(pg)
    neu = pg.ev("bz.NEWS.find(n => !n.intern).v")                    # neueste Version mit Fenster (.40 ist intern)
    assert t and ('Version ' + neu) in t and 'Bibliothek' not in t   # neueste oben, Technisches nicht (die Liste zeigt höchstens 10)
    pg.ev('bz.closeSheet2()')
    pg.ev("bz.showTab('set');document.querySelector('#setguide').open=true;document.querySelector('#newsb').click()"); pg.wait_for_timeout(200)
    assert 'Technische Änderungen' in pg.ev("document.querySelector('#sh2').innerText")
    assert 'Bibliothek' in pg.ev("document.querySelector('#sh2 .ntech').textContent")
    # ohne Service Worker (Test-Server): verständlicher Hinweis statt Fehler
    pg.ev('bz.closeSheet2()'); pg.click('#updchk'); pg.wait_for_timeout(300)
    assert 'Updates gibt es' in pg.ev("document.querySelector('#tmsg').textContent")
