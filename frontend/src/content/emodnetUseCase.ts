// SPDX-License-Identifier: AGPL-3.0-or-later
// Based on Abyssal Claims — © 2026 Michal Mazurowski — https://something-rare.com

// EMODnet (European Marine Observation and Data Network) published a use case that
// describes this atlas. The one sentence below is shown on /about; the link sits in the
// footer next to the source-code link (label: site.footer.emodnet).
export const EMODNET_USE_CASE_URL =
  "https://emodnet.ec.europa.eu/en/use-case/abyssal-claims-open-map-placing-emodnet-data-beside-deep-sea-mining-claims";

export type EmodnetLang = "en" | "pl" | "de" | "fr";

// The link wraps the middle part. Written per language, not translated word for word.
export const EMODNET_ABOUT: Record<EmodnetLang, { before: string; link: string; after: string }> = {
  en: {
    before: "EMODnet described this atlas as ",
    link: "an example of the use of its data",
    after: ": an open map placing EMODnet data beside deep-sea mining claims.",
  },
  pl: {
    before: "Europejska sieć danych morskich EMODnet opisała ten atlas jako ",
    link: "przykład wykorzystania swoich danych",
    after: ": otwartą mapę, na której dane EMODnet leżą obok koncesji wydobywczych na dnie oceanu.",
  },
  de: {
    before: "EMODnet hat diesen Atlas als ",
    link: "Anwendungsbeispiel seiner Daten",
    after: " beschrieben: eine offene Karte, die EMODnet-Daten neben Tiefsee-Bergbaulizenzen zeigt.",
  },
  fr: {
    before: "EMODnet a présenté cet atlas comme ",
    link: "un exemple d'utilisation de ses données",
    after: " : une carte ouverte qui place les données EMODnet à côté des concessions minières des grands fonds.",
  },
};
