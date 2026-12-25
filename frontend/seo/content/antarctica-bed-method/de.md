# Wie die Ebene des Antarktis-Untergrunds entstand

*Modellversion: Dezember 2026 (Stufe 20). Experimentelles Modellergebnis, keine Messung und nicht zur Navigation.*

*Dies ist eine Übersetzung. Bei Abweichungen gilt die englische Fassung.*

## Kurz gefasst

Radargeräte in Flugzeugen und am Boden haben die Dicke des Antarktischen Eisschilds entlang von Messlinien erfasst, doch zwischen den Linien liegen große Lücken. Mit diesen Messungen haben wir ein statistisches Modell trainiert. Es lernt, wie die Eisdicke mit dem zusammenhängt, was von oben sichtbar ist, etwa der Form der Eisoberfläche und der Geschwindigkeit des Eises, und schätzt dann die Dicke überall dort, wo das Eis auf Land aufliegt, auf einem 1-km-Gitter. Der Untergrund ist die Eisoberfläche minus diese Dicke. Jede Zelle hat außerdem einen Bereich, der zeigt, wie unsicher die Schätzung ist.

Es ist derselbe Ansatz wie bei unserer Grönland-Ebene, mit einem wichtigen Unterschied: Das Modell weiß nicht, wo es sich befindet. Es erhält keine Koordinaten und muss sich daher auf die an der Oberfläche sichtbare Physik stützen.

**Dies ist nicht die beste verfügbare Karte des antarktischen Untergrunds.** Neuere Karten wie BedMachine Antarctica v4 und Bedmap3 enthalten bereits die Messflüge, mit denen wir getestet haben, sodass ein fairer Vergleich mit ihnen nicht möglich war.

## 1. Die Radarmessungen

- **Quelle:** die Sammlungen Bedmap2 und Bedmap3 von Eisdickenpunkten vieler Institutionen. In jeder 1-km-Zelle haben wir den Median genommen, das ergibt etwa 1,4 Millionen gemessene Zellen. Bedmap1 und die seismischen Messungen haben wir weggelassen.
- **Bereinigung:** Die Messlinien wurden in Abschnitte von bis zu 50 km geteilt und dort miteinander verglichen, wo sie sich treffen. Wir haben 1.291 Abschnitte (0,7 % der Daten) entfernt, die ihren Nachbarn widersprachen oder weit von allem lagen, was das Modell oder andere Linien stützten.

## 2. Was das Modell betrachtet

Für jede Zelle erhält das Modell 30 Zahlen: die Eisgeschwindigkeit; Wölbungen, Neigungen und Krümmung der Oberfläche in Skalen von 1,5 bis 10 km; die Entfernung zum Rand des aufliegenden Eises, zu freiliegendem Fels und zu Wasser; die Talbreite; die aus der Oberflächenneigung abgeleitete Dicke sowie die aus Schneefall und Eisgeschwindigkeit abgeleitete Dicke. Die letzte Zahl beschreibt Hügel und Täler, die schmaler als etwa 30 km sind. Sie stammt aus der Karte von Ockenden et al. (2026), die sie aus Form und Bewegung der Eisoberfläche abgeleitet haben. Wir verwenden die Fassung ohne Radarkorrektur und entfernen ihre großräumige Tiefe.

BedMachine Antarctica v4.1 liefert die Eisoberfläche, die Eismaske und den Bezug zum Meeresspiegel. **Seinen Untergrund und seine Eisdicke verwenden wir nicht als Modelleingaben.**

## 3. Das Modell

1. **Wald.** Ein Quantil-Regressionswald (quantile regression forest) aus 300 Entscheidungsbäumen schätzt die Dicke. Jede Zelle wird nur von den 100 Bäumen geschätzt, die keine Messung aus ihrer Umgebung gesehen haben (Blöcke von 100 km). Der 90-%-Bereich ergibt sich aus der Streuung der gemessenen Werte, die die Bäume für ähnlich zum jeweiligen Ort halten.
2. **Korrektur durch Radar.** Wo diese Schätzung von den Messungen abweicht, übertragen wir die Differenz auf die Umgebung. Sie nimmt über etwa 100 km mit der Entfernung ab und ist im Umkreis einiger Kilometer um eine Messung detaillierter. Eine frühere Version bestimmte die Differenz mit Bäumen, die die Messung bereits gesehen hatten; dadurch war die Korrektur zu schwach und hinterließ sichtbare Linien entlang der Flugrouten.
3. **Eisfluss zwischen den Messlinien.** Wo sich das Eis schneller als 100 m pro Jahr bewegt, verlangen wir außerdem, dass die Flussbilanz stimmt: Das Eis, das einen Punkt passiert, muss den nächsten erreichen, unter Berücksichtigung des Schneefalls. Die Dicke wird dabei um höchstens etwa 30 % angepasst. Das setzt voraus, dass der Eisschild im Gleichgewicht ist, was nicht überall zutrifft.

## 4. Wie es geprüft wurde

Wir haben das Modell nur mit den älteren Bedmap2-Messungen trainiert, die fast alle vor 2013 geflogen wurden, und es mit Messungen verglichen, die 2013 oder später begannen und mindestens 5 km von älteren Daten entfernt liegen. Zum Vergleich diente die veröffentlichte Bedmap2-Karte von 2013, die diese Messungen ebenfalls nicht kannte.

| Mittlerer quadratischer Fehler (RMSE) der Eisdicke | Dieses Modell | Bedmap2 (2013) |
|---|---|---|
| Alle 232.000 Testzellen | 266 m | 349 m |
| Eis schneller als 100 m pro Jahr | 239 m | 420 m |

- Der 90-%-Bereich enthielt 94 % der neuen Messungen. Der Bereich ist breit, typischerweise etwa 920 m.
- Mehr als 50 km von älteren Daten entfernt war das Modell nicht verlässlich besser als Bedmap2, und der Schritt mit dem Eisfluss half nicht.
- Die Karte von Ockenden et al. senkte den Fehler von 277 m auf 266 m. Sie beruht auf einem früheren BedMachine-Untergrund, der bereits einen Teil der Testmessungen enthält, daher könnte dieser Gewinn überschätzt sein.
- Ein Teil des Vorteils kann von neueren Satellitenkarten der Eisoberfläche und -geschwindigkeit stammen, die es 2013 noch nicht gab.
- Die veröffentlichte Karte wurde mit allen Messungen trainiert, alten und neuen. Es bleiben daher keine unabhängigen Daten, um sie direkt zu prüfen.
- Ergebnisse zu den Testmessungen hatten wir bei früheren Versionen bereits gesehen, die Einstellungen wurden aber nur anhand der älteren Messungen gewählt.

## 5. Bekannte Schwächen

- **Die Siple-Küste ist das schwächste Gebiet.** Eisströme haben dort ihre Geschwindigkeit geändert, daher ist die Annahme eines Gleichgewichts zweifelhaft. In schnellem Eis beträgt der Fehler dort etwa 490 m, und das Eis ist im Mittel etwa 200 m zu dünn.
- **Schnelles Eis ist etwas zu dünn,** im Mittel um etwa 44 m, der Untergrund liegt dort also etwas zu hoch.
- **Große Gebiete haben keine Messungen.** In der Ostantarktis liegen manche Zellen mehr als 100 km von der nächsten Radarlinie entfernt. Um 78°S, 53°E ist unser Eis typischerweise 330–770 m dünner als in BedMachine, und niemand hat gemessen, was stimmt.
- **Gebirge.** In Teilen des Transantarktischen Gebirges und des Viktorialands ist unser Eis viel dicker als in BedMachine. Das Radar in der Nähe stützt unsere Werte, aber es gibt nur wenig davon.
- **Kleine Formen fehlen.** Täler von nur wenigen Kilometern Breite sind möglicherweise nicht aufgelöst.
- **Eisdicke null in einigen Zellen.** In etwa 7.900 Zellen (0,07 %), mehr als die Hälfte davon auf der Antarktischen Halbinsel, steht eine Dicke von 0 m. Dort liegt Eis.
- **Schwache Spuren der Fluglinien.** In der Westantarktis weicht der Untergrund entlang mancher Radarlinien noch leicht von der Umgebung ab. An den Linien selbst weicht die Karte um etwa 54 m vom Radar ab.
- **Schneekorrektur.** Die Messungen behandeln die leichte Schneeschicht an der Oberfläche unterschiedlich, was die Dicke um bis zu etwa 10 m verschieben kann.

Schwimmende Schelfeise, der Meeresboden und eisfreies Land sind nicht enthalten.

## 6. Datenquellen

- **Radar:** standardisierte Eisdickenpunkte aus Bedmap2 und Bedmap3, UK Polar Data Centre, CC BY 4.0, [doi:10.5285/2fd95199-365e-4da1-ae26-3b6d48b3e6ac](https://doi.org/10.5285/2fd95199-365e-4da1-ae26-3b6d48b3e6ac) und [doi:10.5285/91523ff9-d621-46b3-87f7-ffb6efcd1847](https://doi.org/10.5285/91523ff9-d621-46b3-87f7-ffb6efcd1847); beschrieben von Frémand et al. (2023), [doi:10.5194/essd-15-2695-2023](https://doi.org/10.5194/essd-15-2695-2023). Daten bearbeitet: auf 1 km gerastert und bereinigt
- **Eisoberfläche, Maske und Geoid:** MEaSUREs BedMachine Antarctica v4, NSIDC-0756, [doi:10.5067/POJQI54A45HX](https://doi.org/10.5067/POJQI54A45HX)
- **Eisgeschwindigkeit:** MEaSUREs phase-based Antarctica ice velocity map v1, NSIDC-0754, [doi:10.5067/PZ3NJ5RXRH10](https://doi.org/10.5067/PZ3NJ5RXRH10)
- **Oberflächenmassenbilanz:** RACMO2.3p2, auf 2 km herunterskaliert, Mittel 1979–2021, Noël et al. (2023), [doi:10.5281/zenodo.10007855](https://doi.org/10.5281/zenodo.10007855), CC BY 4.0, umgerechnet
- **Form der Hügel und Täler:** Ockenden et al. (2026), Science, [doi:10.1126/science.ady2532](https://doi.org/10.1126/science.ady2532); Daten [doi:10.5281/zenodo.17226363](https://doi.org/10.5281/zenodo.17226363), CC BY 4.0, umgerechnet
- **Nur zum Vergleich:** Bedmap2-Gitter, Fretwell et al. (2013), [doi:10.5194/tc-7-375-2013](https://doi.org/10.5194/tc-7-375-2013), CC BY 4.0
- **Methode:** nach Palmer et al. (2025), [doi:10.1017/jog.2025.10071](https://doi.org/10.1017/jog.2025.10071), eigene Umsetzung
