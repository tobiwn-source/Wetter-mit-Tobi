# Wetter mit Tobi

Wetter-App als einzelne Webseite: https://nebelloch.de (früher https://tobiwn-source.github.io/Wetter-mit-Tobi/ – leitet automatisch weiter)

- **Heute / Morgen / Übermorgen** stündlich aus den feinsten Modellen, die es am gewählten Ort gibt
  (z. B. ICON-D2, AROME, ICON-CH, DMI/KNMI Harmonie, UKV, MET Nordic, HRRR) – die App startet immer mit „Heute“
- **Live**: eine Karte von der Weltkugel bis in den Ort, mit Satellitenbild (Sentinel-2 cloudless), solange es scharf ist.
  Ebenen: Regen (RainViewer, dazu 2-Stunden-Vorhersage des DWD, darüber die Satelliten-Wolken des DWD),
  Wind, Sonne/Wolken, Nebel und Temperatur (Open-Meteo, 12 Stunden voraus). Die Karte öffnet mit einem
  weiten Umkreis um den Ort, die Stecknadel springt auf 10 km heran; die Bedienleiste lässt sich wegklappen.
  Auf der Karte stehen verteilt die Werte der gewählten Ebene (weit draußen an den Ortsschildern);
  ein Punkt antippen zeigt die Werte genau dort – beim Regen aus dem Radarbild bzw. der DWD-Vorhersage.
- **Amtliche Warnungen des DWD** (nur Deutschland): oben als roter Hinweis, antippen zeigt alle Warnungen mit Zeitraum und Text;
  im Live-Reiter „Warnung“ die Warnkarte der Gemeinden. Beim Regen zeigen ⚡-Symbole die Gewitterzellen des DWD
  mit Zugbahn der nächsten 30 Minuten, dazu die Blitzdichte
- **16 Tage** in einem Diagramm (Temperatur, Regen, Sonne, Wind) mit Unsicherheitsband
- **Schnee und Schneeregen** in den Diagrammen (lila Anteil der Balken, Neuschnee in cm), **Glätte-Gefahr** schraffiert
  (Schneeglätte, überfrierende Nässe, Glatteis durch gefrierenden Regen, Reif), Schneehöhe ab 1 cm, **Hitze** nach der gefühlten Temperatur wie beim DWD
  (ab 32 °C starke, ab 38 °C extreme Wärmebelastung), **Gewitter** als Symbol; in 16 Tagen als Zeichen unter dem Datum
- **Gesundheit ›**: UV-Index mit Schutzzeiten, Ozon, Feinstaub, Luftqualität und Pollen (Erle, Birke, Gräser, Beifuß, Ambrosia)
  aus dem Copernicus-Atmosphärendienst CAMS, dazu Hitze und Glätte des Tages
- Auf der Live-Karte erscheint Schnee in eigenen, hellblauen Farben
- Aufgeräumt: über dem Diagramm nur das Wichtigste (Temperatur, Regen/Schnee, Glätte, Hitze, Gewitter, Sturm), „mehr ▾“ zeigt alle Werte;
  die Legende zeigt eingeklappt nur Besonderes – beides merkt sich die App
- In allen Diagrammen ein roter Schieber: ziehen oder antippen zeigt die Werte der Stunde bzw. des Tages; „jetzt“ bzw. „heute“ bleibt gestrichelt markiert
- **Tag/Nacht**: Sonnenauf- und -untergang, Dämmerung und Jahresverlauf für jeden Tag mit Sonnenwenden, Tagundnachtgleichen und Jahreszeiten – der Schieber im Jahresbild wählt den Tag (im Browser berechnet)
- Menü „Mehr“: als App ablegen, mit Freunden teilen, Kurzanleitung – darunter ein Aufrufzähler (App-Starts, über abacus.jasoncameron.dev)
- sparsam: die Karte wird nur für die vorbereitet, die sie nutzen; im Hintergrund lädt und rechnet nichts
- Gewichtung der Modelle nach gemessener Treffsicherheit an der nächsten DWD-Station (nur Deutschland)
- startet offline mit den zuletzt geladenen Daten
- **News** und **Verbesserungen** (vorerst nur auf der Testseite): „News“ zeigt die Meldungen aus `news.json` (neueste zuerst; `"test": 1` = nur Testseite),
  „Verbesserungen“ reicht Vorschläge als öffentlichen Eintrag bei GitHub ein und listet eigene sowie mit Etikett versehene Einträge

Datenschutz: keine Cookies, kein Tracking; alles Nötige steht in der App unter „⋯ Mehr → Datenschutz & Kontakt“.
Die Kartensoftware MapLibre GL (BSD-3-Lizenz, siehe `lib/`) liegt im Projekt selbst und wird nicht von fremden Servern geladen.

Daten: Open-Meteo (CC BY 4.0), Copernicus CAMS, Deutscher Wetterdienst, RainViewer, Bright Sky, OpenStreetMap;
Satellitenbild: Sentinel-2 cloudless (https://s2maps.eu) von EOX IT Services GmbH, enthält veränderte Copernicus-Sentinel-Daten 2025 (CC BY-NC-SA 4.0).
