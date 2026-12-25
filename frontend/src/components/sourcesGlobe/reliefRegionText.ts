/** Names and descriptions of the sea-floor relief regions (and the Svalbard rivers) on the /map-sources globe. Region id = source id. */
import type { RegionText } from "./sourcesGlobeText";

export const RELIEF_REGION_TEXT: Record<string, RegionText> = {
  "ausbathytopo-250m-2026": {
    name: { en: "Australia, AusBathyTopo", pl: "Australia, AusBathyTopo", de: "Australien, AusBathyTopo", fr: "Australie, AusBathyTopo" },
    desc: { en: "Sea-floor relief around Australia, 92–172°E, 8–60°S.", pl: "Rzeźba dna wokół Australii, 92–172°E, 8–60°S.", de: "Meeresbodenrelief rund um Australien, 92–172°E, 8–60°S.", fr: "Relief du fond marin autour de l'Australie, 92–172°E, 8–60°S." },
  },
  "ga-kerguelen-plateau-100m": {
    name: { en: "Kerguelen Plateau", pl: "Płaskowyż Kergueleński", de: "Kerguelen-Plateau", fr: "Plateau de Kerguelen" },
    desc: { en: "Sea-floor relief on the Kerguelen Plateau, 68–80°E, 48–56°S.", pl: "Rzeźba dna na Płaskowyżu Kergueleńskim, 68–80°E, 48–56°S.", de: "Meeresbodenrelief auf dem Kerguelen-Plateau, 68–80°E, 48–56°S.", fr: "Relief du fond marin sur le plateau de Kerguelen, 68–80°E, 48–56°S." },
  },
  "ga-williams-ridge-100m": {
    name: { en: "Williams Ridge", pl: "Williams Ridge", de: "Williams Ridge", fr: "Williams Ridge" },
    desc: { en: "Sea-floor relief on Williams Ridge, east of the Kerguelen Plateau, 76–86°E, 51–59°S.", pl: "Rzeźba dna na grzbiecie Williams Ridge na wschód od Płaskowyżu Kergueleńskiego, 76–86°E, 51–59°S.", de: "Meeresbodenrelief auf dem Williams Ridge östlich des Kerguelen-Plateaus, 76–86°E, 51–59°S.", fr: "Relief du fond marin sur la ride Williams Ridge, à l’est du plateau de Kerguelen, 76–86°E, 51–59°S." },
  },
  "ga-mh370-phase1-150m": {
    name: { en: "MH370 search area", pl: "Rejon poszukiwań MH370", de: "MH370-Suchgebiet", fr: "Zone de recherche du MH370" },
    desc: { en: "Sea-floor relief in the MH370 search area of the south-east Indian Ocean.", pl: "Rzeźba dna w rejonie poszukiwań MH370 w południowo-wschodniej części Oceanu Indyjskiego.", de: "Meeresbodenrelief im MH370-Suchgebiet im südöstlichen Indischen Ozean.", fr: "Relief du fond marin dans la zone de recherche du MH370, au sud-est de l'océan Indien." },
  },
  "swiobc-2017": {
    name: { en: "South-west Indian Ocean, swIOBC", pl: "Południowo-zachodni Ocean Indyjski, swIOBC", de: "Südwestlicher Indischer Ozean, swIOBC", fr: "Sud-ouest de l’océan Indien, swIOBC" },
    desc: { en: "Sea-floor relief in the south-west Indian Ocean, 20–45°E, 4–40°S.", pl: "Rzeźba dna w południowo-zachodniej części Oceanu Indyjskiego, 20–45°E, 4–40°S.", de: "Meeresbodenrelief im südwestlichen Indischen Ozean, 20–45°E, 4–40°S.", fr: "Relief du fond marin au sud-ouest de l'océan Indien, 20–45°E, 4–40°S." },
  },
  "noaa-crm-2023": {
    name: { en: "US coasts, NOAA relief models", pl: "Wybrzeża USA, modele NOAA", de: "US-Küsten, NOAA-Reliefmodelle", fr: "Côtes américaines, modèles NOAA" },
    desc: { en: "Sea-floor relief off the US Atlantic, Gulf and north-west Pacific coasts, Puerto Rico and Hawaii.", pl: "Rzeźba dna u wybrzeży USA: Atlantyk, Zatoka Meksykańska i północno-zachodni Pacyfik, oraz wokół Portoryko i Hawajów.", de: "Meeresbodenrelief vor den US-Küsten am Atlantik, am Golf und am nordwestlichen Pazifik sowie um Puerto Rico und Hawaii.", fr: "Relief du fond marin au large des côtes américaines (Atlantique, golfe du Mexique, nord-ouest du Pacifique), de Porto Rico et d’Hawaï." },
  },
  "noaa-crm-socal-v2": {
    name: { en: "Southern California", pl: "Południowa Kalifornia", de: "Südkalifornien", fr: "Sud de la Californie" },
    desc: { en: "Sea-floor relief off southern California, 31–37°N.", pl: "Rzeźba dna u wybrzeży południowej Kalifornii, 31–37°N.", de: "Meeresbodenrelief vor Südkalifornien, 31–37°N.", fr: "Relief du fond marin au large du sud de la Californie, 31–37°N." },
  },
  "usgs-atlantic-margin-2016": {
    name: { en: "US Atlantic margin, USGS", pl: "Atlantycki skłon USA, USGS", de: "US-Atlantikrand, USGS", fr: "Marge atlantique des États-Unis, USGS" },
    desc: { en: "Sea-floor relief on the US Atlantic margin, from Florida to Georges Bank.", pl: "Rzeźba dna na atlantyckim skłonie USA, od Florydy po Georges Bank.", de: "Meeresbodenrelief am US-Atlantikrand, von Florida bis zur Georges Bank.", fr: "Relief du fond marin sur la marge atlantique des États-Unis, de la Floride au banc de Georges." },
  },
  "boem-gom-deepwater": {
    name: { en: "Northern Gulf of Mexico, BOEM", pl: "Północna Zatoka Meksykańska, BOEM", de: "Nördlicher Golf von Mexiko, BOEM", fr: "Nord du golfe du Mexique, BOEM" },
    desc: { en: "Sea-floor relief in the deep northern Gulf of Mexico.", pl: "Rzeźba dna w głębokiej, północnej części Zatoki Meksykańskiej.", de: "Meeresbodenrelief im tiefen nördlichen Golf von Mexiko.", fr: "Relief du fond marin dans la partie nord profonde du golfe du Mexique." },
  },
  "shom-antilles-sud-100m": {
    name: { en: "Guadeloupe and Martinique", pl: "Gwadelupa i Martynika", de: "Guadeloupe und Martinique", fr: "Guadeloupe et Martinique" },
    desc: { en: "Sea-floor relief around Guadeloupe and Martinique.", pl: "Rzeźba dna wokół Gwadelupy i Martyniki.", de: "Meeresbodenrelief um Guadeloupe und Martinique.", fr: "Relief du fond marin autour de la Guadeloupe et de la Martinique." },
  },
  "shom-antilles-nord-100m": {
    name: { en: "Saint Martin and Saint Barthélemy", pl: "Saint-Martin i Saint-Barthélemy", de: "Saint-Martin und Saint-Barthélemy", fr: "Saint-Martin et Saint-Barthélemy" },
    desc: { en: "Sea-floor relief around Saint Martin and Saint Barthélemy.", pl: "Rzeźba dna wokół Saint-Martin i Saint-Barthélemy.", de: "Meeresbodenrelief um Saint-Martin und Saint-Barthélemy.", fr: "Relief du fond marin autour de Saint-Martin et Saint-Barthélemy." },
  },
  "shom-guyane-100m": {
    name: { en: "French Guiana", pl: "Gujana Francuska", de: "Französisch-Guayana", fr: "Guyane" },
    desc: { en: "Sea-floor relief off French Guiana.", pl: "Rzeźba dna u wybrzeży Gujany Francuskiej.", de: "Meeresbodenrelief vor Französisch-Guayana.", fr: "Relief du fond marin au large de la Guyane." },
  },
  "shom-reunion-100m": {
    name: { en: "Réunion", pl: "Reunion", de: "Réunion", fr: "La Réunion" },
    desc: { en: "Sea-floor relief around Réunion.", pl: "Rzeźba dna wokół Reunionu.", de: "Meeresbodenrelief um Réunion.", fr: "Relief du fond marin autour de La Réunion." },
  },
  "shom-mayotte-100m": {
    name: { en: "Mayotte", pl: "Majotta", de: "Mayotte", fr: "Mayotte" },
    desc: { en: "Sea-floor relief around Mayotte.", pl: "Rzeźba dna wokół Majotty.", de: "Meeresbodenrelief um Mayotte.", fr: "Relief du fond marin autour de Mayotte." },
  },
  "shom-tahiti-moorea-100m": {
    name: { en: "Tahiti and Moorea", pl: "Tahiti i Moorea", de: "Tahiti und Moorea", fr: "Tahiti et Moorea" },
    desc: { en: "Sea-floor relief around Tahiti and Moorea.", pl: "Rzeźba dna wokół Tahiti i Moorei.", de: "Meeresbodenrelief um Tahiti und Moorea.", fr: "Relief du fond marin autour de Tahiti et Moorea." },
  },
  "shom-clipperton-100m": {
    name: { en: "Clipperton Island", pl: "Wyspa Clipperton", de: "Clipperton-Insel", fr: "Île de Clipperton" },
    desc: { en: "Sea-floor relief around Clipperton Island.", pl: "Rzeźba dna wokół wyspy Clipperton.", de: "Meeresbodenrelief um die Clipperton-Insel.", fr: "Relief du fond marin autour de l'île de Clipperton." },
  },
  "shom-nouvelle-caledonie-100m": {
    name: { en: "New Caledonia", pl: "Nowa Kaledonia", de: "Neukaledonien", fr: "Nouvelle-Calédonie" },
    desc: { en: "Sea-floor relief around New Caledonia.", pl: "Rzeźba dna wokół Nowej Kaledonii.", de: "Meeresbodenrelief um Neukaledonien.", fr: "Relief du fond marin autour de la Nouvelle-Calédonie." },
  },
  "redsea-rift-2016": {
    name: { en: "Red Sea Rift", pl: "Ryft Morza Czerwonego", de: "Rift des Roten Meeres", fr: "Rift de la mer Rouge" },
    desc: { en: "Sea-floor relief in the Red Sea Rift.", pl: "Rzeźba dna w ryfcie Morza Czerwonego.", de: "Meeresbodenrelief im Rift des Roten Meeres.", fr: "Relief du fond marin dans le rift de la mer Rouge." },
  },
  "redsea-saudi-margin-2026": {
    name: { en: "Saudi margin of the Red Sea", pl: "Saudyjski skłon Morza Czerwonego", de: "Saudi-arabischer Rand des Roten Meeres", fr: "Marge saoudienne de la mer Rouge" },
    desc: { en: "Sea-floor relief on the Saudi Arabian margin of the Red Sea.", pl: "Rzeźba dna na saudyjskim skłonie Morza Czerwonego.", de: "Meeresbodenrelief am saudi-arabischen Rand des Roten Meeres.", fr: "Relief du fond marin sur la marge saoudienne de la mer Rouge." },
  },
  "hmrg-mhi-50m-v21": {
    name: { en: "Main Hawaiian Islands, HMRG", pl: "Główne Wyspy Hawajskie, HMRG", de: "Hawaii-Hauptinseln, HMRG", fr: "Principales îles d'Hawaï, HMRG" },
    desc: { en: "Sea-floor relief around the main Hawaiian Islands, 50 m grid.", pl: "Rzeźba dna wokół głównych Wysp Hawajskich, siatka 50 m.", de: "Meeresbodenrelief um die Hawaii-Hauptinseln, 50-m-Gitter.", fr: "Relief du fond marin autour des principales îles d'Hawaï, grille de 50 m." },
  },
  "bsh-dgm-50m": {
    name: { en: "German North Sea and Baltic Sea, BSH", pl: "Niemieckie wody Morza Północnego i Bałtyku, BSH", de: "Deutsche Nord- und Ostsee, BSH", fr: "Eaux allemandes de la mer du Nord et de la Baltique, BSH" },
    desc: { en: "Sea-floor relief in the German North Sea and Baltic Sea, 50 m grid.", pl: "Rzeźba dna w niemieckiej części Morza Północnego i Bałtyku, siatka 50 m.", de: "Meeresbodenrelief in der deutschen Nord- und Ostsee, 50-m-Gitter.", fr: "Relief du fond marin dans les eaux allemandes de la mer du Nord et de la Baltique, grille de 50 m." },
  },
  "dk-ddm-50m": {
    name: { en: "Danish waters, Denmark's Depth Model", pl: "Wody duńskie, Denmark's Depth Model", de: "Dänische Gewässer, Denmark's Depth Model", fr: "Eaux danoises, Denmark's Depth Model" },
    desc: { en: "Sea-floor relief in Danish waters, including the Kattegat, the Danish straits and the waters around Bornholm, 50 m grid.", pl: "Rzeźba dna na wodach duńskich, w tym w Kattegacie, cieśninach duńskich i wokół Bornholmu, siatka 50 m.", de: "Meeresbodenrelief in den dänischen Gewässern, darunter das Kattegat, die dänischen Meerengen und die Gewässer um Bornholm, 50-m-Gitter.", fr: "Relief du fond marin dans les eaux danoises, dont le Kattegat, les détroits danois et les eaux autour de Bornholm, grille de 50 m." },
  },
  "gmrt-4-5-1": {
    name: { en: "Ship surveys, GMRT", pl: "Pomiary ze statków, GMRT", de: "Schiffsvermessungen, GMRT", fr: "Levés de navires, GMRT" },
    desc: { en: "Sea-floor relief in four areas: the Mariana Trench region, the East Pacific Rise (8–14°N), the Mid-Atlantic Ridge (23–31°N) and the Juan de Fuca and Gorda ridges.", pl: "Rzeźba dna w czterech miejscach: okolice Rowu Mariańskiego, Wzniesienie Wschodniopacyficzne (8–14°N), Grzbiet Śródatlantycki (23–31°N) oraz grzbiety Juan de Fuca i Gorda.", de: "Meeresbodenrelief in vier Gebieten: Region des Marianengrabens, Ostpazifischer Rücken (8–14°N), Mittelatlantischer Rücken (23–31°N) sowie Juan-de-Fuca- und Gorda-Rücken.", fr: "Relief du fond marin dans quatre zones : la région de la fosse des Mariannes, la dorsale est-Pacifique (8–14°N), la dorsale médio-atlantique (23–31°N) et les dorsales Juan de Fuca et Gorda." },
  },
  "ccom-marianas-100m": {
    name: { en: "Mariana region, CCOM/JHC", pl: "Rejon Marianów, CCOM/JHC", de: "Marianen-Region, CCOM/JHC", fr: "Région des Mariannes, CCOM/JHC" },
    desc: { en: "Sea-floor relief of the Mariana region (100 m grid).", pl: "Rzeźba dna w rejonie Marianów (siatka 100 m).", de: "Meeresbodenrelief der Marianen-Region (100-m-Gitter).", fr: "Relief du fond marin de la région des Mariannes (grille de 100 m)." },
  },
  "bas-amundsen-50m": {
    name: { en: "Southern Amundsen Sea", pl: "Południowa część Morza Amundsena", de: "Südliche Amundsensee", fr: "Sud de la mer d’Amundsen" },
    desc: { en: "Sea-floor relief of the southern Amundsen Sea, Antarctica (50 m grid).", pl: "Rzeźba dna południowej części Morza Amundsena, Antarktyka (siatka 50 m).", de: "Meeresbodenrelief der südlichen Amundsensee, Antarktis (50-m-Gitter).", fr: "Relief du fond marin du sud de la mer d’Amundsen, Antarctique (grille de 50 m)." },
  },
  "bas-south-shetland-100m": {
    name: { en: "South Shetland Islands", pl: "Szetlandy Południowe", de: "Südliche Shetlandinseln", fr: "Îles Shetland du Sud" },
    desc: { en: "Sea-floor relief around the South Shetland Islands, Antarctica (grid of about 100 m).", pl: "Rzeźba dna wokół Szetlandów Południowych, Antarktyka (siatka ok. 100 m).", de: "Meeresbodenrelief um die Südlichen Shetlandinseln, Antarktis (Gitter von etwa 100 m).", fr: "Relief du fond marin autour des îles Shetland du Sud, Antarctique (grille d’environ 100 m)." },
  },
  "bas-anvers-palmer-30m": {
    name: { en: "Anvers-Hugo Trough and Palmer Deep", pl: "Rynna Anvers-Hugo i Palmer Deep", de: "Anvers-Hugo-Trog und Palmer Deep", fr: "Auge d’Anvers-Hugo et Palmer Deep" },
    desc: { en: "Sea-floor relief of the Anvers-Hugo Trough and Palmer Deep, west of the Antarctic Peninsula (30 m grid).", pl: "Rzeźba dna rynny Anvers-Hugo i głębi Palmer Deep, na zachód od Półwyspu Antarktycznego (siatka 30 m).", de: "Meeresbodenrelief des Anvers-Hugo-Trogs und des Palmer Deep westlich der Antarktischen Halbinsel (30-m-Gitter).", fr: "Relief du fond marin de l’auge d’Anvers-Hugo et du Palmer Deep, à l’ouest de la péninsule Antarctique (grille de 30 m)." },
  },
  "ccom-gulf-of-alaska-100m": {
    name: { en: "Gulf of Alaska, CCOM/JHC", pl: "Zatoka Alaska, CCOM/JHC", de: "Golf von Alaska, CCOM/JHC", fr: "Golfe d’Alaska, CCOM/JHC" },
    desc: { en: "Sea-floor relief of the Gulf of Alaska (100 m grid).", pl: "Rzeźba dna Zatoki Alaska (siatka 100 m).", de: "Meeresbodenrelief des Golfs von Alaska (100-m-Gitter).", fr: "Relief du fond marin du golfe d’Alaska (grille de 100 m)." },
  },
  "ccom-atlantic-margin-100m": {
    name: { en: "US Atlantic margin, CCOM/JHC", pl: "Atlantycki skłon USA, CCOM/JHC", de: "Atlantikrand der USA, CCOM/JHC", fr: "Marge atlantique des États-Unis, CCOM/JHC" },
    desc: { en: "Sea-floor relief of the US Atlantic margin (100 m grid).", pl: "Rzeźba dna atlantyckiego skłonu USA (siatka 100 m).", de: "Meeresbodenrelief des Atlantikrands der USA (100-m-Gitter).", fr: "Relief du fond marin de la marge atlantique des États-Unis (grille de 100 m)." },
  },
  "gulf-of-aqaba-30m": {
    name: { en: "Gulf of Aqaba", pl: "Zatoka Akaba", de: "Golf von Akaba", fr: "Golfe d’Aqaba" },
    desc: { en: "Sea-floor relief of the Gulf of Aqaba, Red Sea (30 m grid).", pl: "Rzeźba dna Zatoki Akaba, Morze Czerwone (siatka 30 m).", de: "Meeresbodenrelief des Golfs von Akaba, Rotes Meer (30-m-Gitter).", fr: "Relief du fond marin du golfe d’Aqaba, mer Rouge (grille de 30 m)." },
  },
  "so297-taltal": {
    name: { en: "Offshore Taltal, Chile", pl: "Okolice Taltal, Chile", de: "Vor Taltal, Chile", fr: "Au large de Taltal, Chili" },
    desc: { en: "Sea-floor relief offshore Taltal, northern Chile (56 m grid).", pl: "Rzeźba dna u wybrzeży Taltal, północne Chile (siatka 56 m).", de: "Meeresbodenrelief vor Taltal, Nordchile (56-m-Gitter).", fr: "Relief du fond marin au large de Taltal, nord du Chili (grille de 56 m)." },
  },
  "mgds-chile-fkt241011": {
    name: { en: "Canyons of the Chilean margin", pl: "Kaniony chilijskiego skłonu", de: "Canyons am chilenischen Kontinentalrand", fr: "Canyons de la marge chilienne" },
    desc: { en: "Sea-floor relief of canyons and the slope off central Chile (8 grids of 10–50 m).", pl: "Rzeźba dna kanionów i skłonu u wybrzeży środkowego Chile (8 siatek 10–50 m).", de: "Meeresbodenrelief der Canyons und des Hangs vor Mittelchile (8 Gitter mit 10–50 m).", fr: "Relief du fond marin des canyons et de la pente au large du Chili central (8 grilles de 10 à 50 m)." },
  },
  "ga-perth-30m": {
    name: { en: "Perth region, Australia", pl: "Rejon Perth, Australia", de: "Region Perth, Australien", fr: "Région de Perth, Australie" },
    desc: { en: "Sea-floor relief off Perth, Western Australia (30 m grid).", pl: "Rzeźba dna u wybrzeży Perth, Australia Zachodnia (siatka 30 m).", de: "Meeresbodenrelief vor Perth, Westaustralien (30-m-Gitter).", fr: "Relief du fond marin au large de Perth, Australie-Occidentale (grille de 30 m)." },
  },
  "ga-australia-50m": {
    name: { en: "Eastern Australia, 4 areas", pl: "Wschodnia Australia, 4 obszary", de: "Ostaustralien, 4 Gebiete", fr: "Est de l’Australie, 4 zones" },
    desc: { en: "Sea-floor relief in four areas off eastern Australia: Bass Canyon, east Tasmania, the Great Barrier Reef slope off Cairns and Lord Howe Rise (50 m grid).", pl: "Rzeźba dna w czterech obszarach na wschód od Australii: kanion Bassa, wschodnia Tasmania, skłon Wielkiej Rafy Koralowej koło Cairns i grzbiet Lord Howe (siatka 50 m).", de: "Meeresbodenrelief in vier Gebieten vor Ostaustralien: Bass Canyon, Osttasmanien, der Hang des Great Barrier Reef vor Cairns und die Lord-Howe-Schwelle (50-m-Gitter).", fr: "Relief du fond marin dans quatre zones à l’est de l’Australie : canyon de Bass, est de la Tasmanie, pente de la Grande Barrière de corail au large de Cairns et ride de Lord Howe (grille de 50 m)." },
  },
  "ga-torres-strait-30m": {
    name: { en: "Torres Strait", pl: "Cieśnina Torresa", de: "Torres-Straße", fr: "Détroit de Torres" },
    desc: { en: "Sea-floor relief of the Torres Strait, between Australia and New Guinea (30 m grid).", pl: "Rzeźba dna Cieśniny Torresa, między Australią a Nową Gwineą (siatka 30 m).", de: "Meeresbodenrelief der Torres-Straße zwischen Australien und Neuguinea (30-m-Gitter).", fr: "Relief du fond marin du détroit de Torres, entre l’Australie et la Nouvelle-Guinée (grille de 30 m)." },
  },
  "nrcan-west-coast-10m": {
    name: { en: "Pacific coast of Canada", pl: "Pacyficzne wybrzeże Kanady", de: "Pazifikküste Kanadas", fr: "Côte pacifique du Canada" },
    desc: { en: "Sea-floor relief off the Pacific coast of Canada (10 m grid, averaged to 40 m).", pl: "Rzeźba dna u pacyficznych wybrzeży Kanady (siatka 10 m, uśredniona do 40 m).", de: "Meeresbodenrelief vor der Pazifikküste Kanadas (10-m-Gitter, auf 40 m gemittelt).", fr: "Relief du fond marin au large de la côte pacifique du Canada (grille de 10 m, moyennée à 40 m)." },
  },
  "faroe-depth-model-50m": {
    name: { en: "Faroe Islands, coastal belt", pl: "Wyspy Owcze, pas przybrzeżny", de: "Färöer, Küstengürtel", fr: "Îles Féroé, bande côtière" },
    desc: { en: "Sea-floor relief of the coastal belt and fjords of the Faroe Islands (50 m grid).", pl: "Rzeźba dna pasa przybrzeżnego i fiordów Wysp Owczych (siatka 50 m).", de: "Meeresbodenrelief des Küstengürtels und der Fjorde der Färöer (50-m-Gitter).", fr: "Relief du fond marin de la bande côtière et des fjords des îles Féroé (grille de 50 m)." },
  },
  "npi-s100-svalbard": {
    name: { en: "Rivers of Svalbard", pl: "Rzeki Svalbardu", de: "Flüsse Spitzbergens", fr: "Cours d’eau du Svalbard" },
    desc: { en: "Rivers of Svalbard in the Arctic rivers layer. Optional layer, switched off by default.", pl: "Rzeki Svalbardu w warstwie rzek Arktyki. Warstwa opcjonalna, domyślnie wyłączona.", de: "Flüsse Spitzbergens in der Ebene der arktischen Flüsse. Optionale Ebene, standardmäßig ausgeschaltet.", fr: "Cours d’eau du Svalbard dans la couche des fleuves de l’Arctique. Couche facultative, désactivée par défaut." },
  },
};
