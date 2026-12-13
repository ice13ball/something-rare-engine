/** UI strings and region names/descriptions of the /map-sources globe (en/pl/de/fr). */
export type L = "en" | "pl" | "de" | "fr";
type Tr = Record<L, string>;

export const KINDS = ["depth", "land", "imagery"] as const;
export type Kind = (typeof KINDS)[number];

import data from "../../content/basemapSources.json";
import { RELIEF_REGION_TEXT } from "./reliefRegionText";

const J = data.ui as unknown as Record<L, Record<string, string>>;
const fromJson = (k: string): Tr => ({ en: J.en[k], pl: J.pl[k], de: J.de[k], fr: J.fr[k] });

/** heading, intro and noWebgl live in basemapSources.json so the server-rendered page shares them. */
export const GLOBE_UI: Record<string, Tr> = {
  heading: fromJson("globeHeading"),
  intro: fromJson("globeIntro"),
  noWebgl: fromJson("globeNoWebgl"),
  depth: { en: "Depth", pl: "Głębokość", de: "Tiefe", fr: "Profondeur" },
  land: { en: "Land", pl: "Ląd", de: "Land", fr: "Terre" },
  imagery: { en: "Imagery", pl: "Zobrazowania", de: "Bilder", fr: "Imagerie" },
  layers: { en: "Layers", pl: "Warstwy", de: "Ebenen", fr: "Couches" },
  reset: { en: "Whole globe", pl: "Cały glob", de: "Ganzer Globus", fr: "Globe entier" },
  close: { en: "Close", pl: "Zamknij", de: "Schließen", fr: "Fermer" },
  showCard: { en: "Show source details", pl: "Pokaż szczegóły źródła", de: "Quellendetails anzeigen", fr: "Voir les détails de la source" },
  showOnGlobe: { en: "Show on globe", pl: "Pokaż na globusie", de: "Auf dem Globus zeigen", fr: "Voir sur le globe" },
  sources: { en: "Sources", pl: "Źródła", de: "Quellen", fr: "Sources" },
  mapLabel: { en: "Globe of basemap data coverage", pl: "Globus zasięgu danych mapy podkładowej", de: "Globus der Datenabdeckung der Basiskarte", fr: "Globe de la couverture des données du fond de carte" },
  loading: { en: "Loading globe…", pl: "Wczytywanie globusa…", de: "Globus wird geladen…", fr: "Chargement du globe…" },
  scrollHint: { en: "Use ctrl + scroll to zoom the globe", pl: "Użyj ctrl + przewijania, aby przybliżyć glob", de: "Strg + Scrollen zum Zoomen des Globus", fr: "Utilisez ctrl + molette pour zoomer le globe" },
  scrollHintMac: { en: "Use ⌘ + scroll to zoom the globe", pl: "Użyj ⌘ + przewijania, aby przybliżyć glob", de: "⌘ + Scrollen zum Zoomen des Globus", fr: "Utilisez ⌘ + molette pour zoomer le globe" },
  touchHint: { en: "Use two fingers to move the globe", pl: "Użyj dwóch palców, aby przesuwać glob", de: "Mit zwei Fingern den Globus bewegen", fr: "Utilisez deux doigts pour déplacer le globe" },
};

export interface RegionText { name: Tr; desc: Tr }

export const REGION_TEXT: Record<string, RegionText> = {
  ...RELIEF_REGION_TEXT,
  gebco: {
    name: { en: "GEBCO global ocean", pl: "GEBCO — oceany świata", de: "GEBCO Weltmeere", fr: "GEBCO océans du monde" },
    desc: {
      en: "The worldwide background of ocean depth, shown at overview scales. Finer regional layers replace it where they exist.",
      pl: "Ogólnoświatowe tło głębokości oceanów, widoczne w małych skalach. Dokładniejsze warstwy regionalne zastępują je tam, gdzie istnieją.",
      de: "Der weltweite Hintergrund der Meerestiefe in Übersichtsmaßstäben. Feinere regionale Ebenen ersetzen ihn, wo sie vorhanden sind.",
      fr: "Le fond mondial de profondeur des océans, affiché aux échelles d'ensemble. Les couches régionales plus fines le remplacent là où elles existent.",
    },
  },
  "arctic-depth": {
    name: { en: "Arctic Ocean depth", pl: "Głębokość Oceanu Arktycznego", de: "Tiefe des Arktischen Ozeans", fr: "Profondeur de l'océan Arctique" },
    desc: {
      en: "Arctic seabed depth north of 64°N, from IBCAO with Norwegian Kartverket detail around Svalbard.",
      pl: "Głębokość dna Arktyki na północ od 64°N, z IBCAO i szczegółami norweskiego Kartverket wokół Svalbardu.",
      de: "Meerestiefe der Arktis nördlich von 64°N aus IBCAO, mit Details von Kartverket rund um Spitzbergen.",
      fr: "Profondeur du fond arctique au nord de 64°N, d'après l'IBCAO avec le détail du Kartverket autour du Svalbard.",
    },
  },
  "norway-depth": {
    name: { en: "Norwegian coast depth", pl: "Głębokość przy wybrzeżu Norwegii", de: "Tiefe an der norwegischen Küste", fr: "Profondeur de la côte norvégienne" },
    desc: {
      en: "High-resolution depth along the Norwegian coast, from EMODnet and Kartverket.",
      pl: "Szczegółowa głębokość wzdłuż wybrzeża Norwegii, z EMODnet i Kartverket.",
      de: "Hochaufgelöste Tiefen entlang der norwegischen Küste aus EMODnet und Kartverket.",
      fr: "Profondeurs haute résolution le long de la côte norvégienne, d'après EMODnet et le Kartverket.",
    },
  },
  "baltic-depth": {
    name: { en: "Baltic Sea depth", pl: "Głębokość Morza Bałtyckiego", de: "Tiefe der Ostsee", fr: "Profondeur de la mer Baltique" },
    desc: {
      en: "High-resolution depth of the Baltic Sea, from the EMODnet bathymetry digital terrain model.",
      pl: "Szczegółowa głębokość Morza Bałtyckiego, z cyfrowego modelu terenu batymetrii EMODnet.",
      de: "Hochaufgelöste Tiefen der Ostsee aus dem digitalen Geländemodell der EMODnet-Bathymetrie.",
      fr: "Profondeurs haute résolution de la mer Baltique, d'après le modèle numérique de terrain EMODnet.",
    },
  },
  "nonna-depth": {
    name: { en: "Canada, CHS NONNA-100", pl: "Kanada, CHS NONNA-100", de: "Kanada, CHS NONNA-100", fr: "Canada, SHC NONNA-100" },
    desc: {
      en: "Canadian waters from 40°N to 85°N, from the Canadian Hydrographic Service. Not for navigation. Outline follows the real data coverage.",
      pl: "Wody Kanady od 40°N do 85°N, z Kanadyjskiej Służby Hydrograficznej. Nie do nawigacji. Kontur odpowiada rzeczywistemu zasięgowi danych.",
      de: "Kanadische Gewässer von 40°N bis 85°N vom Canadian Hydrographic Service. Nicht zur Navigation. Der Umriss folgt der tatsächlichen Datenabdeckung.",
      fr: "Eaux canadiennes de 40°N à 85°N, du Service hydrographique du Canada. Pas pour la navigation. Le contour suit la couverture réelle des données.",
    },
  },
  "arctic-relief": {
    name: { en: "Arctic land relief", pl: "Rzeźba lądu Arktyki", de: "Arktisches Landrelief", fr: "Relief terrestre arctique" },
    desc: {
      en: "Terrain relief of the far Arctic from ArcticDEM, used for shading of the land.",
      pl: "Rzeźba terenu dalekiej Arktyki z ArcticDEM, używana do cieniowania lądu.",
      de: "Geländerelief der hohen Arktis aus ArcticDEM, für die Schummerung des Landes.",
      fr: "Relief du grand Nord d'après ArcticDEM, utilisé pour l'ombrage des terres.",
    },
  },
  "land-imagery": {
    name: { en: "Satellite imagery of land", pl: "Zobrazowania satelitarne lądu", de: "Satellitenbilder des Landes", fr: "Imagerie satellite des terres" },
    desc: {
      en: "The worldwide land and coast imagery, from Copernicus Sentinel-2 (2021 to 2026).",
      pl: "Ogólnoświatowe zobrazowania lądu i wybrzeży z Copernicus Sentinel-2 (2021 do 2026).",
      de: "Die weltweiten Land- und Küstenbilder aus Copernicus Sentinel-2 (2021 bis 2026).",
      fr: "L'imagerie mondiale des terres et des côtes, de Copernicus Sentinel-2 (2021 à 2026).",
    },
  },
  "polar-imagery": {
    name: { en: "Polar imagery (NASA GIBS)", pl: "Zobrazowania polarne (NASA GIBS)", de: "Polarbilder (NASA GIBS)", fr: "Imagerie polaire (NASA GIBS)" },
    desc: {
      en: "Imagery for the pole area north of the Sentinel-2 limit, from NASA GIBS.",
      pl: "Zobrazowania okolic bieguna na północ od zasięgu Sentinel-2, z NASA GIBS.",
      de: "Bilder des Polargebiets nördlich der Sentinel-2-Grenze von NASA GIBS.",
      fr: "Imagerie de la zone polaire au nord de la limite de Sentinel-2, de NASA GIBS.",
    },
  },
};
