/** Names and descriptions of the sea-floor relief regions (and the Arctic rivers by map source) on the /map-sources globe. Region id = source id. */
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
    name: { en: "Australian waters, survey areas", pl: "Wody Australii, obszary pomiarowe", de: "Australische Gewässer, Vermessungsgebiete", fr: "Eaux australiennes, zones de levé" },
    desc: { en: "Sea-floor relief in compact survey areas in all Australian waters (50 m grid).", pl: "Rzeźba dna w zwartych obszarach pomiarowych na wszystkich wodach Australii (siatka 50 m).", de: "Meeresbodenrelief in zusammenhängenden Vermessungsgebieten in allen australischen Gewässern (50-m-Gitter).", fr: "Relief du fond marin dans des zones de levé compactes, dans toutes les eaux australiennes (grille de 50 m)." },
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
  "emodnet-hr-bari": {
    name: { en: "Bari Canyon, southern Adriatic", pl: "Kanion Bari, południowy Adriatyk", de: "Bari-Canyon, südliche Adria", fr: "Canyon de Bari, sud de l’Adriatique" },
    desc: { en: "Sea-floor relief: Bari Canyon, southern Adriatic (about 29–58 m grid).", pl: "Rzeźba dna: Kanion Bari, południowy Adriatyk (siatka ok. 29–58 m).", de: "Meeresbodenrelief: Bari-Canyon, südliche Adria (ca. 29–58-m-Gitter).", fr: "Relief du fond marin : Canyon de Bari, sud de l’Adriatique (grille d’environ 29–58 m)." },
  },
  "emodnet-hr-sardinia": {
    name: { en: "West of Sardinia", pl: "Na zachód od Sardynii", de: "Westlich von Sardinien", fr: "Ouest de la Sardaigne" },
    desc: { en: "Sea-floor relief: west of Sardinia (about 29–58 m grid).", pl: "Rzeźba dna: na zachód od Sardynii (siatka ok. 29–58 m).", de: "Meeresbodenrelief: westlich von Sardinien (ca. 29–58-m-Gitter).", fr: "Relief du fond marin : Ouest de la Sardaigne (grille d’environ 29–58 m)." },
  },
  "emodnet-hr-geomargen2": {
    name: { en: "South-east of Sardinia, GEOMARGEN2", pl: "Na południowy wschód od Sardynii, GEOMARGEN2", de: "Südöstlich von Sardinien, GEOMARGEN2", fr: "Sud-est de la Sardaigne, GEOMARGEN2" },
    desc: { en: "Sea-floor relief: south-east of Sardinia, GEOMARGEN2 (about 29–58 m grid).", pl: "Rzeźba dna: na południowy wschód od Sardynii, GEOMARGEN2 (siatka ok. 29–58 m).", de: "Meeresbodenrelief: südöstlich von Sardinien, GEOMARGEN2 (ca. 29–58-m-Gitter).", fr: "Relief du fond marin : Sud-est de la Sardaigne, GEOMARGEN2 (grille d’environ 29–58 m)." },
  },
  "emodnet-hr-lions": {
    name: { en: "Canyons of the Gulf of Lion", pl: "Kaniony Zatoki Lwiej", de: "Canyons im Golfe du Lion", fr: "Canyons du golfe du Lion" },
    desc: { en: "Sea-floor relief: canyons of the Gulf of Lion (about 29–58 m grid).", pl: "Rzeźba dna: Kaniony Zatoki Lwiej (siatka ok. 29–58 m).", de: "Meeresbodenrelief: Canyons im Golfe du Lion (ca. 29–58-m-Gitter).", fr: "Relief du fond marin : Canyons du golfe du Lion (grille d’environ 29–58 m)." },
  },
  "mgds-naples": {
    name: { en: "Gulfs of Naples and Pozzuoli, Amalfi coast", pl: "Zatoki Neapolitańska i Pozzuoli, wybrzeże Amalfi", de: "Golf von Neapel und Pozzuoli, Amalfiküste", fr: "Golfes de Naples et de Pouzzoles, côte amalfitaine" },
    desc: { en: "Sea-floor relief: Gulfs of Naples and Pozzuoli, Amalfi coast.", pl: "Rzeźba dna: Zatoki Neapolitańska i Pozzuoli, wybrzeże Amalfi.", de: "Meeresbodenrelief: Golf von Neapel und Pozzuoli, Amalfiküste.", fr: "Relief du fond marin : Golfes de Naples et de Pouzzoles, côte amalfitaine." },
  },
  "usgs-samoa-basin": {
    name: { en: "Samoa Basin", pl: "Basen Samoa", de: "Samoa-Becken", fr: "Bassin des Samoa" },
    desc: { en: "Sea-floor relief: Samoa Basin (50 m grid).", pl: "Rzeźba dna: Basen Samoa (siatka 50 m).", de: "Meeresbodenrelief: Samoa-Becken (50-m-Gitter).", fr: "Relief du fond marin : Bassin des Samoa (grille de 50 m)." },
  },
  "seanoe-swir": {
    name: { en: "Southwest Indian Ridge", pl: "Grzbiet Południowo-Zachodnioindyjski", de: "Südwestindischer Rücken", fr: "Dorsale sud-ouest indienne" },
    desc: { en: "Sea-floor relief: Southwest Indian Ridge (150 m grid).", pl: "Rzeźba dna: Grzbiet Południowo-Zachodnioindyjski (siatka 150 m).", de: "Meeresbodenrelief: Südwestindischer Rücken (150-m-Gitter).", fr: "Relief du fond marin : Dorsale sud-ouest indienne (grille de 150 m)." },
  },
  "niwa-fiordland": {
    name: { en: "Fiordland, New Zealand", pl: "Fiordland, Nowa Zelandia", de: "Fiordland, Neuseeland", fr: "Fiordland, Nouvelle-Zélande" },
    desc: { en: "Sea-floor relief: Fiordland, New Zealand (25 m grid).", pl: "Rzeźba dna: Fiordland, Nowa Zelandia (siatka 25 m).", de: "Meeresbodenrelief: Fiordland, Neuseeland (25-m-Gitter).", fr: "Relief du fond marin : Fiordland, Nouvelle-Zélande (grille de 25 m)." },
  },
  "niwa-cook-strait": {
    name: { en: "Cook Strait, New Zealand", pl: "Cieśnina Cooka, Nowa Zelandia", de: "Cookstraße, Neuseeland", fr: "Détroit de Cook, Nouvelle-Zélande" },
    desc: { en: "Sea-floor relief: Cook Strait, New Zealand (25 m grid).", pl: "Rzeźba dna: Cieśnina Cooka, Nowa Zelandia (siatka 25 m).", de: "Meeresbodenrelief: Cookstraße, Neuseeland (25-m-Gitter).", fr: "Relief du fond marin : Détroit de Cook, Nouvelle-Zélande (grille de 25 m)." },
  },
  "pangaea-north-chile": {
    name: { en: "Continental slope of northern Chile", pl: "Skłon kontynentalny północnego Chile", de: "Kontinentalhang vor Nordchile", fr: "Pente continentale du nord du Chili" },
    desc: { en: "Sea-floor relief: Continental slope of northern Chile.", pl: "Rzeźba dna: Skłon kontynentalny północnego Chile.", de: "Meeresbodenrelief: Kontinentalhang vor Nordchile.", fr: "Relief du fond marin : Pente continentale du nord du Chili." },
  },
  "nl-caribbean-north": {
    name: { en: "Caribbean Netherlands, north", pl: "Karaiby Niderlandzkie, północ", de: "Karibische Niederlande, Norden", fr: "Pays-Bas caribéens, nord" },
    desc: { en: "Sea-floor relief: Caribbean Netherlands, north.", pl: "Rzeźba dna: Karaiby Niderlandzkie, północ.", de: "Meeresbodenrelief: Karibische Niederlande, Norden.", fr: "Relief du fond marin : Pays-Bas caribéens, nord." },
  },
  "nl-caribbean-south": {
    name: { en: "Caribbean Netherlands, south", pl: "Karaiby Niderlandzkie, południe", de: "Karibische Niederlande, Süden", fr: "Pays-Bas caribéens, sud" },
    desc: { en: "Sea-floor relief: Caribbean Netherlands, south.", pl: "Rzeźba dna: Karaiby Niderlandzkie, południe.", de: "Meeresbodenrelief: Karibische Niederlande, Süden.", fr: "Relief du fond marin : Pays-Bas caribéens, sud." },
  },
  "csiro-in2023-v01": {
    name: { en: "CSIRO voyage IN2023_V01, southern Indian Ocean", pl: "Rejs CSIRO IN2023_V01, południowy Ocean Indyjski", de: "CSIRO-Fahrt IN2023_V01, südlicher Indischer Ozean", fr: "Campagne CSIRO IN2023_V01, sud de l’océan Indien" },
    desc: { en: "Sea-floor relief: CSIRO voyage IN2023_V01, southern Indian Ocean (128 m grid).", pl: "Rzeźba dna: Rejs CSIRO IN2023_V01, południowy Ocean Indyjski (siatka 128 m).", de: "Meeresbodenrelief: CSIRO-Fahrt IN2023_V01, südlicher Indischer Ozean (128-m-Gitter).", fr: "Relief du fond marin : Campagne CSIRO IN2023_V01, sud de l’océan Indien (grille de 128 m)." },
  },
  "csiro-in2016-v03": {
    name: { en: "CSIRO voyage IN2016_V03, south-west Pacific", pl: "Rejs CSIRO IN2016_V03, południowo-zachodni Pacyfik", de: "CSIRO-Fahrt IN2016_V03, Südwestpazifik", fr: "Campagne CSIRO IN2016_V03, sud-ouest du Pacifique" },
    desc: { en: "Sea-floor relief: CSIRO voyage IN2016_V03, south-west Pacific (128 m grid).", pl: "Rzeźba dna: Rejs CSIRO IN2016_V03, południowo-zachodni Pacyfik (siatka 128 m).", de: "Meeresbodenrelief: CSIRO-Fahrt IN2016_V03, Südwestpazifik (128-m-Gitter).", fr: "Relief du fond marin : Campagne CSIRO IN2016_V03, sud-ouest du Pacifique (grille de 128 m)." },
  },
  "csiro-in2024-v01": {
    name: { en: "CSIRO voyage IN2024_V01, south of Australia", pl: "Rejs CSIRO IN2024_V01, na południe od Australii", de: "CSIRO-Fahrt IN2024_V01, südlich von Australien", fr: "Campagne CSIRO IN2024_V01, au sud de l’Australie" },
    desc: { en: "Sea-floor relief: CSIRO voyage IN2024_V01, south of Australia (128 m grid).", pl: "Rzeźba dna: Rejs CSIRO IN2024_V01, na południe od Australii (siatka 128 m).", de: "Meeresbodenrelief: CSIRO-Fahrt IN2024_V01, südlich von Australien (128-m-Gitter).", fr: "Relief du fond marin : Campagne CSIRO IN2024_V01, au sud de l’Australie (grille de 128 m)." },
  },
  "seanoe-gulf-of-aden": {
    name: { en: "Eastern Gulf of Aden", pl: "Wschodnia Zatoka Adeńska", de: "Östlicher Golf von Aden", fr: "Est du golfe d’Aden" },
    desc: { en: "Sea-floor relief: Eastern Gulf of Aden (80–200 m grid). Non-commercial use only (CC BY-NC 4.0).", pl: "Rzeźba dna: Wschodnia Zatoka Adeńska (siatka 80–200 m). Tylko do użytku niekomercyjnego (CC BY-NC 4.0).", de: "Meeresbodenrelief: Östlicher Golf von Aden (80–200-m-Gitter). Nur für nicht-kommerzielle Nutzung (CC BY-NC 4.0).", fr: "Relief du fond marin : Est du golfe d’Aden (grille de 80–200 m). Utilisation non commerciale uniquement (CC BY-NC 4.0)." },
  },
  "seanoe-lesser-antilles": {
    name: { en: "Lesser Antilles subduction zone", pl: "Strefa subdukcji Małych Antyli", de: "Subduktionszone der Kleinen Antillen", fr: "Zone de subduction des Petites Antilles" },
    desc: { en: "Sea-floor relief: Lesser Antilles subduction zone (100 m grid). Non-commercial use only (CC BY-NC 4.0).", pl: "Rzeźba dna: Strefa subdukcji Małych Antyli (siatka 100 m). Tylko do użytku niekomercyjnego (CC BY-NC 4.0).", de: "Meeresbodenrelief: Subduktionszone der Kleinen Antillen (100-m-Gitter). Nur für nicht-kommerzielle Nutzung (CC BY-NC 4.0).", fr: "Relief du fond marin : Zone de subduction des Petites Antilles (grille de 100 m). Utilisation non commerciale uniquement (CC BY-NC 4.0)." },
  },
  "niwa-wairarapa": {
    name: { en: "Southern Hikurangi margin, New Zealand", pl: "Południowy skłon Hikurangi, Nowa Zelandia", de: "Südlicher Hikurangi-Kontinentalrand, Neuseeland", fr: "Marge sud d’Hikurangi, Nouvelle-Zélande" },
    desc: { en: "Sea-floor relief: Southern Hikurangi margin, New Zealand (25–50 m grid). Non-commercial use only (CC BY-NC 4.0).", pl: "Rzeźba dna: Południowy skłon Hikurangi, Nowa Zelandia (siatka 25–50 m). Tylko do użytku niekomercyjnego (CC BY-NC 4.0).", de: "Meeresbodenrelief: Südlicher Hikurangi-Kontinentalrand, Neuseeland (25–50-m-Gitter). Nur für nicht-kommerzielle Nutzung (CC BY-NC 4.0).", fr: "Relief du fond marin : Marge sud d’Hikurangi, Nouvelle-Zélande (grille de 25–50 m). Utilisation non commerciale uniquement (CC BY-NC 4.0)." },
  },
  "pangaea-m126": {
    name: { en: "Mid-Atlantic Ridge, cruise METEOR M126", pl: "Grzbiet Śródatlantycki, rejs METEOR M126", de: "Mittelatlantischer Rücken, METEOR-Fahrt M126", fr: "Dorsale médio-atlantique, campagne METEOR M126" },
    desc: { en: "Sea-floor relief: Mid-Atlantic Ridge, cruise METEOR M126.", pl: "Rzeźba dna: Grzbiet Śródatlantycki, rejs METEOR M126.", de: "Meeresbodenrelief: Mittelatlantischer Rücken, METEOR-Fahrt M126.", fr: "Relief du fond marin : Dorsale médio-atlantique, campagne METEOR M126." },
  },
  "pangaea-m155": {
    name: { en: "Off Cape Verde, cruise METEOR M155", pl: "Okolice Wysp Zielonego Przylądka, rejs METEOR M155", de: "Vor Kap Verde, METEOR-Fahrt M155", fr: "Au large du Cap-Vert, campagne METEOR M155" },
    desc: { en: "Sea-floor relief: off Cape Verde, cruise METEOR M155.", pl: "Rzeźba dna: okolice Wysp Zielonego Przylądka, rejs METEOR M155.", de: "Meeresbodenrelief: Vor Kap Verde, METEOR-Fahrt M155.", fr: "Relief du fond marin : Au large du Cap-Vert, campagne METEOR M155." },
  },
  "pangaea-azores": {
    name: { en: "Azores Plateau, METEOR cruises", pl: "Płaskowyż Azorski, rejsy METEOR", de: "Azoren-Plateau, METEOR-Fahrten", fr: "Plateau des Açores, campagnes METEOR" },
    desc: { en: "Sea-floor relief: Azores Plateau, METEOR cruises.", pl: "Rzeźba dna: Płaskowyż Azorski, rejsy METEOR.", de: "Meeresbodenrelief: Azoren-Plateau, METEOR-Fahrten.", fr: "Relief du fond marin : Plateau des Açores, campagnes METEOR." },
  },
  "zenodo-romanian-shelf": {
    name: { en: "Romanian Black Sea shelf", pl: "Rumuński szelf Morza Czarnego", de: "Rumänischer Schwarzmeerschelf", fr: "Plateau continental roumain, mer Noire" },
    desc: { en: "Sea-floor relief: Romanian Black Sea shelf (25 m grid).", pl: "Rzeźba dna: Rumuński szelf Morza Czarnego (siatka 25 m).", de: "Meeresbodenrelief: Rumänischer Schwarzmeerschelf (25-m-Gitter).", fr: "Relief du fond marin : Plateau continental roumain, mer Noire (grille de 25 m)." },
  },
  "zenodo-mabahiss-deep": {
    name: { en: "Mabahiss Deep, northern Red Sea", pl: "Głębia Mabahiss, północne Morze Czerwone", de: "Mabahiss-Tief, nördliches Rotes Meer", fr: "Fosse Mabahiss, nord de la mer Rouge" },
    desc: { en: "Sea-floor relief: Mabahiss Deep, northern Red Sea.", pl: "Rzeźba dna: Głębia Mabahiss, północne Morze Czerwone.", de: "Meeresbodenrelief: Mabahiss-Tief, nördliches Rotes Meer.", fr: "Relief du fond marin : Fosse Mabahiss, nord de la mer Rouge." },
  },
  "zenodo-tiran": {
    name: { en: "Straits of Tiran", pl: "Cieśnina Tirańska", de: "Straße von Tiran", fr: "Détroit de Tiran" },
    desc: { en: "Sea-floor relief: Straits of Tiran (10 m grid).", pl: "Rzeźba dna: Cieśnina Tirańska (siatka 10 m).", de: "Meeresbodenrelief: Straße von Tiran (10-m-Gitter).", fr: "Relief du fond marin : Détroit de Tiran (grille de 10 m)." },
  },
  "figshare-gulf-of-papua": {
    name: { en: "Gulf of Papua", pl: "Zatoka Papua", de: "Golf von Papua", fr: "Golfe de Papouasie" },
    desc: { en: "Sea-floor relief: Gulf of Papua (100 m grid).", pl: "Rzeźba dna: Zatoka Papua (siatka 100 m).", de: "Meeresbodenrelief: Golf von Papua (100-m-Gitter).", fr: "Relief du fond marin : Golfe de Papouasie (grille de 100 m)." },
  },
  "mgds-west-greenland": {
    name: { en: "West Greenland margin", pl: "Skłon zachodniej Grenlandii", de: "Kontinentalrand Westgrönlands", fr: "Marge ouest du Groenland" },
    desc: { en: "Sea-floor relief: West Greenland margin.", pl: "Rzeźba dna: Skłon zachodniej Grenlandii.", de: "Meeresbodenrelief: Kontinentalrand Westgrönlands.", fr: "Relief du fond marin : Marge ouest du Groenland." },
  },
  "mgds-haida-gwaii": {
    name: { en: "Tuzo Wilson Seamounts and south-west Haida Gwaii", pl: "Góry podwodne Tuzo Wilson i południowo-zachodnie Haida Gwaii", de: "Tuzo-Wilson-Seamounts und südwestliches Haida Gwaii", fr: "Monts sous-marins Tuzo Wilson et sud-ouest de Haida Gwaii" },
    desc: { en: "Sea-floor relief: Tuzo Wilson Seamounts and south-west Haida Gwaii.", pl: "Rzeźba dna: Góry podwodne Tuzo Wilson i południowo-zachodnie Haida Gwaii.", de: "Meeresbodenrelief: Tuzo-Wilson-Seamounts und südwestliches Haida Gwaii.", fr: "Relief du fond marin : Monts sous-marins Tuzo Wilson et sud-ouest de Haida Gwaii." },
  },
  "ga-wallaby-zenith": {
    name: { en: "Wallaby-Zenith Fracture Zone", pl: "Strefa rozłamowa Wallaby-Zenith", de: "Wallaby-Zenith-Bruchzone", fr: "Zone de fracture Wallaby-Zenith" },
    desc: { en: "Sea-floor relief: Wallaby-Zenith Fracture Zone (100 m grid).", pl: "Rzeźba dna: Strefa rozłamowa Wallaby-Zenith (siatka 100 m).", de: "Meeresbodenrelief: Wallaby-Zenith-Bruchzone (100-m-Gitter).", fr: "Relief du fond marin : Zone de fracture Wallaby-Zenith (grille de 100 m)." },
  },
  "ga-rowley-shelf": {
    name: { en: "Rowley Shelf, from 3D seismic data", pl: "Szelf Rowley, z danych sejsmicznych 3D", de: "Rowley-Schelf, aus 3D-Seismik", fr: "Plateau de Rowley, d’après la sismique 3D" },
    desc: { en: "Sea-floor relief: Rowley Shelf, from 3D seismic data (30 m grid).", pl: "Rzeźba dna: Szelf Rowley, z danych sejsmicznych 3D (siatka 30 m).", de: "Meeresbodenrelief: Rowley-Schelf, aus 3D-Seismik (30-m-Gitter).", fr: "Relief du fond marin : Plateau de Rowley, d’après la sismique 3D (grille de 30 m)." },
  },
  "ga-southwest-margins": {
    name: { en: "South-west margins of Australia, from 3D seismic data", pl: "Południowo-zachodnie skłony Australii, z danych sejsmicznych 3D", de: "Südwestliche Kontinentalränder Australiens, aus 3D-Seismik", fr: "Marges sud-ouest de l’Australie, d’après la sismique 3D" },
    desc: { en: "Sea-floor relief: South-west margins of Australia, from 3D seismic data (30 m grid).", pl: "Rzeźba dna: Południowo-zachodnie skłony Australii, z danych sejsmicznych 3D (siatka 30 m).", de: "Meeresbodenrelief: Südwestliche Kontinentalränder Australiens, aus 3D-Seismik (30-m-Gitter).", fr: "Relief du fond marin : Marges sud-ouest de l’Australie, d’après la sismique 3D (grille de 30 m)." },
  },
  "ifremer-new-caledonia": {
    name: { en: "New Caledonia, Natural Park of the Coral Sea", pl: "Nowa Kaledonia, Park Naturalny Morza Koralowego", de: "Neukaledonien, Naturpark Korallenmeer", fr: "Nouvelle-Calédonie, Parc naturel de la mer de Corail" },
    desc: { en: "Sea-floor relief: New Caledonia, Natural Park of the Coral Sea (100 m grid).", pl: "Rzeźba dna: Nowa Kaledonia, Park Naturalny Morza Koralowego (siatka 100 m).", de: "Meeresbodenrelief: Neukaledonien, Naturpark Korallenmeer (100-m-Gitter).", fr: "Relief du fond marin : Nouvelle-Calédonie, Parc naturel de la mer de Corail (grille de 100 m)." },
  },
  "ifremer-saint-paul-amsterdam": {
    name: { en: "Saint-Paul and Amsterdam, Indian Ocean", pl: "Saint-Paul i Amsterdam, Ocean Indyjski", de: "Saint-Paul und Amsterdam, Indischer Ozean", fr: "Saint-Paul et Amsterdam, océan Indien" },
    desc: { en: "Sea-floor relief: Saint-Paul and Amsterdam, Indian Ocean (about 1/16 arc-minute, 115 m grid).", pl: "Rzeźba dna: Saint-Paul i Amsterdam, Ocean Indyjski (siatka ok. 1/16 arc-minute, 115 m).", de: "Meeresbodenrelief: Saint-Paul und Amsterdam, Indischer Ozean (ca. 1/16 arc-minute, 115-m-Gitter).", fr: "Relief du fond marin : Saint-Paul et Amsterdam, océan Indien (grille d’environ 1/16 arc-minute, 115 m)." },
  },
  "ih-seamap2030-portugal": {
    name: { en: "Portugal, Azores and Madeira", pl: "Portugalia, Azory i Madera", de: "Portugal, Azoren und Madeira", fr: "Portugal, Açores et Madère" },
    desc: { en: "Sea-floor relief: Portugal, the Azores and Madeira (32–128 m grid, by depth; depths of 50–2000 m). Non-commercial use only.", pl: "Rzeźba dna: Portugalia, Azory i Madera (siatka 32–128 m, zależnie od głębokości; głębokości 50–2000 m). Tylko do użytku niekomercyjnego.", de: "Meeresbodenrelief: Portugal, Azoren und Madeira (32–128-m-Gitter, je nach Tiefe; Tiefen von 50–2000 m). Nur für nicht-kommerzielle Nutzung.", fr: "Relief du fond marin : Portugal, Açores et Madère (grille de 32–128 m selon la profondeur ; profondeurs de 50–2000 m). Utilisation non commerciale uniquement." },
  },
  "ih-gridmar-cape-verde": {
    name: { en: "Cape Verde", pl: "Zielony Przylądek", de: "Kap Verde", fr: "Cap-Vert" },
    desc: { en: "Sea-floor relief: Cape Verde (32–128 m grid, by depth; depths of 50–2000 m). Non-commercial use only.", pl: "Rzeźba dna: Zielony Przylądek (siatka 32–128 m, zależnie od głębokości; głębokości 50–2000 m). Tylko do użytku niekomercyjnego.", de: "Meeresbodenrelief: Kap Verde (32–128-m-Gitter, je nach Tiefe; Tiefen von 50–2000 m). Nur für nicht-kommerzielle Nutzung.", fr: "Relief du fond marin : Cap-Vert (grille de 32–128 m selon la profondeur ; profondeurs de 50–2000 m). Utilisation non commerciale uniquement." },
  },
  "cstb-japan-nw-pacific": {
    name: { en: "Japan and the Northwest Pacific", pl: "Japonia i północno-zachodni Pacyfik", de: "Japan und der Nordwestpazifik", fr: "Japon et Pacifique nord-ouest" },
    desc: { en: "Sea-floor relief: Japan and the Northwest Pacific, from ship tracks (about 93 m grid). Non-commercial use only. Not for navigation.", pl: "Rzeźba dna: Japonia i północno-zachodni Pacyfik, z pomiarów wzdłuż tras statków (siatka ok. 93 m). Tylko do użytku niekomercyjnego. Nie do nawigacji.", de: "Meeresbodenrelief: Japan und der Nordwestpazifik, aus Schiffsvermessungen (ca. 93-m-Gitter). Nur für nicht-kommerzielle Nutzung. Nicht für die Navigation.", fr: "Relief du fond marin : Japon et Pacifique nord-ouest, d’après des levés de navires (grille d’environ 93 m). Utilisation non commerciale uniquement. Ne pas utiliser pour la navigation." },
  },
  "sanbi-south-africa": {
    name: { en: "South Africa, detailed surveys", pl: "Republika Południowej Afryki, szczegółowe pomiary", de: "Südafrika, detaillierte Vermessungen", fr: "Afrique du Sud, levés détaillés" },
    desc: { en: "Sea-floor relief: South Africa, areas of detailed surveys (100 m grid). Non-commercial use only. Not for navigation.", pl: "Rzeźba dna: Republika Południowej Afryki, obszary szczegółowych pomiarów (siatka 100 m). Tylko do użytku niekomercyjnego. Nie do nawigacji.", de: "Meeresbodenrelief: Südafrika, Gebiete mit detaillierten Vermessungen (100-m-Gitter). Nur für nicht-kommerzielle Nutzung. Nicht für die Navigation.", fr: "Relief du fond marin : Afrique du Sud, zones de levés détaillés (grille de 100 m). Utilisation non commerciale uniquement. Ne pas utiliser pour la navigation." },
  },
  "npi-s100-svalbard": {
    name: { en: "Rivers of Svalbard", pl: "Rzeki Svalbardu", de: "Flüsse Spitzbergens", fr: "Cours d’eau du Svalbard" },
    desc: { en: "Rivers of Svalbard in the Arctic rivers layer. Optional layer; it can be switched off in the map menu.", pl: "Rzeki Svalbardu w warstwie rzek Arktyki. Warstwa opcjonalna; można ją wyłączyć w menu mapy.", de: "Flüsse Spitzbergens in der Ebene der arktischen Flüsse. Optionale Ebene; sie lässt sich im Kartenmenü ausschalten.", fr: "Cours d’eau du Svalbard dans la couche des fleuves de l’Arctique. Couche facultative ; elle peut être désactivée dans le menu de la carte." },
  },
  "geus-g250-rivers": {
    name: { en: "Rivers of Greenland", pl: "Rzeki Grenlandii", de: "Flüsse Grönlands", fr: "Cours d’eau du Groenland" },
    desc: { en: "Rivers of Greenland in the Arctic rivers layer. Optional layer; it can be switched off in the map menu.", pl: "Rzeki Grenlandii w warstwie rzek Arktyki. Warstwa opcjonalna; można ją wyłączyć w menu mapy.", de: "Flüsse Grönlands in der Ebene der arktischen Flüsse. Optionale Ebene; sie lässt sich im Kartenmenü ausschalten.", fr: "Cours d’eau du Groenland dans la couche des fleuves de l’Arctique. Couche facultative ; elle peut être désactivée dans le menu de la carte." },
  },
  "canvec-hydro-50k": {
    name: { en: "Rivers of the Canadian Arctic islands", pl: "Rzeki wysp arktycznej Kanady", de: "Flüsse der arktischen Inseln Kanadas", fr: "Cours d’eau des îles arctiques du Canada" },
    desc: { en: "Rivers of the Canadian Arctic islands in the Arctic rivers layer. Optional layer; it can be switched off in the map menu.", pl: "Rzeki wysp arktycznej Kanady w warstwie rzek Arktyki. Warstwa opcjonalna; można ją wyłączyć w menu mapy.", de: "Flüsse der arktischen Inseln Kanadas in der Ebene der arktischen Flüsse. Optionale Ebene; sie lässt sich im Kartenmenü ausschalten.", fr: "Cours d’eau des îles arctiques du Canada dans la couche des fleuves de l’Arctique. Couche facultative ; elle peut être désactivée dans le menu de la carte." },
  },
};
