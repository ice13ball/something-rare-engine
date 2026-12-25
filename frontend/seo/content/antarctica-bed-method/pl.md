# Jak powstała warstwa dna Antarktydy

*Wersja modelu: grudzień 2026 (etap 20). Eksperymentalny wynik modelu, nie pomiar i nie do nawigacji.*

*To tłumaczenie. W razie różnic rozstrzyga wersja angielska.*

## W skrócie

Radary lotnicze i naziemne zmierzyły grubość lądolodu Antarktydy wzdłuż linii pomiarowych, ale między liniami są duże luki. Na tych pomiarach nauczyliśmy model statystyczny. Uczy się on, jak grubość lodu wiąże się z tym, co widać z góry, na przykład z kształtem powierzchni lodu i prędkością jego ruchu, a potem szacuje grubość wszędzie tam, gdzie lód leży na lądzie, na siatce 1 km. Podłoże to powierzchnia lodu minus ta grubość. Każda komórka ma też przedział, który pokazuje, jak niepewne jest oszacowanie.

To samo podejście zastosowaliśmy w warstwie Grenlandii, z jedną ważną różnicą: model nie wie, gdzie się znajduje. Nie dostaje współrzędnych, więc musi polegać na fizyce widocznej na powierzchni.

**To nie jest najlepsza dostępna mapa podłoża Antarktydy.** Nowsze mapy, takie jak BedMachine Antarctica v4 i Bedmap3, zawierają już przeloty, na których sprawdzaliśmy nasz model, więc nie mogliśmy się z nimi uczciwie porównać.

## 1. Pomiary radarowe

- **Źródło:** zbiory punktów z grubością lodu Bedmap2 i Bedmap3, pochodzące z wielu instytucji. W każdej komórce 1 km wzięliśmy medianę, co daje około 1,4 miliona zmierzonych komórek. Pominęliśmy Bedmap1 i pomiary sejsmiczne.
- **Czyszczenie:** linie pomiarowe pocięliśmy na odcinki do 50 km i porównaliśmy ze sobą w miejscach, gdzie się spotykają. Usunęliśmy 1291 odcinków (0,7% danych), które nie zgadzały się z sąsiednimi albo były dalekie od wszystkiego, co potwierdzał model lub inne linie.

## 2. Na co patrzy model

Dla każdej komórki model dostaje 30 liczb: prędkość lodu; wypukłości, nachylenia i krzywiznę powierzchni w skalach od 1,5 do 10 km; odległość do krawędzi lodu leżącego na lądzie, do odsłoniętej skały i do wody; szerokość doliny; grubość wynikającą z nachylenia powierzchni oraz grubość wynikającą z opadów śniegu i prędkości lodu. Ostatnia liczba opisuje wzgórza i doliny węższe niż około 30 km, wzięte z mapy Ockenden et al. (2026), którzy wywnioskowali je z kształtu i ruchu powierzchni lodu. Używamy wersji bez poprawki z radaru i usuwamy z niej głębokość w dużej skali.

BedMachine Antarctica v4.1 dostarcza powierzchnię lodu, maskę lodu i odniesienie do poziomu morza. **Nie używamy jego podłoża ani grubości lodu jako danych wejściowych modelu.**

## 3. Model

1. **Las.** Kwantylowy las losowy (quantile regression forest) złożony z 300 drzew decyzyjnych szacuje grubość. Każdą komórkę szacuje tylko tych 100 drzew, które nie widziały żadnego pomiaru z jej otoczenia (bloki 100 km). Przedział 90% wynika z rozrzutu zmierzonych wartości, które drzewa uznają za podobne do danego miejsca.
2. **Poprawka z radaru.** Tam, gdzie to oszacowanie różni się od pomiarów, rozkładamy różnicę na otoczenie. Słabnie ona z odległością na dystansie około 100 km, a w promieniu kilku kilometrów od pomiaru jest bardziej szczegółowa. Wcześniejsza wersja mierzyła różnicę drzewami, które widziały już dany pomiar, przez co poprawka była za słaba i zostawiała widoczne linie wzdłuż tras przelotów.
3. **Przepływ lodu między liniami pomiarowymi.** Tam, gdzie lód płynie szybciej niż 100 m na rok, wymagamy też, żeby zgadzał się bilans przepływu: lód mijający jedno miejsce musi dotrzeć do następnego, z uwzględnieniem opadów śniegu. Grubość zmienia się przez to najwyżej o około 30%. Zakładamy przy tym, że lądolód jest w równowadze, co nie wszędzie jest prawdą.

## 4. Jak go sprawdzono

Model nauczyliśmy tylko na starszych pomiarach Bedmap2, prawie w całości sprzed 2013 roku, i porównaliśmy z pomiarami rozpoczętymi w 2013 roku lub później, oddalonymi o co najmniej 5 km od starszych danych. Dla porównania użyliśmy opublikowanej mapy Bedmap2 z 2013 roku, która też nie znała tych pomiarów.

| Błąd średniokwadratowy (RMSE) grubości lodu | Ten model | Bedmap2 (2013) |
|---|---|---|
| Wszystkie 232 000 komórek testowych | 266 m | 349 m |
| Lód szybszy niż 100 m na rok | 239 m | 420 m |

- Przedział 90% zawierał 94% nowych pomiarów. Przedział jest szeroki, zwykle około 920 m.
- Dalej niż 50 km od starszych danych model nie był niezawodnie lepszy od Bedmap2, a krok z przepływem lodu nie pomagał.
- Mapa Ockenden et al. zmniejszyła błąd z 277 m do 266 m. Opiera się ona na wcześniejszym podłożu z BedMachine, które zawiera już część pomiarów testowych, więc ta poprawa może być zawyżona.
- Część przewagi może wynikać z nowszych satelitarnych map powierzchni i prędkości lodu, których w 2013 roku nie było.
- Opublikowana mapa uczyła się na wszystkich pomiarach, starych i nowych, więc nie ma już niezależnych danych, na których można by ją bezpośrednio sprawdzić.
- Wyniki na pomiarach testowych widzieliśmy już przy wcześniejszych wersjach, ale ustawienia wybraliśmy tylko na starszych pomiarach.

## 5. Znane słabości

- **Najsłabszym obszarem jest Wybrzeże Siple’a.** Strumienie lodowe zmieniły tam prędkość, więc założenie równowagi jest wątpliwe. W szybkim lodzie błąd wynosi tam około 490 m, a lód jest średnio o około 200 m za cienki.
- **Szybki lód jest nieco za cienki,** średnio o około 44 m, więc podłoże leży tam nieco za wysoko.
- **Duże obszary nie mają pomiarów.** We wschodniej Antarktydzie niektóre komórki leżą ponad 100 km od najbliższej linii radarowej. W okolicy 78°S, 53°E nasz lód jest zwykle o 330–770 m cieńszy niż w BedMachine i nikt nie zmierzył, która wersja jest prawdziwa.
- **Góry.** W częściach Gór Transantarktycznych i Ziemi Wiktorii nasz lód jest znacznie grubszy niż w BedMachine. Pobliskie pomiary radarowe potwierdzają nasze wartości, ale jest ich mało.
- **Brakuje małych form.** Doliny o szerokości zaledwie kilku kilometrów mogą nie być odwzorowane.
- **Zerowa grubość lodu w części komórek.** W około 7900 komórkach (0,07%), z czego ponad połowa leży na Półwyspie Antarktycznym, grubość wynosi 0 m. Lód tam jest.
- **Słabe ślady tras przelotów.** W zachodniej Antarktydzie podłoże wzdłuż niektórych tras radarowych nadal nieco różni się od otoczenia. Na samych trasach mapa różni się od radaru o około 54 m.
- **Poprawka na śnieg.** Różne pomiary różnie traktują lekką warstwę śniegu na powierzchni, co może zmienić grubość o maksymalnie około 10 m.

Pływające lodowce szelfowe, dno morskie i ląd bez lodu nie są objęte modelem.

## 6. Źródła danych

- **Radar:** ujednolicone punkty z grubością lodu Bedmap2 i Bedmap3, UK Polar Data Centre, CC BY 4.0, [doi:10.5285/2fd95199-365e-4da1-ae26-3b6d48b3e6ac](https://doi.org/10.5285/2fd95199-365e-4da1-ae26-3b6d48b3e6ac) i [doi:10.5285/91523ff9-d621-46b3-87f7-ffb6efcd1847](https://doi.org/10.5285/91523ff9-d621-46b3-87f7-ffb6efcd1847); opis: Frémand et al. (2023), [doi:10.5194/essd-15-2695-2023](https://doi.org/10.5194/essd-15-2695-2023). Dane przetworzone: sprowadzone do siatki 1 km i oczyszczone
- **Powierzchnia lodu, maska i geoida:** MEaSUREs BedMachine Antarctica v4, NSIDC-0756, [doi:10.5067/POJQI54A45HX](https://doi.org/10.5067/POJQI54A45HX)
- **Prędkość lodu:** MEaSUREs phase-based Antarctica ice velocity map v1, NSIDC-0754, [doi:10.5067/PZ3NJ5RXRH10](https://doi.org/10.5067/PZ3NJ5RXRH10)
- **Bilans masy na powierzchni:** RACMO2.3p2 przeskalowany do 2 km, średnia 1979–2021, Noël et al. (2023), [doi:10.5281/zenodo.10007855](https://doi.org/10.5281/zenodo.10007855), CC BY 4.0, przekształcone
- **Kształt wzgórz i dolin:** Ockenden et al. (2026), Science, [doi:10.1126/science.ady2532](https://doi.org/10.1126/science.ady2532); dane [doi:10.5281/zenodo.17226363](https://doi.org/10.5281/zenodo.17226363), CC BY 4.0, przekształcone
- **Tylko do porównania:** siatka Bedmap2, Fretwell et al. (2013), [doi:10.5194/tc-7-375-2013](https://doi.org/10.5194/tc-7-375-2013), CC BY 4.0
- **Metoda:** według Palmer et al. (2025), [doi:10.1017/jog.2025.10071](https://doi.org/10.1017/jog.2025.10071), wykonanie własne
