// The /about sentence about the EMODnet use case, for the bot-facing static snapshot
// (the browser gets the same sentence from src/content/emodnetUseCase.ts, in 4 languages).
export const EMODNET_USE_CASE_URL =
  'https://emodnet.ec.europa.eu/en/use-case/abyssal-claims-open-map-placing-emodnet-data-beside-deep-sea-mining-claims';

export function emodnetAboutHtml() {
  return `<p>EMODnet described this atlas as <a href="${EMODNET_USE_CASE_URL}" target="_blank" rel="noopener">an example of the use of its data</a>: an open map placing EMODnet data beside deep-sea mining claims.</p>`;
}
