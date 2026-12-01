# Wetter mit Tobi

Wetter-App als einzelne Webseite: https://tobiwn-source.github.io/Wetter-mit-Tobi/

- **Heute / Morgen / Übermorgen** stündlich aus den feinsten Modellen, die es am gewählten Ort gibt
  (z. B. ICON-D2, AROME, ICON-CH, DMI/KNMI Harmonie, UKV, MET Nordic, HRRR) – die App startet immer mit „Heute“
- **Live**: eine Karte von der Weltkugel bis in den Ort, mit Satellitenbild (Sentinel-2 cloudless), solange es scharf ist.
  Ebenen: Regen (RainViewer, dazu 2-Stunden-Vorhersage des DWD, darüber die Satelliten-Wolken des DWD),
  Wind, Sonne/Wolken, Nebel und Temperatur (Open-Meteo, 12 Stunden voraus). Regnet es am Ort nicht,
  zeigt die Karte von selbst die weite Umgebung. Ort antippen wählt ihn aus.
- **16 Tage** in einem Diagramm (Temperatur, Regen, Sonne, Wind) mit Unsicherheitsband
- **Sonne**: Sonnenauf- und -untergang, Dämmerung und Jahresverlauf für jeden Tag – der Schieber im Jahresbild wählt ihn (im Browser berechnet)
- Kurzanleitung beim ersten Start, später über „Hilfe“ – mit Anleitung zum Ablegen als App
- Gewichtung der Modelle nach gemessener Treffsicherheit an der nächsten DWD-Station (nur Deutschland)
- startet offline mit den zuletzt geladenen Daten

Daten: Open-Meteo (CC BY 4.0), Deutscher Wetterdienst, RainViewer, Bright Sky, OpenStreetMap;
Satellitenbild: Sentinel-2 cloudless (https://s2maps.eu) von EOX IT Services GmbH, enthält veränderte Copernicus-Sentinel-Daten 2025 (CC BY-NC-SA 4.0).
