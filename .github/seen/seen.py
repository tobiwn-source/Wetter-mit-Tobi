#!/usr/bin/env python3
"""Holt die Wassertemperatur der Seen (1 m unter der Oberfläche) aus dem Seemodell Simstrat
von Alplakes (Eawag) und schreibt sie als kleine Datei für die Wetter-App.

Aufruf: seen.py <liste.json> <ausgabe.json>
Läuft in der GitHub Action „Seetemperaturen“ (zweimal am Tag). Nur Python-Standardbibliothek.
"""
import datetime as dt
import json
import math
import sys
import time
import urllib.request

API = 'https://alplakes-api.eawag.ch/simulations/1d/point/simstrat/{k}/{a}/{b}/1'
UA = 'Wetter-mit-Tobi/1.0 (+https://nebelloch.de)'


def holen(k, a, b):
    req = urllib.request.Request(API.format(k=k, a=a, b=b), headers={'User-Agent': UA, 'Accept': 'application/json'})
    with urllib.request.urlopen(req, timeout=45) as r:
        return json.load(r)


def zeit(s):
    t = dt.datetime.fromisoformat(s.replace('Z', '+00:00')).astimezone(dt.timezone.utc)
    return (t + dt.timedelta(seconds=30)).replace(second=0, microsecond=0)   # auf die Minute


def wert(v):
    return None if v is None or (isinstance(v, float) and math.isnan(v)) else round(v, 1)


def main(liste, aus):
    seen = json.load(open(liste, encoding='utf-8'))
    jetzt = dt.datetime.now(dt.timezone.utc).replace(minute=0, second=0, microsecond=0)
    a = (jetzt - dt.timedelta(hours=6)).strftime('%Y%m%d%H%M')
    b = (jetzt + dt.timedelta(hours=54)).strftime('%Y%m%d%H%M')
    ok, fehler = [], []
    for s in seen:
        for versuch in range(2):
            try:
                j = holen(s['k'], a, b)
                T = [zeit(t) for t in j['time']]
                V = [wert(v) for v in j['variables']['T']['data']]
                if len(T) < 2 or len(T) != len(V):
                    raise ValueError(f'{len(T)} Zeiten, {len(V)} Werte')
                schritt = {round((T[i + 1] - T[i]).total_seconds() / 3600, 2) for i in range(len(T) - 1)}
                if len(schritt) != 1:
                    raise ValueError(f'ungleiche Abstände {sorted(schritt)}')
                if all(v is None for v in V):
                    raise ValueError('keine Werte')
                ok.append({'k': s['k'], 'n': s['n'], 'la': s['la'], 'lo': s['lo'],
                           't0': T[0].strftime('%Y-%m-%dT%H:%MZ'), 'dt': schritt.pop(), 'v': V})
                break
            except Exception as e:   # ein See fehlt dann eben – die anderen kommen trotzdem
                if versuch:
                    fehler.append(f"{s['k']}: {e}")
                else:
                    time.sleep(4)
        time.sleep(.3)
    print(f'{len(ok)} von {len(seen)} Seen geholt')
    for f in fehler:
        print('  fehlt:', f)
    if len(ok) < len(seen) / 2:
        print('Zu viele Seen fehlen – die bisherigen Daten bleiben stehen.')
        return 1
    daten = {'stand': dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%MZ'),
             'quelle': 'Alplakes (Eawag), Seemodell Simstrat, Wassertemperatur in 1 m Tiefe',
             'seen': ok}
    with open(aus, 'w', encoding='utf-8') as f:
        json.dump(daten, f, ensure_ascii=False, separators=(',', ':'))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1], sys.argv[2]))
