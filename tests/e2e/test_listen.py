"""hardcover-ideen, Teil 1b: eigene Listen. Zwischen-Gate: alte Sicherung ohne Listen-Verzeichnis, Migration idempotent
und verlustfrei, Drive-Abgleich (Löschen gewinnt, keine Wiederbelebung), Plan- und Tier-Listen-Filter, 320 px DE/EN/RU."""
import json

import pytest
from conftest import add_books

WY, WM = 2199, 12
MEHR = "document.querySelectorAll('#shc details.fmore').forEach(d => d.open = true)"

# Sicherung im Format vor hardcover-ideen (v2, ohne „ls“) – Bücher mit „Tags / Regale“
ALT = {'app': 'buchzeit', 'v': 2, 'exported': '2026-11-01', 'speed': 1.5,
       'set': {'gam': False},
       'books': [{'id': 'a', 'title': 'Sommerbuch', 'umfang': 600, 'year': 2026, 'month': 12, 'tags': ['Urlaub', 'Favoriten']},
                 {'id': 'b', 'title': 'Kurzes', 'umfang': 300, 'year': 2026, 'month': 12, 'tags': ['urlaub', 'Kurz unter 6 h']},
                 {'id': 'c', 'title': 'Merkbuch', 'umfang': 400, 'year': WY, 'month': WM, 'tags': ['Favoriten']},
                 {'id': 'd', 'title': 'Ohne', 'umfang': 400, 'year': 2026, 'month': 12, 'status': 'done', 'done': '2026-11-02',
                  'rating': 4}]}


def _alt_laden(pg):
    pg.ev("bz.setMode('all')")
    pg.ev(f"(bz.importText({json.dumps(json.dumps(ALT))}), 0)"); pg.wait_for_timeout(150)   # nicht auf die Rückfrage warten
    pg.click('#cfok'); pg.wait_for_timeout(300)


def _ls(pg):
    return pg.ev("JSON.parse(JSON.stringify(bz.S.ls))")


def _tags(pg):
    return pg.ev("Object.fromEntries(bz.S.books.map(b => [b.id, b.tags || []]))")


def test_gate_alte_sicherung_verlustfrei_idempotent_filter_intakt(app):
    pg = app(ruhig=True)
    _alt_laden(pg)
    tags = _tags(pg)
    assert tags == {'a': ['Urlaub', 'Favoriten'], 'b': ['urlaub', 'Kurz unter 6 h'], 'c': ['Favoriten'], 'd': []}
    ls = _ls(pg)
    assert sorted(l['n'] for l in ls.values()) == ['Favoriten', 'Kurz unter 6 h', 'Urlaub'], ls   # ohne Duplikate
    # idempotent: weiteres Zeichnen, Neuladen und erneuter Import ändern nichts
    for _ in range(3):
        assert pg.ev("bz.listenAbgleichen()") is False
    pg.reload(); pg.wait_for_function('window.bz && bz.S'); pg.wait_for_timeout(200)
    assert _ls(pg) == ls and _tags(pg) == tags
    _alt_laden(pg)
    assert _ls(pg) == ls and _tags(pg) == tags
    # Plan-Filter über die Liste (unverändert über tags)
    pg.ev("bz.showTab('plan')"); pg.wait_for_timeout(150)
    assert pg.ev("!!document.querySelector('#pf_liste option[value=Urlaub]')")
    pg.ev("bz.PLAN_Z.filter='tag:Urlaub'; bz.render()")
    txt = pg.ev("document.getElementById('list').textContent")
    assert 'Sommerbuch' in txt and 'Kurzes' in txt and 'Ohne' not in txt
    pg.ev("bz.PLAN_Z.filter='all'; bz.render()")
    # Tier-Listen-Filter (unverändert über tags)
    r = pg.ev("""(() => { const L = bz.neueListe('gesamt'); L.filter = {tag: 'favoriten'};
        return L.eintraege(bz.S.books, () => '').map(e => e.key) })()""")
    assert r == [] or all('d' not in k for k in r)
    pg.ev("bz.change(() => { bz.find('a').status = 'done'; bz.find('a').done = '2026-11-03'; bz.find('a').rating = 5 }, '')")
    r = pg.ev("""(() => { const L = bz.neueListe('gesamt'); L.filter = {tag: 'favoriten'};
        return L.eintraege(bz.S.books, () => '').map(e => e.name) })()""")
    assert r == ['Sommerbuch'], r
    # neue Sicherung enthält das Verzeichnis, alte Felder bleiben
    d = json.loads(pg.ev("bz.exportText()"))
    assert d['set']['ls'] == _ls(pg) and d['books'][0]['tags'] == ['Urlaub', 'Favoriten']
    assert pg.ev("bz.listenAbgleichen()") is False
    assert not pg.errors


def test_gate_drive_loeschen_gewinnt_keine_wiederbelebung(app, drive):
    A = app(ruhig=True)
    _alt_laden(A)
    A.ev('bz.driveOn()'); A.wait_for_timeout(1200)
    B = app(ruhig=True)
    B.ev("bz.setMode('all')")
    B.ev('bz.driveOn()'); B.wait_for_timeout(1200)
    assert sorted(l['n'] for l in _ls(B).values()) == ['Favoriten', 'Kurz unter 6 h', 'Urlaub']
    # B geht offline (kein Abgleich) und legt ein weiteres Buch in „Urlaub“; A löscht die Liste
    B.ev("bz.change(() => { bz.find('c').tags = ['Favoriten', 'Urlaub'] }, '')")
    uid = A.ev("Object.entries(bz.S.ls).find(([, l]) => l.n === 'Urlaub')[0]")
    A.ev(f"""bz.change(() => {{ bz.S.listen().loeschen('{uid}'); bz.ABGLEICH.offen = true }}, '')""")
    A.ev('bz.driveSync(false)'); A.wait_for_timeout(900)
    # B gleicht mit altem Stand ab, danach A noch einmal
    for p in (B, A, B):
        p.ev('bz.driveSync(false)'); p.wait_for_timeout(900)
    for p in (A, B):
        ls = _ls(p)
        assert ls[uid].get('del') is True, ls
        assert not any(l['n'].lower() == 'urlaub' and not l.get('del') for l in ls.values())
        assert all('urlaub' not in [x.lower() for x in t] for t in _tags(p).values()), _tags(p)
        assert _tags(p)['c'] == ['Favoriten'] and _tags(p)['b'] == ['Kurz unter 6 h']
        assert p.ev("bz.listenAbgleichen()") is False
        assert len([l for l in ls.values() if not l.get('del')]) == 2   # keine Duplikate
    assert not A.errors and not B.errors


def test_listen_ansicht_anlegen_umbenennen_sortieren_loeschen_und_mehrfach(app):
    pg = app(ruhig=True)
    _alt_laden(pg)
    pg.ev("bz.showTab('wish')"); pg.wait_for_timeout(150)
    pg.ev("document.getElementById('lsov').open = true")
    pg.fill('#lstin', 'Sommerurlaub'); pg.press('#lstin', 'Enter'); pg.wait_for_timeout(150)
    namen = lambda: pg.ev("[...document.querySelectorAll('#lsov .lsl > li b')].map(b => b.textContent)")
    assert namen()[-1] == 'Sommerurlaub' and pg.ev("document.getElementById('lsov').open")
    # gleicher Name (Groß/klein) legt nichts doppelt an
    pg.fill('#lstin', 'sommerurlaub'); pg.click('#lstok'); pg.wait_for_timeout(150)
    assert namen().count('Sommerurlaub') == 1
    # sortieren
    vor = namen()
    pg.click('#lsov .lsl > li:last-child [data-lshoch]'); pg.wait_for_timeout(150)
    assert namen() == vor[:-2] + [vor[-1], vor[-2]]
    # Mehrfachzuordnung im Buch: „Kurzes“ zusätzlich in „Sommerurlaub“
    pg.ev("bz.openSheet('b')"); pg.ev(MEHR)
    pg.click('#f_tagw [data-tagneu="Sommerurlaub"]'); pg.click('#f_save'); pg.wait_for_timeout(200)
    assert pg.ev("bz.find('b').tags") == ['urlaub', 'Kurz unter 6 h', 'Sommerurlaub']
    # umbenennen: Bücher folgen
    pg.ev("bz.showTab('wish')"); pg.wait_for_timeout(150)
    lid = pg.ev("Object.entries(bz.S.ls).find(([, l]) => l.n === 'Urlaub')[0]")
    pg.click(f'#lsov [data-lsid="{lid}"] [data-lsren]'); pg.wait_for_timeout(100)
    pg.fill('#lstren', 'Reise'); pg.press('#lstren', 'Enter'); pg.wait_for_timeout(200)
    assert pg.ev("bz.find('a').tags") == ['Reise', 'Favoriten'] and pg.ev("bz.find('b').tags")[0] == 'Reise'
    # doppelter Name abgelehnt
    pg.click(f'#lsov [data-lsid="{lid}"] [data-lsren]'); pg.wait_for_timeout(100)
    pg.fill('#lstren', 'favoriten'); pg.press('#lstren', 'Enter'); pg.wait_for_timeout(200)
    assert pg.ev("bz.S.ls[%s].n" % json.dumps(lid)) == 'Reise' and pg.ev("bz.find('a').tags") == ['Reise', 'Favoriten']
    pg.press('#lstren', 'Escape'); pg.wait_for_timeout(100)                    # abbrechen
    assert not pg.ev("!!document.getElementById('lstren')")
    # löschen mit Rückfrage; Rückgängig holt Liste und Zuordnung zurück
    pg.click(f'#lsov [data-lsid="{lid}"] [data-lsdel]'); pg.wait_for_timeout(150)
    pg.click('#cfok'); pg.wait_for_timeout(250)
    assert pg.ev("bz.S.ls[%s].del" % json.dumps(lid)) is True and 'Reise' not in pg.ev("bz.find('a').tags")
    pg.ev("bz.undo()"); pg.wait_for_timeout(200)
    assert not pg.ev("bz.S.ls[%s].del" % json.dumps(lid)) and pg.ev("bz.find('a').tags") == ['Reise', 'Favoriten']
    assert pg.ev("bz.listenAbgleichen()") is False
    # „Im Plan filtern“
    pg.ev("bz.showTab('wish')"); pg.wait_for_timeout(150)
    pg.ev(f"document.querySelector('#lsov [data-lsid=\"{lid}\"] details').open = true")
    pg.click(f'#lsov [data-lsid="{lid}"] [data-lsfilter]'); pg.wait_for_timeout(200)
    assert pg.ev("bz.PLAN_Z.filter") == 'tag:Reise' and pg.ev("bz.V.tab") == 'plan'
    assert not pg.errors


def test_geloeschte_liste_im_buch_bewusst_neu_vergeben(app):
    pg = app(ruhig=True)
    _alt_laden(pg)
    lid = pg.ev("Object.entries(bz.S.ls).find(([, l]) => l.n === 'Favoriten')[0]")
    pg.ev(f"bz.change(() => {{ bz.S.listen().loeschen('{lid}'); bz.ABGLEICH.offen = true }}, '')")
    pg.ev("bz.openSheet('d')"); pg.ev(MEHR)
    pg.fill('#f_tagi', 'Favoriten'); pg.press('#f_tagi', 'Enter'); pg.click('#f_save'); pg.wait_for_timeout(200)
    assert pg.ev("bz.find('d').tags") == ['Favoriten'] and not pg.ev(f"bz.S.ls['{lid}'].del")
    assert pg.ev("bz.listenAbgleichen()") is False and pg.ev("bz.find('d').tags") == ['Favoriten']
    assert not pg.errors


@pytest.mark.parametrize('lang', ['de', 'en', 'ru'])
def test_listen_320px(app, lang):
    pg = app(width=320, height=700, ruhig=True)
    pg.ev(f"bz.setzeSprache('{lang}')")
    _alt_laden(pg)
    pg.ev("bz.change(() => { bz.find('a').tags = ['Urlaub', 'Favoriten', 'Kurze Hörbücher unter sechs Std'] }, '')")
    pg.ev("bz.showTab('wish')"); pg.wait_for_timeout(150)
    pg.ev("document.getElementById('lsov').open = true; document.querySelectorAll('#lsov details.lsb').forEach(d => d.open = true)")
    pg.wait_for_timeout(100)
    r = pg.ev("""(() => ({breit: document.documentElement.scrollWidth,
        ueber: [...document.querySelectorAll('#lsov li, #lsov button, #lsov input, #lsov summary')]
          .filter(e => e.getBoundingClientRect().right > innerWidth + .5).length,
        titel: document.querySelector('#lsov .bcn').textContent}))()""")
    assert r['breit'] == 320 and r['ueber'] == 0, (lang, r)
    assert r['titel'] == pg.ev("bz.tr('ls.titel')")
    pg.ev("bz.openSheet('a')"); pg.ev(MEHR); pg.wait_for_timeout(100)
    assert pg.ev("document.querySelector('#f_tagw .lbl').textContent") == pg.ev("bz.tr('tg.titel')")
    assert pg.ev("document.documentElement.scrollWidth") == 320
    assert not pg.errors
