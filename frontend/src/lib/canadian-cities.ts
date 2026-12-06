/**
 * Canadian cities for the city autosuggest, roughly ordered by population so the most
 * likely match comes first. Offline on purpose: no API key, no network call, no tracking.
 * Users can still type a city that is not listed.
 */
export interface City {
  name: string
  /** Province or territory code. */
  region: string
}

const RAW = `Toronto,ON|Montréal,QC|Calgary,AB|Ottawa,ON|Edmonton,AB|Winnipeg,MB|Mississauga,ON|Vancouver,BC|Brampton,ON|Hamilton,ON|Surrey,BC|Québec City,QC|Halifax,NS|Laval,QC|London,ON|Markham,ON|Vaughan,ON|Gatineau,QC|Saskatoon,SK|Kitchener,ON|Longueuil,QC|Burnaby,BC|Windsor,ON|Regina,SK|Oakville,ON|Richmond,BC|Richmond Hill,ON|Burlington,ON|Oshawa,ON|Sherbrooke,QC|Greater Sudbury,ON|Abbotsford,BC|Lévis,QC|Coquitlam,BC|Barrie,ON|Saguenay,QC|Kelowna,BC|Guelph,ON|Trois-Rivières,QC|Whitby,ON|Cambridge,ON|St. Catharines,ON|Milton,ON|Langley,BC|Kingston,ON|Ajax,ON|Waterloo,ON|Terrebonne,QC|Saanich,BC|St. John's,NL|Thunder Bay,ON|Delta,BC|Brantford,ON|Chatham-Kent,ON|Clarington,ON|Red Deer,AB|Nanaimo,BC|Strathcona County,AB|Pickering,ON|Lethbridge,AB|Kamloops,BC|Saint-Jean-sur-Richelieu,QC|Niagara Falls,ON|Cape Breton,NS|Chilliwack,BC|Victoria,BC|Brossard,QC|Maple Ridge,BC|Newmarket,ON|Repentigny,QC|Peterborough,ON|Moncton,NB|Drummondville,QC|Saint John,NB|Kawartha Lakes,ON|New Westminster,BC|Prince George,BC|Caledon,ON|Airdrie,AB|Sault Ste. Marie,ON|Granby,QC|Fredericton,NB|Sarnia,ON|Wood Buffalo,AB|Saint-Jérôme,QC|Halton Hills,ON|Mirabel,QC|Grande Prairie,AB|Norfolk County,ON|Port Coquitlam,BC|Medicine Hat,AB|Charlottetown,PE|Welland,ON|North Bay,ON|Belleville,ON|Cornwall,ON|Blainville,QC|Saint-Hyacinthe,QC|Spruce Grove,AB|Vernon,BC|Brandon,MB|Timmins,ON|Mascouche,QC|Leduc,AB|Penticton,BC|Prince Albert,SK|Moose Jaw,SK|Rimouski,QC|Fort St. John,BC|Orillia,ON|Stratford,ON|Woodstock,ON|Courtenay,BC|Dartmouth,NS|Truro,NS|Steinbach,MB|Yellowknife,NT|Whitehorse,YT|Iqaluit,NU|Summerside,PE|Corner Brook,NL|Rouyn-Noranda,QC|Val-d'Or,QC|Lloydminster,AB|Cranbrook,BC|Owen Sound,ON|Squamish,BC|Banff,AB|Canmore,AB|Wolfville,NS|Antigonish,NS|Sackville,NB|Kenora,ON|Thompson,MB`

export const CANADIAN_CITIES: City[] = RAW.split('|').map((entry) => {
  const [name, region] = entry.split(',')
  return { name: name!, region: region! }
})

/** Lowercase and strip accents so "montreal" finds "Montréal" and "levis" finds "Lévis". */
export function fold(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()
}

const INDEX = CANADIAN_CITIES.map((city, rank) => ({ city, rank, key: fold(city.name) }))

/**
 * Best matches first: name starts with the query, then a word in the name starts with it,
 * then it appears anywhere. Ties keep population order. Empty query → the largest cities.
 */
export function suggestCities(query: string, limit = 8): City[] {
  const q = fold(query)
  if (!q) return CANADIAN_CITIES.slice(0, limit)
  const scored: { city: City; score: number; rank: number }[] = []
  for (const { city, rank, key } of INDEX) {
    let score = -1
    if (key.startsWith(q)) score = 0
    else if (key.split(/[\s.'-]+/).some((word) => word.startsWith(q))) score = 1
    else if (key.includes(q)) score = 2
    if (score >= 0) scored.push({ city, score, rank })
  }
  return scored
    .sort((a, b) => a.score - b.score || a.rank - b.rank)
    .slice(0, limit)
    .map((s) => s.city)
}
