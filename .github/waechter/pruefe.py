#!/usr/bin/env python3
"""Wächter für nebelloch.de: öffnet stündlich Haupt- und Testseite wie ein Handy, prüft, ob Daten da und glaubhaft sind,
und legt das Ergebnis als status.json ab (Zweig „status“). Bei einer Störung der Hauptseite entsteht eine Meldung
(GitHub-Issue mit dem Etikett „stoerung“ – GitHub schickt dazu eine E-Mail), bei Entwarnung wird sie geschlossen.
Steht in status.json für eine Seite „modus: einfach“, zeigt die App dort die vereinfachte Vorhersage (Notbetrieb).
Als Störung gilt auch, wenn die Seite von sich aus nur noch die vereinfachte Vorhersage zeigt.

Aufruf: pruefe.py <zielordner>      Umgebung: GH_TOKEN (für die Meldung), LAUF (Adresse dieses Laufs), VORHER (alte status.json, falls vorhanden)
"""
import datetime
import json
import os
import subprocess
import sys
import time
import urllib.request

SEITEN = {'haupt': 'https://nebelloch.de/', 'test': 'https://nebelloch.de/test/'}
ORTE = [('Ulm', 48.3984, 9.9916), ('Hamburg', 53.5511, 9.9937)]
API = 'https://api.open-meteo.com/v1/forecast'
UA = 'Wetter-mit-Tobi-Waechter/1.0 (+https://nebelloch.de)'

LESEN = """(() => { const x = window.__wx && window.__wx(); if (!x) return null;
  return {nH: x.hours.length, D: [...new Set(x.hours.map(h => h.date))], nd: x.days.length, teil: x.teil || '', fail: !!x.fail, busy: !!x.busy,
    einfach: x.einfach || '', rechErr: x.rechErr || '', time: x.hours.map(h => h.time), t: x.hours.map(h => h.t), s: x.hours.map(h => h.s), p: x.hours.map(h => h.p),
    tmax: x.days.map(d => d.tmax), tmin: x.days.map(d => d.tmin), sun: x.days.map(d => d.sun), skill: !!(x.skill && x.skill.e), obs: !!x.obs,
    st: (document.querySelector('#st') || {}).textContent || ''}; })()"""
FERTIG = "window.__wx && !window.__wx().busy && (window.__wx().hours.length > 0 || window.__wx().fail)"


def einfach_holen(lat, lon):
    """Das einfache Modell (Standardmodell des Wetterdienstes) zum Vergleich: {Zeit: Temperatur}. None, wenn nicht erreichbar."""
    url = f'{API}?latitude={lat}&longitude={lon}&hourly=temperature_2m&timezone=auto&forecast_days=3'
    for versuch in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=30) as r:
                j = json.loads(r.read())
            return dict(zip(j['hourly']['time'], j['hourly']['temperature_2m']))
        except Exception:
            time.sleep(8)
    return None


def pruefe_ort(browser, url, ort, route=None, einfach=einfach_holen):
    """Eine Seite für einen Ort öffnen und prüfen. Ergebnis: {'fehler': [...], 'warn': [...], 'art': 'seite'|'daten'|'', 'limit': bool}"""
    name, lat, lon = ort
    fehler, warn, art = [], [], ''
    ctx = browser.new_context(viewport={'width': 412, 'height': 915}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='de-DE', timezone_id='Europe/Berlin')
    ctx.add_init_script("try{localStorage.setItem('w16_tut','1');localStorage.setItem('w16_loc',JSON.stringify(%s))}catch(e){}" % json.dumps({'name': name, 'sub': 'Deutschland', 'lat': lat, 'lon': lon}))
    pg = ctx.new_page()
    if route:
        pg.route('**/*', route)
    # die Auskunft des Checks selbst darf die geprüfte Seite nicht lenken – sonst bliebe sie im Notbetrieb und die Entwarnung käme nie
    pg.route('**/status/status.json*', lambda r: r.abort())
    ausn, codes = [], []
    pg.on('pageerror', lambda e: ausn.append(str(e)[:200]))
    pg.on('response', lambda r: codes.append(r.status) if 'open-meteo.com' in r.url else None)
    x = None
    try:
        antwort = pg.goto(url, timeout=45000, wait_until='domcontentloaded')
        if antwort is not None and antwort.status >= 400:
            fehler.append(f'Seite antwortet mit Fehler {antwort.status}')
            art = 'seite'
        else:
            try:
                pg.wait_for_function(FERTIG, timeout=75000)
                try:                               # Messwerte und Gewichte kommen danach (vier weitere Abfragen): bis zu 30 s darauf warten
                    pg.wait_for_function("window.__wx().skill && window.__wx().skill.e", timeout=30000)
                except Exception:
                    pass
                pg.wait_for_timeout(3000)
            except Exception:
                pass
            x = pg.evaluate(LESEN)
    except Exception as e:
        fehler.append('Seite nicht erreichbar: ' + str(e).split('\n')[0][:160])
        art = 'seite'
    finally:
        ctx.close()
    limit = any(c == 429 for c in codes)
    if art == 'seite':
        return {'fehler': fehler, 'warn': warn, 'art': art, 'limit': limit}
    harmlos = ('ResizeObserver',)
    ausn = [a for a in ausn if not any(h in a for h in harmlos)]
    if x is None:
        return {'fehler': ['App startet nicht' + (': ' + ausn[0] if ausn else '')], 'warn': warn, 'art': 'seite', 'limit': limit}
    if ausn:
        fehler.append('Skriptfehler: ' + ausn[0])
    if x['einfach'] == 'rechnen':
        fehler.append('Störung in der Rechnung – die Seite zeigt nur die vereinfachte Vorhersage' + (' (' + x['rechErr'] + ')' if x['rechErr'] else ''))
    elif x['einfach'] == 'last':
        fehler.append('die großen Abfragen an den Wetterdienst schlagen fehl – die Seite zeigt nur die vereinfachte Vorhersage')
    if x['fail'] or x['busy'] or x['nH'] == 0:
        fehler.append('keine Wetterdaten' + (' (lädt endlos)' if x['busy'] else ''))
    else:
        if len(x['D']) < 3 or x['nH'] < 60:
            fehler.append(f"Stundenwerte unvollständig ({x['nH']} Stunden, {len(x['D'])} Tage)")
        if x['nd'] < 12:
            fehler.append(f"16-Tage-Übersicht unvollständig ({x['nd']} Tage)")
        if x['teil']:
            fehler.append('nur ein Teil der Daten kam an (' + ('Stundenwerte' if x['teil'] == 'h' else 'Tageswerte') + ' fehlen)')
        t = [v for v in x['t'] if v is not None]
        if len(t) < 0.9 * max(1, x['nH']):
            fehler.append(f"Temperatur fehlt in {x['nH'] - len(t)} von {x['nH']} Stunden")
        if any(not (-60 <= v <= 55) for v in t):
            fehler.append('unglaubhafte Temperatur (außerhalb -60 … 55 °C)')
        if any(v is not None and not (-0.01 <= v <= 60.01) for v in x['s']):
            fehler.append('unglaubhafte Sonne (nicht 0 … 60 min je Stunde)')
        if any(v is not None and not (0 <= v <= 150) for v in x['p']):
            fehler.append('unglaubhafter Regen')
        if any(a is not None and b is not None and a < b - 0.01 for a, b in zip(x['tmax'], x['tmin'])):
            fehler.append('Höchstwert unter Tiefstwert')
        if any(v is not None and not (-0.01 <= v <= 18) for v in x['sun']):
            fehler.append('unglaubhafte Sonnenstunden je Tag')
        # gegen das einfache Modell: weicht die gemischte Temperatur stark ab, stimmt etwas nicht
        if not x['einfach'] and einfach:
            e = einfach(lat, lon)
            if e:
                d = [abs(v - e[z]) for z, v in zip(x['time'], x['t']) if v is not None and e.get(z) is not None]
                if len(d) >= 24:
                    mittel = sum(d) / len(d)
                    if mittel > 5:
                        fehler.append(f'Temperatur weicht im Mittel {mittel:.1f} °C vom einfachen Modell ab')
                    elif max(d) > 12:
                        warn.append(f'Temperatur weicht stellenweise {max(d):.0f} °C vom einfachen Modell ab')
            else:
                warn.append('einfaches Modell zum Vergleich nicht erreichbar')
        if not x['einfach'] and not x['skill']:
            warn.append('ohne Gewichte nach Messwerten (Stationsdaten nicht erreichbar)')
        if x['einfach'] == 'check':
            warn.append('Seite läuft im Notbetrieb, weil der Check umgeschaltet hat')
    if fehler and not art:
        art = 'daten'
    return {'fehler': fehler, 'warn': warn, 'art': art, 'limit': limit}


def pruefe_seite(browser, url, route=None, einfach=einfach_holen, pause=90, orte=ORTE):
    """Alle Orte; was beim ersten Mal auffällt, wird nach einer Pause noch einmal geprüft – nur was bleibt, zählt."""
    fehler, warn, art, limit = [], [], '', False
    for ort in orte:
        r = pruefe_ort(browser, url, ort, route, einfach)
        if r['fehler']:
            time.sleep(pause)
            r = pruefe_ort(browser, url, ort, route, einfach)
        limit = limit or r['limit']
        fehler += [f'{ort[0]}: {f}' for f in r['fehler']]
        warn += [f'{ort[0]}: {w}' for w in r['warn']]
        art = art or r['art']
    # hat der Wetterdienst nur unsere Prüfung ausgebremst (Limit je Adresse), ist das keine Störung der Seite
    if fehler and limit and art == 'daten':
        warn = [f'Prüfung ausgebremst (Abfragelimit des Wetterdienstes): {f}' for f in fehler] + warn
        fehler, art = [], ''
    return {'ok': not fehler, 'fehler': fehler, 'warn': warn, 'art': art}


def entscheide(vorher, jetzt):
    """Was ist zu melden? vorher/jetzt: Ergebnis der Hauptseite (oder None). -> 'neu' | 'anders' | 'vorbei' | ''"""
    war = bool(vorher) and not vorher.get('ok', True)
    if not jetzt['ok']:
        return 'neu' if not war else ('anders' if sorted(vorher.get('fehler', [])) != sorted(jetzt['fehler']) else '')
    return 'vorbei' if war else ''


def gh(*args, eingabe=None, versuche=3):
    # GitHub vom Prüfrechner aus kurz nicht erreichbar? Bis zu dreimal versuchen (20 s Pause), dann aufgeben, ohne den Lauf scheitern zu lassen
    for i in range(versuche):
        try:
            r = subprocess.run(['gh', *args], input=eingabe, capture_output=True, text=True, timeout=60)
            if r.returncode == 0:
                return r.stdout
            print('gh', ' '.join(args[:3]), '->', r.stderr.strip()[:300])
            if not any(w in r.stderr.lower() for w in ('connect', 'timeout', 'timed out', 'eof', '502', '503', '504')):
                return None
        except Exception as e:
            print('gh nicht möglich:', e)
        if i < versuche - 1:
            time.sleep(20)
    return None


def melde(was, jetzt, zeit, lauf):
    """Meldung als Issue (GitHub schickt dazu eine E-Mail an den Besitzer des Repositorys)."""
    liste = '\n'.join('- ' + f for f in jetzt['fehler']) or '- (keine)'
    offen = json.loads(gh('issue', 'list', '--label', 'stoerung', '--state', 'open', '--json', 'number', '--limit', '5') or '[]')
    if was in ('neu', 'anders'):
        text = (f'Der stündliche Check hat um {zeit} Uhr auf **nebelloch.de** eine Störung gefunden:\n\n{liste}\n\n'
                + ('Die Seite zeigt solange die vereinfachte Vorhersage (ein Modell).\n\n' if jetzt.get('modus') == 'einfach' else '')
                + f'Einzelheiten: {lauf}\n\nDiese Meldung schließt sich von selbst, sobald wieder alles läuft.')
        if offen:
            gh('issue', 'comment', str(offen[0]['number']), '--body', text)
        else:
            gh('label', 'create', 'stoerung', '--color', 'D93F0B', '--description', 'Vom stündlichen Check gemeldet', '--force')
            gh('issue', 'create', '--title', 'Störung auf nebelloch.de: ' + jetzt['fehler'][0][:80], '--label', 'stoerung', '--body', text)
    elif was == 'vorbei':
        for o in offen:
            gh('issue', 'close', str(o['number']), '--comment', f'Seit {zeit} Uhr läuft wieder alles.')
    elif was == 'probe':
        gh('label', 'create', 'stoerung', '--color', 'D93F0B', '--description', 'Vom stündlichen Check gemeldet', '--force')
        n = gh('issue', 'create', '--title', 'Probealarm: der stündliche Check ist eingerichtet', '--label', 'stoerung', '--body',
               f'So sieht eine Meldung aus, wenn auf nebelloch.de etwas nicht läuft. Das hier ist nur die Probe vom {zeit} Uhr – es ist alles in Ordnung.\n\n'
               'Kommt diese Nachricht per E-Mail an, funktionieren auch die echten Meldungen.')
        if n:
            gh('issue', 'close', n.strip().rsplit('/', 1)[-1], '--comment', 'Probe beendet.')


def main(ziel):
    from playwright.sync_api import sync_playwright
    os.makedirs(ziel, exist_ok=True)
    vorher = None
    try:
        vorher = json.load(open(os.environ.get('VORHER', '')))
    except Exception:
        pass
    jetzt_utc = datetime.datetime.now(datetime.timezone.utc)
    try:
        import zoneinfo
        zeit = jetzt_utc.astimezone(zoneinfo.ZoneInfo('Europe/Berlin')).strftime('%d.%m. %H:%M')
    except Exception:
        zeit = jetzt_utc.strftime('%d.%m. %H:%M UTC')
    st = {'zeit': jetzt_utc.strftime('%Y-%m-%dT%H:%M:%SZ')}
    with sync_playwright() as p:
        b = p.chromium.launch()
        for k, url in SEITEN.items():
            r = pruefe_seite(b, url)
            # Notbetrieb nur, wenn die App läuft, ihre Daten aber fehlen oder unglaubhaft sind – und das einfache Modell erreichbar ist
            r['modus'] = 'einfach' if (not r['ok'] and r['art'] == 'daten' and einfach_holen(ORTE[0][1], ORTE[0][2])) else 'normal'
            st[k] = r
        b.close()
    json.dump(st, open(os.path.join(ziel, 'status.json'), 'w'), ensure_ascii=False, indent=1)
    was = entscheide(vorher and vorher.get('haupt'), st['haupt'])
    if vorher is None and st['haupt']['ok'] and os.environ.get('PROBE', '0') == '1':
        was = 'probe'                                # allererster Lauf: einmal zeigen, wie eine Meldung aussieht
    print(json.dumps(st, ensure_ascii=False, indent=1))
    print('Meldung:', was or 'keine')
    if was and os.environ.get('GH_TOKEN'):
        melde(was, st['haupt'], zeit, os.environ.get('LAUF', ''))
    zus = os.environ.get('GITHUB_STEP_SUMMARY')
    if zus:
        with open(zus, 'a', encoding='utf-8') as f:
            for k in SEITEN:
                f.write(f"### {k}: {'in Ordnung' if st[k]['ok'] else 'STÖRUNG'}\n" + ''.join(f'- {x}\n' for x in st[k]['fehler']) + ''.join(f'- (Hinweis) {x}\n' for x in st[k]['warn']) + '\n')


if __name__ == '__main__':
    main(sys.argv[1])
