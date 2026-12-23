# Wie die Ebene des Grönland-Untergrunds entstand

*Modellversion: Dezember 2026 (Stufe 13). Experimentelles Modellergebnis, keine Messung und nicht zur Navigation.*

*Dies ist eine Übersetzung. Bei Abweichungen gilt die englische Fassung.*

## Kurz gefasst

Flugzeugradar hat die Dicke des Grönländischen Eisschilds entlang von Fluglinien gemessen, doch zwischen den Linien liegen große Lücken. Mit diesen Messungen haben wir ein statistisches Modell trainiert. Es lernt, wie der Untergrund mit dem zusammenhängt, was von oben sichtbar ist, etwa der Form der Eisoberfläche und der Geschwindigkeit des Eises, und schätzt dann den Untergrund überall unter dem aufliegenden Eisschild auf einem 750-m-Raster. Jede Zelle hat außerdem einen Bereich, der zeigt, wie unsicher die Schätzung ist.

Der Ansatz folgt Palmer, Kirkwood, Luo und Morlighem (2025), *Journal of Glaciology*, [doi:10.1017/jog.2025.10071](https://doi.org/10.1017/jog.2025.10071). Die Umsetzung ist unsere eigene, ebenso die unten beschriebenen zusätzlichen Eingangsdaten.

## 1. Die Radarmessungen

- **Quelle:** rund 34 Millionen Eisdickenpunkte, erhoben von CReSIS und NASA Operation IceBridge zwischen 1993 und 2019, aus NSIDC und Open Polar Radar.
- **Bereinigung:** Wir haben Flüge dort miteinander verglichen, wo sie sich kreuzen. Entfernt haben wir 5 ganze Flüge und mehr als 800 kurze Abschnitte, die nicht zu ihren Nachbarn passten oder unplausibel sprangen.
- **Ausgleich:** Manche Gletscher wurden oft überflogen, andere Gebiete kaum. Wir haben eine Trainingsstichprobe von rund 3,3 Millionen Zeilen gezogen, die gleichmäßig über den Eisschild verteilt ist, damit stark beflogene Linien nicht dominieren.
- **Zielgröße:** die Höhe des Untergrunds, also die Höhe der Eisoberfläche minus der gemessenen Dicke.

## 2. Was das Modell betrachtet

Für jeden Ort erhält das Modell 52 Zahlen:

| Gruppe | Eingangsdaten | Was sie beschreibt |
|---|---|---|
| Lage | 16 | Ort, ausgedrückt entlang 16 Richtungen |
| Eisoberfläche und Eisfluss | 6 | Höhe und Rauigkeit der Oberfläche, Geschwindigkeit und Richtung des Eises |
| Oberflächenrelief | 11 | Erhebungen, Neigungen und Krümmung auf Skalen von 150 m bis 15 km |
| Satellitenbild | 9 | Helligkeitsmuster in einem MODIS-Mosaik bei tiefem Sonnenstand, die feines Relief hervorheben |
| Eisrand | 6 | Entfernung zu Land und Ozean, Talbreite, nahes freiliegendes Gelände |
| Massenerhaltung | 4 | Eisdicke, die sich aus Schneefall und Eisgeschwindigkeit ergibt |

**Massenerhaltung** funktioniert so: Schnee, der sich im Inland ansammelt, muss zur Küste abfließen. Wir haben die mittlere Oberflächenmassenbilanz 1961–1990 die Eisoberfläche hinab geleitet. Die Eismenge, die einen Ort passiert, geteilt durch ihre Geschwindigkeit, ergibt eine Schätzung der Dicke.

BedMachine v7 liefert die Eisoberfläche, die Eismaske und den Meeresspiegelbezug. **Seinen Untergrund und seine Eisdicke verwenden wir nicht als Eingangsdaten des Modells.**

## 3. Das Modell

Das Modell ist ein Quantile Regression Forest aus 100 Entscheidungsbäumen. Jeder Baum wird mit einer anderen Zufallsstichprobe der Messungen trainiert.

- **Die Höhe des Untergrunds** ist der Mittelwert der 100 Bäume.
- **Der 90-%-Bereich** ergibt sich aus der Streuung der Messwerte, die die Bäume als dem Ort ähnlich einstufen.
- **Die Eisdicke** ist die Eisoberfläche minus dem geschätzten Untergrund.

**Korrektur durch nahes Radar.** Der Forest glättet die Messungen, aus denen er gelernt hat; an gemessenen Zellen kann seine Schätzung daher vom Radar selbst abweichen. Wir nehmen diese Abweichung und verteilen sie auf die Umgebung, mit der Entfernung abnehmend (Kriging). In schnell fließendem Eis reicht sie entlang der Fließrichtung weiter als quer dazu, weil Tröge lang und schmal sind. Weiter als rund 5 km von einer Radarmessung entfernt ändert sie fast nichts.

Nahe an Radarlinien kann der Bereich nur wenige Meter breit sein. In rund 0,02 % der Zellen liegt der Mittelwert leicht außerhalb.

## 4. Wie es geprüft wurde

**Unabhängiges Radar.** Die PROMICE-Befliegungen von 2007 und 2011 nutzten ein anderes Radar und wurden nie zum Training verwendet. An 616.191 Punkten gilt:

- der mittlere quadratische Fehler (RMSE) beträgt **118 m**;
- der 90-%-Bereich enthält **92 %** der Messungen.

Diese Punkte liegen überwiegend nahe am Rand des Eisschilds.

**Verborgene Gletschereinzugsgebiete.** Wir haben alle Messungen ganzer Einzugsgebiete verborgen und sie aus den übrigen vorhergesagt. Das zeigt, wie sich das Modell dort verhält, wo es keine Daten in der Nähe gibt:

| Gebiet | Mittlerer quadratischer Fehler (RMSE) |
|---|---|
| Alle verborgenen Einzugsgebiete | 163 m |
| Bis 50 km vom Rand | 194 m |
| Inneres | 132 m |
| Eis schneller als 100 m pro Jahr | 242 m |

Dieser Test betrifft das Modell ohne die Korrektur durch nahes Radar, die so weit von Messungen entfernt fast keine Wirkung hat. Er lief auf einer Grafikkarten-Version des Modells, die nahezu die gleiche Genauigkeit erreicht (Abweichung höchstens 1 m bei PROMICE).

**Verborgene Flüge.** Wir haben ganze Flüge verborgen und sie aus den übrigen vorhergesagt. In Zellen ohne andere Messung betrug der Fehler 101 m, ohne die Korrektur durch nahes Radar 104 m.

Neue Gruppen von Eingangsdaten wurden behalten, sofern sie diese Tests nicht verschlechterten. Eine Idee, die gemessene Meeresbodentiefe vor Gletschern zu nutzen, verschlechterte sie und wurde verworfen.

## 5. Bekannte Schwächen

- **Tiefe Tröge sind zu flach.** In den verborgenen Einzugsgebieten wurden Stellen, an denen der Untergrund mehr als 500 m unter dem Meeresspiegel liegt, im Mittel um rund 600 m zu hoch geschätzt. Radar in der Nähe verringert das Problem, beseitigt es aber nicht: Auf verborgenen Flügen lagen solche Stellen im Mittel rund 170 m zu hoch, wenn die nächste andere Messung höchstens 2 km entfernt war, und rund 400 m zu hoch bei 2–5 km.
- **Kleine Formen fehlen.** Täler, die schmaler als rund 1,5 km sind, werden nicht aufgelöst.
- **Die Zeit bleibt unberücksichtigt.** Das Radar wurde über mehr als 25 Jahre erhoben, die Eisoberfläche ist dagegen eine einzelne Momentaufnahme. Die Schneefalldaten stammen aus 1961–1990, die Eisgeschwindigkeit aus 2020–2021.
- **Für das Innere gibt es keinen unabhängigen Radartest.** Es wurde nur durch das Verbergen eines Teils der Trainingsdaten geprüft.
- **PROMICE hat auch unsere Entscheidungen beeinflusst.** Es wurde nicht zum Training verwendet, aber wir haben damit entschieden, welche Eingangsdaten bleiben; der dortige Fehler kann daher etwas zu optimistisch sein.
- **Nicht überall wurde es besser.** In einem 25-km-Quadrat im Nordwesten ist die aktuelle Version ungenauer als eine frühere.

- **Eisdicke null in einigen Zellen.** In rund 0,5 % der Zellen legte das Modell den Untergrund über die Eisoberfläche; wir haben ihn daher auf die Oberfläche gesetzt, und die Dicke beträgt 0 m. Dort ist Eis vorhanden. Die meisten dieser Zellen liegen höchstens 2 km vom Eisrand entfernt und weit weg von Radarmessungen.
- **Schwache Spuren der Fluglinien.** Im langsam fließenden Eis des Inneren können Änderungen von wenigen Metern den Radarfluglinien folgen.

Schwimmendes Eis, der Meeresboden und eisfreies Land sind nicht abgedeckt.

## 6. Datenquellen

- **Radar:** IceBridge and Pre-IceBridge MCoRDS L2, [doi:10.5067/GDQ0CUCVTE2Q](https://doi.org/10.5067/GDQ0CUCVTE2Q); IceBridge MCoRDS L3, [doi:10.5067/YP1PVPR72IHG](https://doi.org/10.5067/YP1PVPR72IHG); CReSIS / [Open Polar Radar](https://data.cresis.ku.edu/)
- **Eisoberfläche, Maske und Geoid:** BedMachine Greenland v7, [doi:10.5067/7U2049INNRMP](https://doi.org/10.5067/7U2049INNRMP)
- **Eisgeschwindigkeit:** MEaSUREs Greenland Annual Ice Sheet Velocity Mosaics v5, NSIDC-0725
- **Satellitenbild:** MEaSUREs MODIS Mosaic of Greenland v2, [doi:10.5067/9ZO79PHOTYE5](https://doi.org/10.5067/9ZO79PHOTYE5)
- **Oberflächenmassenbilanz:** RACMO2.3p2 at 1 km, 1961–1990, [doi:10.5281/zenodo.3367211](https://doi.org/10.5281/zenodo.3367211), CC BY 4.0, umgewandelt
- **Testdaten:** PROMICE airborne radar, [doi:10.22008/FK2/KWAZGT](https://doi.org/10.22008/FK2/KWAZGT), CC0

We acknowledge the use of data and/or data products from CReSIS generated with support from the University of Kansas, NASA Operation IceBridge grant NNX16AH54G, NSF grants ACI-1443054, OPP-1739003, and IIS-1838230, Lilly Endowment Incorporated, and Indiana METACyt Initiative.
