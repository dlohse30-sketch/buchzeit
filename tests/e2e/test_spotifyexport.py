"""Version .29: Spotify-Datenexport (YourLibrary.json, Hörverlauf; auch als ZIP) übernehmen."""
import datetime as dt
import json
import zipfile

from conftest import HEUTE, add_books


def _dateien(tmp_path):
    heute = dt.date.fromisoformat(HEUTE)   # Datum der Test-Uhr (conftest)
    tag = lambda n: (heute - dt.timedelta(days=n)).isoformat()
    lib = {
        'tracks': [
            {'artist': 'Charles Dickens', 'album': 'Oliver Twist (ungekürzt)', 'track': 'Kapitel 1.1 - Oliver Twist'},
            {'artist': 'Charles Dickens', 'album': 'Oliver Twist (ungekürzt)', 'track': 'Kapitel 1.2 - Oliver Twist'},
            {'artist': 'Tokio Hotel', 'album': 'Schrei', 'track': 'Durch den Monsun'},
        ],
        'albums': [{'artist': 'Franz Kafka', 'album': 'Die Verwandlung – Hörbuch'}],
        'audiobooks': [{'name': 'Projekt Hail Mary', 'authors': ['Andy Weir']}],
        'shows': [], 'episodes': [],
    }
    ext = [
        {'ts': tag(2) + 'T18:00:00Z', 'ms_played': 40 * 60000, 'master_metadata_track_name': 'Kapitel 1.1 - Oliver Twist',
         'master_metadata_album_artist_name': 'Charles Dickens', 'master_metadata_album_album_name': 'Oliver Twist (ungekürzt)'},
        {'ts': tag(1) + 'T19:00:00Z', 'ms_played': 25 * 60000, 'master_metadata_track_name': 'Kapitel 1.2 - Oliver Twist',
         'master_metadata_album_artist_name': 'Charles Dickens', 'master_metadata_album_album_name': 'Oliver Twist (ungekürzt)'},
        {'ts': tag(1) + 'T20:00:00Z', 'ms_played': 3 * 60000, 'master_metadata_track_name': 'Durch den Monsun',
         'master_metadata_album_artist_name': 'Tokio Hotel', 'master_metadata_album_album_name': 'Schrei'},
        {'ts': tag(3) + 'T08:00:00Z', 'ms_played': 30 * 60000, 'audiobook_title': 'Schon geplant',
         'audiobook_chapter_title': 'Kapitel 3'},
    ]
    z = tmp_path / 'my_spotify_data.zip'
    with zipfile.ZipFile(z, 'w', zipfile.ZIP_DEFLATED) as f:
        f.writestr('Spotify Account Data/YourLibrary.json', json.dumps(lib))
        f.writestr('Spotify Extended Streaming History/Streaming_History_Audio_2026.json', json.dumps(ext))
        f.writestr('Spotify Account Data/ReadMeFirst.pdf', 'x')
    return z, tag


def test_spotify_export_zip(app, tmp_path):
    pg = app(); pg.ev('bz.S.gam=false')
    add_books(pg, [{'id': 'sg', 'title': 'Schon geplant', 'author': 'Ida I', 'umfang': 600, 'src': 'spo'}])
    z, tag = _dateien(tmp_path)
    pg.set_input_files('#spoexp', str(z)); pg.wait_for_selector('#cfok', timeout=8000)
    msg = pg.ev("document.querySelector('#cfm').textContent")
    assert '0 schon vorhanden · 3 neu · 1 geändert' in msg, msg
    assert 'Hörkalender: 3 Tage' in msg and 'Musik' in msg
    pg.click('#cfok'); pg.wait_for_timeout(300)
    ol = pg.ev("JSON.parse(JSON.stringify(bz.S.books.find(b => b.title === 'Oliver Twist')))")
    assert ol['src'] == 'spo' and ol['spoT'] == 'album' and ol['status'] == 'run' and ol['author'] == 'Charles Dickens'
    hm = pg.ev("JSON.parse(JSON.stringify(bz.S.books.find(b => b.title === 'Projekt Hail Mary')))")
    assert hm['src'] == 'spo' and pg.ev("bz.isWish(bz.S.books.find(b => b.title === 'Projekt Hail Mary'))")
    assert pg.ev("bz.S.books.some(b => b.title === 'Die Verwandlung – Hörbuch' || b.title === 'Die Verwandlung')")
    assert not pg.ev("bz.S.books.some(b => b.title === 'Schrei')")
    assert pg.ev("bz.S.books.find(b => b.id === 'sg').status") == 'run'
    log = pg.ev("JSON.parse(JSON.stringify(bz.S.log))")
    assert log.get(tag(2)) == 40 and log.get(tag(3)) == 30
    # zweites Mal: nichts doppelt
    pg.set_input_files('#spoexp', str(z)); pg.wait_for_timeout(800)
    assert pg.ev("bz.S.books.filter(b => b.title === 'Oliver Twist').length") == 1
    assert not pg.errors


def test_spotify_konto_verlauf_ohne_album(app, tmp_path):
    """Kurzer Verlauf aus den Kontodaten (endTime/trackName/msPlayed): Kapitel-Titel tragen den Buchnamen."""
    pg = app(); pg.ev('bz.S.gam=false')
    heute = pg.ev('bz.today()')   # Datum der App (Moskauer Zeit), nicht das des Testrechners
    h = [{'endTime': heute + ' 10:00', 'artistName': 'Karl May', 'trackName': 'Kapitel 1 - Winnetou I', 'msPlayed': 1800000},
         {'endTime': heute + ' 11:00', 'artistName': 'Karl May', 'trackName': 'Kapitel 2 - Winnetou I', 'msPlayed': 1200000}]
    f = tmp_path / 'StreamingHistory_music_0.json'; f.write_text(json.dumps(h))
    pg.set_input_files('#spoexp', str(f)); pg.wait_for_selector('#cfok', timeout=8000)
    pg.click('#cfok'); pg.wait_for_timeout(300)
    assert pg.ev("bz.S.books.some(b => b.title === 'Winnetou I' && b.src === 'spo')")
    assert pg.ev("bz.S.log[bz.today()]") >= 50
    assert not pg.errors
