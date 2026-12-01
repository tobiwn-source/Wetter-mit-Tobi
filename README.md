# Wetter mit Tobi

Wetter-App als einzelne Webseite: https://tobiwn-source.github.io/Wetter-mit-Tobi/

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
- In allen Diagrammen ein roter Schieber: ziehen oder antippen zeigt die Werte der Stunde bzw. des Tages; „jetzt“ bzw. „heute“ bleibt gestrichelt markiert
- **Sonne**: Sonnenauf- und -untergang, Dämmerung und Jahresverlauf für jeden Tag – der Schieber im Jahresbild wählt ihn (im Browser berechnet)
- Menü „Mehr“: als App ablegen, mit Freunden teilen, Kurzanleitung – darunter ein Aufrufzähler (App-Starts, über abacus.jasoncameron.dev)
- sparsam: die Karte wird nur für die vorbereitet, die sie nutzen; im Hintergrund lädt und rechnet nichts
- Gewichtung der Modelle nach gemessener Treffsicherheit an der nächsten DWD-Station (nur Deutschland)
- startet offline mit den zuletzt geladenen Daten

Daten: Open-Meteo (CC BY 4.0), Deutscher Wetterdienst, RainViewer, Bright Sky, OpenStreetMap;
Satellitenbild: Sentinel-2 cloudless (https://s2maps.eu) von EOX IT Services GmbH, enthält veränderte Copernicus-Sentinel-Daten 2025 (CC BY-NC-SA 4.0).
