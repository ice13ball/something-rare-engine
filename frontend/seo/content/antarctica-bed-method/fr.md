# Comment la couche du socle antarctique a été réalisée

*Version du modèle : décembre 2026 (étape 20). Résultat expérimental d’un modèle, ni une mesure ni un support de navigation.*

*Ceci est une traduction. En cas de différence, la version anglaise fait foi.*

## En bref

Des radars aéroportés et au sol ont mesuré l’épaisseur de la calotte antarctique le long de lignes de levé, mais de larges vides séparent ces lignes. Nous avons entraîné un modèle statistique sur ces mesures. Il apprend le lien entre l’épaisseur de la glace et ce qui se voit d’en haut, comme la forme de la surface et la vitesse de la glace, puis estime l’épaisseur partout où la glace est posée, sur une grille de 1 km. Le socle est la surface de la glace moins cette épaisseur. Chaque cellule a aussi un intervalle qui montre l’incertitude de l’estimation.

L’approche est la même que pour notre couche du Groenland, avec une différence importante : le modèle ne sait pas où il se trouve. Il ne reçoit aucune coordonnée et doit donc s’appuyer sur la physique visible en surface.

**Ce n’est pas la meilleure carte disponible du socle antarctique.** Des cartes plus récentes, comme BedMachine Antarctica v4 et Bedmap3, contiennent déjà les levés qui ont servi à nos tests ; nous n’avons donc pas pu nous y comparer équitablement.

## 1. Les mesures radar

- **Source :** les collections Bedmap2 et Bedmap3 de points d’épaisseur de glace, issues de nombreuses institutions. Nous avons pris la médiane dans chaque cellule de 1 km, soit environ 1,4 million de cellules mesurées. Bedmap1 et les levés sismiques ont été laissés de côté.
- **Nettoyage :** les lignes de levé ont été découpées en tronçons de 50 km au plus et comparées là où elles se rencontrent. Nous avons retiré 1 291 tronçons (0,7 % des données) qui contredisaient leurs voisins ou s’éloignaient de tout ce que le modèle ou d’autres lignes confirmaient.

## 2. Ce que le modèle examine

Pour chaque cellule, le modèle reçoit 30 nombres : la vitesse de la glace ; les bosses, pentes et courbures de la surface à des échelles de 1,5 à 10 km ; la distance au bord de la glace posée, à la roche affleurante et à l’eau ; la largeur de la vallée ; l’épaisseur déduite de la pente de la surface ; et l’épaisseur déduite des chutes de neige et de la vitesse de la glace. Le dernier nombre décrit les collines et vallées de moins d’environ 30 km de large, tirées de la carte d’Ockenden et al. (2026), qui les ont déduites de la forme et du mouvement de la surface de la glace. Nous utilisons la version sans correction radar et en retirons la profondeur à grande échelle.

BedMachine Antarctica v4.1 fournit la surface de la glace, le masque de glace et la référence au niveau de la mer. **Nous n’utilisons ni son socle ni son épaisseur de glace comme entrées du modèle.**

## 3. Le modèle

1. **Forêt.** Une forêt aléatoire de régression quantile (quantile regression forest) de 300 arbres de décision estime l’épaisseur. Chaque cellule n’est estimée que par les 100 arbres qui n’ont vu aucune mesure de ses environs (blocs de 100 km). L’intervalle à 90 % vient de la dispersion des valeurs mesurées que les arbres jugent semblables au lieu considéré.
2. **Correction par le radar.** Là où cette estimation s’écarte des mesures, nous étendons l’écart aux alentours ; il s’atténue avec la distance sur environ 100 km et reste plus détaillé à quelques kilomètres d’une mesure. Une version antérieure mesurait l’écart avec des arbres qui avaient déjà vu la mesure, ce qui rendait la correction trop faible et laissait des lignes visibles le long des trajets de vol.
3. **Écoulement de la glace entre les lignes de levé.** Là où la glace avance de plus de 100 m par an, nous exigeons aussi que l’écoulement soit cohérent : la glace qui passe un point doit atteindre le suivant, compte tenu des chutes de neige. L’épaisseur est ajustée d’environ 30 % au plus. Cela suppose que la calotte est à l’équilibre, ce qui n’est pas vrai partout.

## 4. Comment il a été testé

Nous avons entraîné le modèle uniquement sur les anciens levés Bedmap2, presque tous antérieurs à 2013, puis nous l’avons comparé à des levés commencés en 2013 ou plus tard, à au moins 5 km de toute donnée plus ancienne. À titre de comparaison, nous avons utilisé la carte Bedmap2 publiée en 2013, qui ne connaissait pas non plus ces levés.

| Erreur quadratique moyenne (RMSE) de l’épaisseur de glace | Ce modèle | Bedmap2 (2013) |
|---|---|---|
| Les 232 000 cellules de test | 266 m | 349 m |
| Glace à plus de 100 m par an | 239 m | 420 m |

- L’intervalle à 90 % contenait 94 % des nouvelles mesures. L’intervalle est large, typiquement environ 920 m.
- À plus de 50 km des données anciennes, le modèle n’était pas meilleur que Bedmap2 de façon fiable, et l’étape d’écoulement n’apportait rien.
- La carte d’Ockenden et al. a réduit l’erreur de 277 m à 266 m. Elle s’appuie sur un socle BedMachine antérieur qui contient déjà une partie des levés de test ; ce gain peut donc être surestimé.
- Une partie de l’avantage peut venir de cartes satellitaires plus récentes de la surface et de la vitesse de la glace, qui n’existaient pas en 2013.
- La carte publiée a été entraînée sur tous les levés, anciens et nouveaux ; il ne reste donc aucune donnée indépendante pour la tester directement.
- Nous avions déjà vu les résultats sur les levés de test pour des versions antérieures, mais les réglages ont été choisis uniquement sur les anciens levés.

## 5. Faiblesses connues

- **La côte de Siple est la zone la plus faible.** Des courants glaciaires y ont changé de vitesse, si bien que l’hypothèse d’équilibre est douteuse. Dans la glace rapide, l’erreur y est d’environ 490 m et la glace est en moyenne trop mince d’environ 200 m.
- **La glace rapide est légèrement trop mince,** d’environ 44 m en moyenne ; le socle y est donc un peu trop haut.
- **De vastes zones n’ont aucune mesure.** En Antarctique de l’Est, certaines cellules sont à plus de 100 km de la ligne radar la plus proche. Vers 78°S, 53°E, notre glace est typiquement plus mince de 330 à 770 m que dans BedMachine, et personne n’a mesuré laquelle des deux cartes a raison.
- **Montagnes.** Dans certaines parties des monts Transantarctiques et de la Terre Victoria, notre glace est beaucoup plus épaisse que dans BedMachine. Le radar voisin appuie nos valeurs, mais il est peu abondant.
- **Les petites formes manquent.** Les vallées larges de quelques kilomètres seulement peuvent ne pas être résolues.
- **Épaisseur nulle dans certaines cellules.** Dans environ 7 900 cellules (0,07 %), dont plus de la moitié sur la péninsule Antarctique, l’épaisseur indiquée est de 0 m. Il y a pourtant de la glace.
- **Traces ténues des lignes de vol.** En Antarctique de l’Ouest, le socle le long de certains trajets radar diffère encore légèrement des alentours. Sur les trajets eux-mêmes, la carte s’écarte du radar d’environ 54 m.
- **Correction de la neige.** Les levés traitent différemment la couche de neige légère en surface, ce qui peut décaler l’épaisseur d’environ 10 m au plus.

Les plateformes de glace flottantes, le fond marin et les terres libres de glace ne sont pas couverts.

## 6. Sources des données

- **Radar :** points standardisés d’épaisseur de glace Bedmap2 et Bedmap3, UK Polar Data Centre, CC BY 4.0, [doi:10.5285/2fd95199-365e-4da1-ae26-3b6d48b3e6ac](https://doi.org/10.5285/2fd95199-365e-4da1-ae26-3b6d48b3e6ac) et [doi:10.5285/91523ff9-d621-46b3-87f7-ffb6efcd1847](https://doi.org/10.5285/91523ff9-d621-46b3-87f7-ffb6efcd1847) ; décrits par Frémand et al. (2023), [doi:10.5194/essd-15-2695-2023](https://doi.org/10.5194/essd-15-2695-2023). Données traitées : mises sur une grille de 1 km et nettoyées
- **Surface de la glace, masque et géoïde :** MEaSUREs BedMachine Antarctica v4, NSIDC-0756, [doi:10.5067/POJQI54A45HX](https://doi.org/10.5067/POJQI54A45HX)
- **Vitesse de la glace :** MEaSUREs phase-based Antarctica ice velocity map v1, NSIDC-0754, [doi:10.5067/PZ3NJ5RXRH10](https://doi.org/10.5067/PZ3NJ5RXRH10)
- **Bilan de masse en surface :** RACMO2.3p2 ramené à 2 km, moyenne 1979–2021, Noël et al. (2023), [doi:10.5281/zenodo.10007855](https://doi.org/10.5281/zenodo.10007855), CC BY 4.0, transformé
- **Forme des collines et vallées :** Ockenden et al. (2026), Science, [doi:10.1126/science.ady2532](https://doi.org/10.1126/science.ady2532) ; données [doi:10.5281/zenodo.17226363](https://doi.org/10.5281/zenodo.17226363), CC BY 4.0, transformées
- **Comparaison uniquement :** grille Bedmap2, Fretwell et al. (2013), [doi:10.5194/tc-7-375-2013](https://doi.org/10.5194/tc-7-375-2013), CC BY 4.0
- **Méthode :** d’après Palmer et al. (2025), [doi:10.1017/jog.2025.10071](https://doi.org/10.1017/jog.2025.10071), réalisation propre
