# Jak powstała warstwa dna Grenlandii

*Wersja modelu: grudzień 2026 (etap 14b). Eksperymentalny wynik modelu, nie pomiar i nie do nawigacji.*

*To tłumaczenie. W razie różnic rozstrzyga wersja angielska.*

## W skrócie

Radary lotnicze zmierzyły grubość lądolodu Grenlandii wzdłuż linii przelotów, ale między liniami są duże luki. Na tych pomiarach nauczyliśmy model statystyczny. Uczy się on, jak podłoże wiąże się z tym, co widać z góry, na przykład z kształtem powierzchni lodu i prędkością jego ruchu, a potem szacuje podłoże wszędzie pod lodem leżącym na lądzie, na siatce 750 m. Każda komórka ma też przedział, który pokazuje, jak niepewne jest oszacowanie.

Podejście opiera się na pracy Palmera, Kirkwooda, Luo i Morlighema (2025), *Journal of Glaciology*, [doi:10.1017/jog.2025.10071](https://doi.org/10.1017/jog.2025.10071). Wykonanie jest nasze własne, podobnie jak dodatkowe dane wejściowe opisane niżej.

## 1. Pomiary radarowe

- **Źródło:** około 34 miliony punktów z grubością lodu, zebranych przez CReSIS i NASA Operation IceBridge w latach 1993–2019, z NSIDC i Open Polar Radar.
- **Czyszczenie:** porównaliśmy ze sobą przeloty w miejscach, gdzie się krzyżują. Usunęliśmy 5 całych przelotów i ponad 800 krótkich odcinków, które nie zgadzały się z sąsiednimi albo miały niewiarygodne skoki.
- **Wyrównanie:** nad niektórymi lodowcami latano wiele razy, a nad innymi obszarami prawie wcale. Do uczenia wylosowaliśmy próbę około 3,3 miliona wierszy rozłożoną równomiernie po lądolodzie, żeby często oblatywane linie nie dominowały.
- **Co model przewiduje:** wysokość podłoża, czyli wysokość powierzchni lodu minus zmierzona grubość.

## 2. Na co patrzy model

Dla każdego miejsca model dostaje 52 liczby:

| Grupa | Liczba danych | Co opisuje |
|---|---|---|
| Położenie | 16 | miejsce, zapisane wzdłuż 16 kierunków |
| Powierzchnia i ruch lodu | 6 | wysokość i szorstkość powierzchni, prędkość i kierunek ruchu lodu |
| Rzeźba powierzchni | 11 | wypukłości, nachylenia i krzywizna w skalach od 150 m do 15 km |
| Obraz satelitarny | 9 | wzory jasności w mozaice MODIS przy niskim słońcu, które uwydatniają subtelną rzeźbę |
| Krawędź lodu | 6 | odległość do lądu i oceanu, szerokość doliny, pobliski odsłonięty teren |
| Zachowanie masy | 4 | grubość lodu wynikająca z opadów śniegu i prędkości lodu |

**Zachowanie masy** działa tak: śnieg, który gromadzi się w głębi lądu, musi odpłynąć do wybrzeża. Średni bilans masy na powierzchni z lat 1961–1990 poprowadziliśmy w dół po powierzchni lodu. Ilość lodu przepływająca przez dane miejsce, podzielona przez jego prędkość, daje oszacowanie grubości.

BedMachine v7 dostarcza powierzchnię lodu, maskę lodu i odniesienie do poziomu morza. **Nie używamy jego podłoża ani grubości lodu jako danych wejściowych modelu.**

## 3. Model

Model to kwantylowy las losowy (quantile regression forest) złożony ze 100 drzew decyzyjnych. Każde drzewo uczy się na innej losowej próbie pomiarów.

- **Wysokość podłoża** to średnia ze 100 drzew.
- **Przedział 90%** wynika z rozrzutu zmierzonych wartości, które drzewa uznają za podobne do danego miejsca.
- **Grubość lodu** to powierzchnia lodu minus oszacowane podłoże.

**Poprawka z pobliskich pomiarów radarowych.** Las wygładza pomiary, na których się uczył, więc w zmierzonych komórkach jego oszacowanie może się różnić od samego radaru. Bierzemy tę różnicę i rozkładamy ją na otoczenie, coraz słabiej wraz z odległością (kriging). W szybko płynącym lodzie sięga ona dalej wzdłuż ruchu lodu niż w poprzek, bo rynny są długie i wąskie. Dalej niż około 5 km od pomiaru radarowego nie zmienia prawie nic.

**Przepływ lodu między przelotami.** Tam, gdzie lód płynie szybciej niż 100 m na rok, wymagamy też, żeby zgadzał się bilans przepływu: lód mijający jedno miejsce musi dotrzeć do następnego, z uwzględnieniem opadów śniegu i topnienia. Radar pokazuje, ile lodu przepływa na liniach przelotów, a prędkości z satelitów pokazują, dokąd płynie. Grubość między liniami jest dopasowana tak, żeby zgadzała się z jednym i drugim, ale najwyżej o około 30% grubości lodu. To ta sama zasada, której używa BedMachine, ale nie korzystamy ani z jego podłoża, ani z jego grubości lodu.

Blisko linii radarowych przedział może mieć tylko kilka metrów szerokości. W około 0,02% komórek średnia wypada nieco poza nim.

## 4. Jak go sprawdzono

**Niezależny radar.** Przeloty PROMICE z lat 2007 i 2011 wykonano innym radarem i nigdy nie użyto ich do uczenia. W 594 986 punktach w obrębie mapy:

- błąd średniokwadratowy (RMSE) komórek mapy wynosi **120 m**, a w lodzie szybszym niż 100 m na rok **81 m**;
- przedział 90% zawiera **92%** pomiarów.

Punkty te leżą głównie przy krawędzi lądolodu.

**Ukryte zlewnie lodowcowe.** Ukryliśmy wszystkie pomiary z całych zlewni i przewidzieliśmy je na podstawie reszty. To pokazuje, jak model zachowuje się tam, gdzie w pobliżu nie ma danych:

| Obszar | Błąd średniokwadratowy (RMSE) |
|---|---|
| Wszystkie ukryte zlewnie | 163 m |
| Do 50 km od krawędzi | 194 m |
| Wnętrze lądolodu | 132 m |
| Lód szybszy niż 100 m na rok | 242 m |

Ten test dotyczy samego lasu, bez dwóch późniejszych kroków (poprawki z pobliskich pomiarów radarowych i przepływu lodu między przelotami). Wykonano go na wersji modelu liczonej na karcie graficznej, która daje prawie taką samą dokładność (różnica do 1 m na PROMICE).

**Ukryte przeloty.** Ukryliśmy całe przeloty i przewidzieliśmy je na podstawie pozostałych. W lodzie szybszym niż 100 m na rok, w komórkach bez żadnego innego pomiaru, błąd wyniósł 100 m. Bez kroku z przepływem lodu było to 115 m, a bez obu kroków 123 m.

Nowe grupy danych wejściowych zostawały, o ile nie pogarszały wyników tych testów. Jeden pomysł, użycie zmierzonej głębokości dna morskiego przed lodowcami, pogorszył je i został odrzucony.

## 5. Znane słabości

- **Głębokie rynny są za płytkie.** W ukrytych zlewniach miejsca, gdzie podłoże leży ponad 500 m poniżej poziomu morza, oszacowano średnio o około 600 m za wysoko. Pobliskie pomiary radarowe zmniejszają ten problem, ale go nie usuwają: na ukrytych przelotach takie miejsca w szybkim lodzie nadal wychodziły średnio o około 130 m za wysoko.
- **Duże poprawki z przepływu lodu są niepewne.** W około 400 komórkach krok z przepływem lodu przesunął podłoże o ponad 300 m. Czasem przesuwa je za bardzo i zostawia pojedynczy skok w podłożu, nawet blisko linii radarowej.
- **Brakuje małych form.** Doliny węższe niż około 1,5 km nie są odwzorowane.
- **Czas jest pominięty.** Pomiary radarowe zbierano przez ponad 25 lat, a powierzchnia lodu to jeden moment. Dane o opadach śniegu pochodzą z lat 1961–1990, a prędkość lodu z lat 2020–2021. W szybkim lodzie podłoże jest średnio o około 13 m za wysoko w porównaniu z PROMICE.
- **Wnętrze nie ma niezależnego testu radarowego.** Sprawdzono je tylko przez ukrycie części danych uczących.
- **PROMICE wpływał też na nasze wybory.** Nie użyto go do uczenia, ale na jego podstawie decydowaliśmy, które dane wejściowe zostawić, więc podany tam błąd może być nieco zbyt optymistyczny.
- **Nie wszędzie jest lepiej.** W jednym kwadracie o boku 25 km na północnym zachodzie obecna wersja jest mniej dokładna niż jedna z wcześniejszych.

- **Zerowa grubość lodu w części komórek.** W około 0,5% komórek model umieścił podłoże powyżej powierzchni lodu, więc ustawiliśmy je na poziomie tej powierzchni i grubość wynosi 0 m. Lód tam jest. Większość tych komórek leży do 2 km od krawędzi lodu i daleko od pomiarów radarowych.
- **Słabe ślady linii przelotów.** W wolno płynącym lodzie w głębi lądolodu zmiany rzędu kilku metrów mogą układać się wzdłuż linii przelotów radarowych.

Lód pływający, dno morskie i ląd bez lodu nie są objęte modelem.

## 6. Źródła danych

- **Radar:** IceBridge and Pre-IceBridge MCoRDS L2, [doi:10.5067/GDQ0CUCVTE2Q](https://doi.org/10.5067/GDQ0CUCVTE2Q); IceBridge MCoRDS L3, [doi:10.5067/YP1PVPR72IHG](https://doi.org/10.5067/YP1PVPR72IHG); CReSIS / [Open Polar Radar](https://data.cresis.ku.edu/)
- **Powierzchnia lodu, maska i geoida:** BedMachine Greenland v7, [doi:10.5067/7U2049INNRMP](https://doi.org/10.5067/7U2049INNRMP)
- **Prędkość lodu:** MEaSUREs Greenland Annual Ice Sheet Velocity Mosaics v5, NSIDC-0725
- **Obraz satelitarny:** MEaSUREs MODIS Mosaic of Greenland v2, [doi:10.5067/9ZO79PHOTYE5](https://doi.org/10.5067/9ZO79PHOTYE5)
- **Bilans masy na powierzchni:** RACMO2.3p2 at 1 km, 1961–1990, [doi:10.5281/zenodo.3367211](https://doi.org/10.5281/zenodo.3367211), CC BY 4.0, przekształcone
- **Dane testowe:** PROMICE airborne radar, [doi:10.22008/FK2/KWAZGT](https://doi.org/10.22008/FK2/KWAZGT), CC0

We acknowledge the use of data and/or data products from CReSIS generated with support from the University of Kansas, NASA Operation IceBridge grant NNX16AH54G, NSF grants ACI-1443054, OPP-1739003, and IIS-1838230, Lilly Endowment Incorporated, and Indiana METACyt Initiative.
