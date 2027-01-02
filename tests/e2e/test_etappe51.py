"""Etappe 51: Eindruck-Feld beim Speichern, Darstellung (Erscheinungskalender, Meine Listen), Umbenennen/Löschen über
Drive, Tier-Filter, Drive-Schutz gegen alte App-Versionen."""
import json

import pytest
from conftest import add_books

MEHR = "document.querySelectorAll('#shc details.fmore').forEach(d => d.open = true)"
BUECHER = [{'id': 'a', 'title': 'Buch A', 'umfang': 600, 'year': 2027, 'month': 1, 'tags': ['Urlaub'], 'eindr': ['spannend', 'episch']},
           {'id': 'b', 'title': 'Buch B', 'umfang': 600, 'year': 2027, 'month': 2}]


def _sync(*pgs):
    for p in pgs:
        p.ev('bz.driveSync(false)'); p.wait_for_timeout(700)


def _zwei(app, buecher=BUECHER):
    A = app(ruhig=True); A.ev("bz.setMode('all')"); add_books(A, buecher)
    A.ev('bz.driveOn()'); A.wait_for_timeout(1000)
    B = app(ruhig=True); B.ev("bz.setMode('all')"); B.ev('bz.driveOn()'); B.wait_for_timeout(1000)
    return A, B


def _tags(p, i):
    return p.ev(f"bz.find('{i}').tags || []")


def _liste(p, n):
    return p.ev(f"(Object.entries(bz.S.ls).find(([, l]) => l.n === '{n}') || [])[0]")


def test_eingetipptes_eindruck_wort_bleibt_beim_speichern(app):
    pg = app(ruhig=True); pg.ev("bz.setMode('all')"); add_books(pg, BUECHER)
    pg.ev("bz.openSheet('a')"); pg.ev(MEHR)
    pg.fill('#f_eii', 'warmherzig, schnell')
    pg.click('#f_save'); pg.wait_for_timeout(200)
    assert pg.ev("bz.find('a').eindr") == ['spannend', 'episch', 'warmherzig', 'schnell']
    assert not pg.errors


@pytest.mark.parametrize('breite', [320, 380])
def test_darstellung_kalender_und_listen(app, breite):
    pg = app(width=breite, height=800, ruhig=True); pg.ev("bz.setMode('all')")
    add_books(pg, [{'id': 'k', 'title': 'Ein ziemlich langer Titel fuer die Darstellung', 'umfang': 600, 'year': 2027, 'month': 3,
                    'rel': '2027-03-12', 'series': 'Reihe', 'tags': ['Sommerlektuere']}])
    pg.ev("bz.showTab('series')"); pg.click('#baldalle'); pg.wait_for_timeout(200)
    r = pg.ev("""(() => { const d = document.querySelector('#sh2 .ek .bd');
        return {zeilen: d.getClientRects().length, h: d.getBoundingClientRect().height,
                fs: parseFloat(getComputedStyle(d).fontSize)} })()""")
    assert r['zeilen'] == 1 and r['h'] < r['fs'] * 2.2, r
    pg.ev("bz.closeSheet2()"); pg.ev("bz.showTab('wish')"); pg.wait_for_timeout(150)
    pg.ev("document.getElementById('lsov').open = true; document.querySelector('.lsb').open = true"); pg.wait_for_timeout(100)
    r = pg.ev("""(() => { const l = document.querySelector('.lsbl li').getBoundingClientRect(),
        z = document.querySelector('.lsl > li').getBoundingClientRect();
        return {anteil: l.width / z.width, breit: document.documentElement.scrollWidth} })()""")
    assert r['anteil'] > .9 and r['breit'] == breite, r
    assert not pg.errors


def test_umbenennen_gewinnt_ueber_drive_und_tier_filter_wandert(app, drive):
    A, B = _zwei(app)
    B.ev("bz.change(() => { bz.find('b').tags = ['Urlaub'] }, '')")          # B: neues Buch mit dem alten Namen
    A.ev("(() => { const L = bz.neueListe('gesamt'); L.filter = {tag: 'Urlaub'}; bz.S.tiers.push(L) })()")
    A.ev("bz.showTab('wish')")
    u = _liste(A, 'Urlaub')
    A.ev(f"bz.change(() => {{ bz.S.listen().umbenennen('{u}', 'Reise'); bz.ABGLEICH.offen = true }}, '')")
    _sync(A, B, A, B)
    for p in (A, B):
        assert _tags(p, 'a') == ['Reise'] and _tags(p, 'b') == ['Reise'], (_tags(p, 'a'), _tags(p, 'b'))
        assert p.ev("Object.values(bz.S.ls).filter(l => !l.del).map(l => l.n)") == ['Reise']
        assert p.ev("bz.S.tiers.map(t => t.filter.tag)") == ['Reise']
        assert p.ev('bz.listenAbgleichen()') is False
    assert not A.errors and not B.errors


def test_loeschen_gewinnt_auch_gegen_spaeteres_umbenennen_und_undo_holt_zurueck(app, drive):
    A, B = _zwei(app)
    u = _liste(A, 'Urlaub')
    A.ev(f"bz.change(() => {{ bz.S.listen().loeschen('{u}').forEach(b => bz.markUpd && bz.markUpd(b.id, ['tags'])); bz.ABGLEICH.offen = true }}, '')")
    B.wait_for_timeout(50)
    B.ev(f"bz.change(() => {{ bz.S.listen().umbenennen('{u}', 'Reise'); bz.ABGLEICH.offen = true }}, '')")   # später als A
    _sync(B, A, B, A)
    for p in (A, B):
        assert p.ev(f"bz.S.ls['{u}'].del") is True
        assert _tags(p, 'a') == [], _tags(p, 'a')
    # bewusst zurückholen: ↶ auf A (vorher sind beide Geräte ganz fertig mit dem Abgleich)
    A.wait_for_timeout(2500); _sync(A, B)
    A.ev("bz.undo()"); A.wait_for_timeout(200)
    _sync(A, B, A)
    for p in (A, B):
        assert not p.ev(f"bz.S.ls['{u}'].del"), p.ev(f"bz.S.ls['{u}']")
        assert len(_tags(p, 'a')) == 1
    assert not A.errors and not B.errors


def _alt_schreiben(drive, name='buchzeit.json', listen_weg=True):
    """Drive-Datei so zurücklassen, wie eine alte Version sie schreibt (ohne Kennung, ohne unbekannte Felder)."""
    fid = drive._id(name)
    d = json.loads(drive.files[fid]); assert d.pop('k') == 1, 'Kennung fehlt'
    if name == 'buchzeit.json':
        if listen_weg:                                    # bis 30.7: freie Eindrücke und Listenverzeichnis unbekannt
            d['settings'].pop('ls', None)
            for b in d['books']:
                b['eindr'] = [x for x in b.get('eindr', []) if x == 'spannend']
        d['books'][1]['note'] = 'vom alten Geraet'
    else:
        d['c'] = {k: {'d': v['d'], 't': v['t']} for k, v in d['c'].items()}
    drive.files[fid] = json.dumps(d); drive.vers[fid] = drive.vers.get(fid, 0) + 1


def test_drive_schutz_alte_version_freie_eindruecke_und_listen_bleiben(app, drive):
    A, B = _zwei(app)
    assert drive.data()['k'] == 1
    _sync(A)
    assert A.ev("localStorage.getItem('bzDriveAlt')") is None          # bisher kein Hinweis
    _alt_schreiben(drive)
    _sync(A)
    assert A.ev("bz.find('a').eindr") == ['spannend', 'episch']
    assert A.ev("bz.find('b').note") == 'vom alten Geraet'             # Änderungen des alten Geräts zählen trotzdem
    d = drive.data()
    assert d['k'] == 1 and d['books'][0]['eindr'] == ['spannend', 'episch'] and d['settings']['ls'], d['settings'].get('ls')
    # Hinweis: einmal, beim zweiten Mal am selben Tag nicht noch einmal
    txt = A.ev("bz.tr('dr.altGeraet')")
    assert A.ev("document.getElementById('tmsg').textContent") == txt
    A.ev("document.getElementById('tmsg').textContent = ''")
    _alt_schreiben(drive); _sync(A)
    assert A.ev("document.getElementById('tmsg').textContent") == ''
    A.ev("bz.showTab('set')"); A.wait_for_timeout(150)
    assert A.ev("document.getElementById('drvalt').textContent") == txt
    # kein Hin und Her: ohne neue Änderung schreibt niemand mehr
    _sync(A, B); v = dict(drive.vers); _sync(A, B, A)
    assert drive.vers == v
    assert not A.errors and not B.errors


def test_drive_schutz_30_9_darf_freie_woerter_entfernen_und_erster_abgleich_ohne_hinweis(app, drive):
    A, B = _zwei(app)
    _alt_schreiben(drive, listen_weg=False)                            # 30.8/30.9 kennt freie Wörter
    fid = drive._id('buchzeit.json'); d = json.loads(drive.files[fid])
    d['books'][0]['eindr'] = ['spannend']; drive.files[fid] = json.dumps(d)
    A.ev("localStorage.removeItem('bzDriveK')")                        # wie direkt nach dem Update
    _sync(A)
    assert A.ev("bz.find('a').eindr") == ['spannend']
    assert A.ev("localStorage.getItem('bzDriveAlt')") is None
    assert drive.data()['k'] == 1
    assert not A.errors


def test_drive_schutz_cover_zusatzangaben(app, drive):
    A, B = _zwei(app)
    bild = 'data:image/png;base64,iVBORw0KGgo='
    A.ev(f"""(async () => {{ await bz.covMerge({{a: {{d: '{bild}', t: 5, q: 'buch', ph: true, x: {{bös: 1}}}}}}); await bz.covSet('b', '{bild}') }})()""")
    A.wait_for_timeout(200); _sync(A, B)
    for p in (A, B):
        assert p.ev("JSON.parse(JSON.stringify(bz.COV.get('a')))") == {'d': bild, 't': 5, 'q': 'buch', 'ph': True}
    _alt_schreiben(drive, 'buchzeit-cover.json')
    _sync(A)
    c = json.loads(drive.files[drive._id('buchzeit-cover.json')])
    assert c['k'] == 1 and c['c']['a']['q'] == 'buch' and c['c']['a']['ph'] is True, c['c']['a']
    B.reload(); B.wait_for_function('window.bz && bz.S'); B.wait_for_timeout(1200)   # bleibt auch im Bildspeicher
    assert B.ev("bz.COV.get('a').q") == 'buch'
    # neues Bild: alte Zusatzangaben gelten nicht weiter
    A.ev(f"bz.covSet('a', '{bild}')"); A.wait_for_timeout(100)
    assert 'q' not in A.ev("JSON.parse(JSON.stringify(bz.COV.get('a')))")
    assert not A.errors and not B.errors


@pytest.mark.parametrize('lang', ['de', 'en', 'ru'])
def test_hinweis_altes_geraet_320px(app, lang):
    pg = app(width=320, height=700, ruhig=True)
    pg.ev(f"bz.setzeSprache('{lang}')")
    pg.ev("localStorage.setItem('bzDriveK', '1'); bz.altHinweis()"); pg.wait_for_timeout(100)
    r = pg.ev("""(() => { const t = document.getElementById('toast').getBoundingClientRect();
        return {l: t.left, r: t.right, breit: document.documentElement.scrollWidth, txt: document.getElementById('tmsg').textContent} })()""")
    assert r['l'] >= 0 and r['r'] <= 320 and r['breit'] == 320 and len(r['txt']) > 60, r
    assert not pg.errors
