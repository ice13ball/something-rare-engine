# Comment la couche du socle groenlandais a été réalisée

*Version du modèle : décembre 2026 (étape 14b). Résultat expérimental d'un modèle, ni une mesure ni un support de navigation.*

*Ceci est une traduction. En cas de différence, la version anglaise fait foi.*

## En bref

Des radars aéroportés ont mesuré l'épaisseur de la calotte groenlandaise le long de lignes de vol, mais de grands vides subsistent entre ces lignes. Nous avons entraîné un modèle statistique sur ces mesures. Il apprend comment le socle est lié à ce qui est visible d'en haut, comme la forme de la surface de la glace et sa vitesse, puis estime le socle partout sous la glace posée, sur une grille de 750 m. Chaque cellule comporte aussi un intervalle qui indique l'incertitude de l'estimation.

L'approche suit Palmer, Kirkwood, Luo et Morlighem (2025), *Journal of Glaciology*, [doi:10.1017/jog.2025.10071](https://doi.org/10.1017/jog.2025.10071). La mise en œuvre est la nôtre, tout comme les données d'entrée supplémentaires décrites ci-dessous.

## 1. Les mesures radar

- **Source :** environ 34 millions de points d'épaisseur de glace recueillis par le CReSIS et NASA Operation IceBridge entre 1993 et 2019, provenant du NSIDC et d'Open Polar Radar.
- **Nettoyage :** nous avons comparé les vols entre eux là où ils se croisent. Nous avons retiré 5 vols entiers et plus de 800 courts tronçons qui ne concordaient pas avec leurs voisins ou présentaient des sauts invraisemblables.
- **Équilibrage :** certains glaciers ont été survolés de nombreuses fois, d'autres zones presque jamais. Nous avons tiré un échantillon d'entraînement d'environ 3,3 millions de lignes réparti uniformément sur la calotte, afin que les lignes très fréquentées ne dominent pas.
- **Grandeur à prédire :** l'altitude du socle, c'est-à-dire l'altitude de la surface de la glace moins l'épaisseur mesurée.

## 2. Ce que le modèle examine

Pour chaque lieu, le modèle reçoit 52 nombres :

| Groupe | Entrées | Ce que cela décrit |
|---|---|---|
| Position | 16 | le lieu, exprimé selon 16 directions |
| Surface et écoulement de la glace | 6 | altitude et rugosité de la surface, vitesse et direction de la glace |
| Relief de surface | 11 | bosses, pentes et courbure à des échelles de 150 m à 15 km |
| Image satellite | 9 | motifs de luminosité d'une mosaïque MODIS à soleil bas, qui font ressortir un relief subtil |
| Marge glaciaire | 6 | distance à la terre et à l'océan, largeur de la vallée, terrain découvert proche |
| Conservation de la masse | 4 | épaisseur de glace déduite des chutes de neige et de la vitesse de la glace |

**La conservation de la masse** fonctionne ainsi : la neige qui s'accumule à l'intérieur doit s'écouler vers la côte. Nous avons acheminé le bilan de masse de surface moyen de 1961–1990 vers l'aval, le long de la surface de la glace. La quantité de glace qui traverse un lieu, divisée par sa vitesse, donne une estimation de l'épaisseur.

BedMachine v7 fournit la surface de la glace, le masque de glace et la référence du niveau de la mer. **Nous n'utilisons ni son socle ni son épaisseur de glace comme entrées du modèle.**

## 3. Le modèle

Le modèle est une forêt de régression quantile (quantile regression forest) de 100 arbres de décision. Chaque arbre est entraîné sur un échantillon aléatoire différent des mesures.

- **L'altitude du socle** est la moyenne des 100 arbres.
- **L'intervalle à 90 %** provient de la dispersion des valeurs mesurées que les arbres jugent semblables au lieu.
- **L'épaisseur de la glace** est la surface de la glace moins le socle estimé.

**Correction par le radar proche.** La forêt lisse les mesures dont elle a appris ; aux cellules mesurées, son estimation peut donc différer du radar lui-même. Nous prenons cet écart et le répartissons aux alentours, en l'atténuant avec la distance (krigeage). Dans la glace à écoulement rapide, il s'étend plus loin dans le sens de l'écoulement qu'en travers, car les auges sont longues et étroites. Au-delà d'environ 5 km d'une mesure radar, la correction ne change presque rien.

**Écoulement de la glace entre les vols.** Là où la glace se déplace à plus de 100 m par an, nous exigeons aussi que le bilan d'écoulement soit respecté : la glace qui passe en un point doit atteindre le suivant, compte tenu des chutes de neige et de la fonte. Le radar montre combien de glace passe aux lignes de vol, et les vitesses satellitaires montrent où elle va. L'épaisseur entre les lignes est ajustée pour concorder avec les deux, d'au plus 30 % environ de l'épaisseur de la glace. C'est le même principe que celui de BedMachine, mais nous n'utilisons ni son socle ni son épaisseur.

Près des lignes radar, l'intervalle peut ne faire que quelques mètres. Dans environ 0,02 % des cellules, la moyenne tombe légèrement en dehors.

## 4. Comment il a été testé

**Radar indépendant.** Les levés aéroportés PROMICE de 2007 et 2011 ont utilisé un autre radar et n'ont jamais servi à l'entraînement. En 594 986 points à l'intérieur de la carte :

- l'erreur quadratique moyenne (RMSE) des cellules de la carte est de **120 m**, et de **81 m** dans la glace plus rapide que 100 m par an ;
- l'intervalle à 90 % contient **92 %** des mesures.

Ces points se trouvent surtout près de la marge de la calotte.

**Bassins glaciaires masqués.** Nous avons masqué toutes les mesures de bassins entiers et les avons prédites à partir du reste. Cela montre comment le modèle se comporte là où il n'y a pas de données à proximité :

| Zone | Erreur quadratique moyenne (RMSE) |
|---|---|
| Tous les bassins masqués | 163 m |
| À moins de 50 km de la marge | 194 m |
| Intérieur | 132 m |
| Glace plus rapide que 100 m par an | 242 m |

Ce test porte sur la forêt seule, sans les deux étapes ultérieures (correction par le radar proche et écoulement de la glace entre les vols). Il a été réalisé avec une version du modèle sur carte graphique, dont la précision est presque identique (à 1 m près sur PROMICE).

**Vols masqués.** Nous avons masqué des vols entiers et les avons prédits à partir des autres. Dans la glace plus rapide que 100 m par an, dans les cellules sans autre mesure, l'erreur était de 100 m. Sans l'étape d'écoulement de la glace, elle était de 115 m, et sans aucune des deux étapes, de 123 m.

Les nouveaux groupes d'entrées ont été conservés sauf s'ils dégradaient ces tests. Une idée, utiliser la profondeur mesurée du fond marin devant les glaciers, les a dégradés et a été abandonnée.

## 5. Faiblesses connues

- **Les auges profondes sont trop peu profondes.** Dans les bassins masqués, les endroits où le socle se trouve à plus de 500 m sous le niveau de la mer ont été estimés en moyenne environ 600 m trop haut. La présence de mesures radar proches réduit le problème sans l'éliminer : sur les vols masqués, ces endroits dans la glace rapide étaient encore en moyenne environ 130 m trop hauts.
- **Les grands ajustements dus à l'écoulement sont incertains.** Dans environ 400 cellules, l'étape d'écoulement de la glace a déplacé le socle de plus de 300 m. Elle va parfois trop loin et laisse un saut isolé dans le socle, même près d'une ligne radar.
- **Les petites formes manquent.** Les vallées de moins d'environ 1,5 km de large ne sont pas résolues.
- **Le temps est ignoré.** Les mesures radar s'étalent sur plus de 25 ans, alors que la surface de la glace est un instantané unique. Les données de chutes de neige datent de 1961–1990 et la vitesse de la glace de 2020–2021. Dans la glace rapide, le socle est en moyenne environ 13 m trop haut par rapport à PROMICE.
- **L'intérieur n'a pas de test radar indépendant.** Il n'a été vérifié qu'en masquant une partie des données d'entraînement.
- **PROMICE a aussi guidé nos choix.** Il n'a pas servi à l'entraînement, mais nous l'avons utilisé pour décider quelles entrées conserver ; l'erreur obtenue peut donc être légèrement optimiste.
- **Tout ne s'est pas amélioré partout.** Dans un carré de 25 km au nord-ouest, la version actuelle est moins précise qu'une version antérieure.

- **Épaisseur de glace nulle dans certaines cellules.** Dans environ 0,5 % des cellules, le modèle a placé le socle au-dessus de la surface de la glace ; nous l'avons donc ramené à cette surface et l'épaisseur indiquée est de 0 m. Il y a bien de la glace à cet endroit. La plupart de ces cellules se trouvent à moins de 2 km de la marge glaciaire et loin des mesures radar.
- **Légères traces des lignes de vol.** Dans la glace lente de l'intérieur, des variations de quelques mètres peuvent suivre les lignes de vol radar.

La glace flottante, le fond marin et les terres libres de glace ne sont pas couverts.

## 6. Sources des données

- **Radar:** IceBridge and Pre-IceBridge MCoRDS L2, [doi:10.5067/GDQ0CUCVTE2Q](https://doi.org/10.5067/GDQ0CUCVTE2Q); IceBridge MCoRDS L3, [doi:10.5067/YP1PVPR72IHG](https://doi.org/10.5067/YP1PVPR72IHG); CReSIS / [Open Polar Radar](https://data.cresis.ku.edu/)
- **Surface de la glace, masque et géoïde:** BedMachine Greenland v7, [doi:10.5067/7U2049INNRMP](https://doi.org/10.5067/7U2049INNRMP)
- **Vitesse de la glace:** MEaSUREs Greenland Annual Ice Sheet Velocity Mosaics v5, NSIDC-0725
- **Image satellite:** MEaSUREs MODIS Mosaic of Greenland v2, [doi:10.5067/9ZO79PHOTYE5](https://doi.org/10.5067/9ZO79PHOTYE5)
- **Bilan de masse de surface:** RACMO2.3p2 at 1 km, 1961–1990, [doi:10.5281/zenodo.3367211](https://doi.org/10.5281/zenodo.3367211), CC BY 4.0, données transformées
- **Données de test:** PROMICE airborne radar, [doi:10.22008/FK2/KWAZGT](https://doi.org/10.22008/FK2/KWAZGT), CC0

We acknowledge the use of data and/or data products from CReSIS generated with support from the University of Kansas, NASA Operation IceBridge grant NNX16AH54G, NSF grants ACI-1443054, OPP-1739003, and IIS-1838230, Lilly Endowment Incorporated, and Indiana METACyt Initiative.
