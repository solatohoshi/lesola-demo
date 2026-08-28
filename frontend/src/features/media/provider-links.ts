// Streaming/rental sources: provider metadata + brand colour. The chip's logo is
// the provider's own favicon (loaded at runtime by domain), so we don't host any
// brand artwork; the colour is a fallback accent when the favicon can't load.
// Catalog values use `provider::https://title-page` when an exact watch page is
// known. Legacy provider-only values stay visible, but are deliberately not
// linked to a generic homepage.
const WATCH_PROVIDERS: Record<string, { name: string; url: string; color: string }> = {
  'apple-tv': { name: 'Apple TV', url: 'https://tv.apple.com', color: '#333333' },
  'amazon-prime': { name: 'Prime Video', url: 'https://www.primevideo.com', color: '#00A8E1' },
  'fandango-at-home': { name: 'Fandango at Home', url: 'https://www.fandangoathome.com', color: '#3399FF' },
  'google-play': { name: 'Google Play', url: 'https://play.google.com/store/movies', color: '#4285F4' },
  'youtube': { name: 'YouTube', url: 'https://www.youtube.com', color: '#FF0000' },
  'tubi': { name: 'Tubi', url: 'https://tubitv.com', color: '#FA382F' },
  'roku': { name: 'The Roku Channel', url: 'https://therokuchannel.roku.com', color: '#662D91' },
  'plex': { name: 'Plex', url: 'https://watch.plex.tv', color: '#E5A00D' },
  'pluto': { name: 'Pluto TV', url: 'https://pluto.tv', color: '#005CB9' },
  'netflix': { name: 'Netflix', url: 'https://www.netflix.com', color: '#E50914' },
  'philo': { name: 'Philo', url: 'https://www.philo.com', color: '#4C2C92' },
  'amc+': { name: 'AMC+', url: 'https://www.amcplus.com', color: '#D9232E' },
  'hulu': { name: 'Hulu', url: 'https://www.hulu.com', color: '#1CE783' },
  'hulu-japan': { name: 'Hulu Japan', url: 'https://www.hulu.jp', color: '#1CE783' },
  'peacock': { name: 'Peacock', url: 'https://www.peacocktv.com', color: '#000000' },
  'xumo-play': { name: 'Xumo Play', url: 'https://play.xumo.com', color: '#0072CE' },
  'sling': { name: 'Sling TV', url: 'https://www.sling.com', color: '#0AA5E9' },
  'max': { name: 'Max', url: 'https://www.max.com', color: '#002BE7' },
  'disney+': { name: 'Disney+', url: 'https://www.disneyplus.com', color: '#113CCF' },
  'gagaoolala': { name: 'GagaOOLala', url: 'https://www.gagaoolala.com', color: '#E6007E' },
  'fod': { name: 'FOD', url: 'https://fod.fujitv.co.jp', color: '#00A8E8' },
  'unext': { name: 'U-NEXT', url: 'https://video.unext.jp', color: '#00A4DE' },
  'nhk-on-demand': { name: 'NHK On Demand', url: 'https://www.nhk-ondemand.jp', color: '#1D5A94' },
  'dmm-tv': { name: 'DMM TV', url: 'https://tv.dmm.com', color: '#2E82FF' },
  'abema': { name: 'ABEMA', url: 'https://abema.tv', color: '#00D29A' },
  'lemino': { name: 'Lemino', url: 'https://lemino.docomo.ne.jp', color: '#FF4A73' },
  'paramount+': { name: 'Paramount+', url: 'https://www.paramountplus.com', color: '#0064FF' },
  'fubo': { name: 'Fubo', url: 'https://www.fubo.tv', color: '#E64D1E' },
  'lesflicks-vod': { name: 'Lesflicks', url: 'https://www.lesflicks.com', color: '#C724B1' },
  'crackle': { name: 'Crackle', url: 'https://www.crackle.com', color: '#FF9900' },
  'strand-releasing': { name: 'Strand Releasing', url: 'https://strandreleasing.com', color: '#8a8a8a' },
  'hallmark': { name: 'Hallmark+', url: 'https://www.hallmarkplus.com', color: '#7B3F98' },
  'mgm+': { name: 'MGM+', url: 'https://www.mgmplus.com', color: '#C6A15B' },
  'starz': { name: 'Starz', url: 'https://www.starz.com', color: '#000000' },
  'fandor': { name: 'Fandor', url: 'https://www.fandor.com', color: '#8a8a8a' },
  'tello': { name: 'Tello Films', url: 'https://www.tellofilms.com', color: '#E6007E' },
  'the-cw': { name: 'The CW', url: 'https://www.cwtv.com', color: '#1E9C5A' },
  'ifc-films': { name: 'IFC Films', url: 'https://www.ifcfilms.com', color: '#000000' },
  'film-movement-plus': { name: 'Film Movement Plus', url: 'https://filmmovementplus.com', color: '#8a8a8a' },
  'flixlatino': { name: 'FlixLatino', url: 'https://www.flixlatino.com', color: '#E4002B' },
  'kanopy': { name: 'Kanopy', url: 'https://www.kanopy.com', color: '#E4571B' },
  'criterion': { name: 'Criterion Channel', url: 'https://www.criterionchannel.com', color: '#000000' },
  'shudder': { name: 'Shudder', url: 'https://www.shudder.com', color: '#E11313' },
  'crunchyroll': { name: 'Crunchyroll', url: 'https://www.crunchyroll.com', color: '#F47521' },
  'britbox': { name: 'BritBox', url: 'https://www.britbox.com', color: '#14568C' },
  'lifetime': { name: 'Lifetime', url: 'https://www.mylifetime.com', color: '#A6192E' },
  'vix': { name: 'ViX', url: 'https://www.vix.com', color: '#F72585' },
  'bet+': { name: 'BET+', url: 'https://www.bet.plus', color: '#000000' },
  'viki': { name: 'Viki', url: 'https://www.viki.com', color: '#45C0B6' },
  'cinemax': { name: 'Cinemax', url: 'https://www.cinemax.com', color: '#000000' },
  'broadwayhd': { name: 'BroadwayHD', url: 'https://www.broadwayhd.com', color: '#C8102E' },
  'bfi': { name: 'BFI Player', url: 'https://player.bfi.org.uk', color: '#000000' },
  'viaplay': { name: 'Viaplay', url: 'https://viaplay.com', color: '#E60A32' },
  'showtime': { name: 'Showtime', url: 'https://www.sho.com', color: '#E20000' },
  'revry': { name: 'Revry', url: 'https://www.revry.tv', color: '#5B2A86' },
  'mhz-choice': { name: 'MHz Choice', url: 'https://www.mhzchoice.com', color: '#0072CE' },
  'here-tv': { name: 'Here TV', url: 'https://www.heretv.com', color: '#E6007E' },
  'pbs': { name: 'PBS', url: 'https://www.pbs.org', color: '#2638C4' },
  'kino': { name: 'Kino Now', url: 'https://www.kinonow.com', color: '#000000' },
  'indiepix': { name: 'IndiePix', url: 'https://www.indiepixunlimited.com', color: '#8a8a8a' },
  'screambox': { name: 'Screambox', url: 'https://www.screambox.com', color: '#E11313' },
  'met-opera-on-demand': { name: 'Met Opera on Demand', url: 'https://www.metopera.org/season/on-demand/', color: '#8a1538' },
  'vimeo': { name: 'Vimeo', url: 'https://vimeo.com', color: '#1AB7EA' },
  'imdb': { name: 'IMDb', url: 'https://www.imdb.com', color: '#F5C518' },
  'internet-archive': { name: 'Internet Archive', url: 'https://archive.org', color: '#8a8a8a' },
  'screenpix': { name: 'ScreenPix', url: 'https://www.screenpix.com', color: '#000000' },
  'fx-now': { name: 'FX Now', url: 'https://www.fxnetworks.com', color: '#000000' },
  'mubi': { name: 'MUBI', url: 'https://mubi.com', color: '#000000' },
  'bbc': { name: 'BBC iPlayer', url: 'https://www.bbc.co.uk/iplayer', color: '#EB2E2E' },
  'itv': { name: 'ITVX', url: 'https://www.itv.com', color: '#DEA700' },
  'channel-4': { name: 'Channel 4', url: 'https://www.channel4.com', color: '#AA0BE1' },
  'cbs': { name: 'CBS', url: 'https://www.cbs.com', color: '#0079C1' },
  'abc': { name: 'ABC', url: 'https://abc.com', color: '#000000' },
  'nbc': { name: 'NBC', url: 'https://www.nbc.com', color: '#F37021' },
  'fox': { name: 'FOX', url: 'https://www.fox.com', color: '#1B2C64' },
  'bravo': { name: 'Bravo', url: 'https://www.bravotv.com', color: '#0026FF' },
  'adult-swim': { name: 'Adult Swim', url: 'https://www.adultswim.com', color: '#000000' },
  'sundance-now': { name: 'Sundance Now', url: 'https://www.sundancenow.com', color: '#000000' },
  'stan': { name: 'Stan', url: 'https://www.stan.com.au', color: '#00B7EB' },
  'binge': { name: 'Binge', url: 'https://binge.com.au', color: '#E6007E' },
  'hidive': { name: 'HIDIVE', url: 'https://www.hidive.com', color: '#00AEEF' },
  'iqiyi': { name: 'iQIYI', url: 'https://www.iq.com', color: '#00BE06' },
  'acorn': { name: 'Acorn TV', url: 'https://acorn.tv', color: '#8DC63F' },
  'cbc': { name: 'CBC Gem', url: 'https://gem.cbc.ca', color: '#E60505' },
  'sbs': { name: 'SBS On Demand', url: 'https://www.sbs.com.au/ondemand', color: '#000000' },
  'tvnz': { name: 'TVNZ+', url: 'https://www.tvnz.co.nz', color: '#00A0DC' },
  'iview': { name: 'ABC iview', url: 'https://iview.abc.net.au', color: '#00A9E0' },
  'showmax': { name: 'Showmax', url: 'https://www.showmax.com', color: '#E10098' },
  'sky': { name: 'Sky', url: 'https://www.sky.com', color: '#0072C9' },
};

// Common CSV typos / variants / composites -> canonical provider key.
const WATCH_ALIASES: Record<string, string> = {
  'appletv': 'apple-tv', 'apple': 'apple-tv', 'aplle-tv': 'apple-tv', 'applt-tv': 'apple-tv', 'aplt-tv': 'apple-tv', 'aplle': 'apple-tv',
  'prime-video': 'amazon-prime', 'amazon': 'amazon-prime', 'prime': 'amazon-prime', 'amazon-play': 'amazon-prime',
  'fandago-at-home': 'fandango-at-home', 'fanango-at-home': 'fandango-at-home', 'fangango-at-home': 'fandango-at-home', 'fanago-at-home': 'fandango-at-home', 'fandango': 'fandango-at-home', 'philo-fandango-at-home': 'fandango-at-home', 'philo-fandago-at-home': 'fandango-at-home',
  'pluto-tv': 'pluto', 'sling-tv': 'sling', 'hbo-max': 'max', 'hbo': 'max', 'fubotv': 'fubo', 'plex-fubotv': 'plex',
  'hallmark+': 'hallmark', 'lifetime-movie-network': 'lifetime', 'film-movement+': 'film-movement-plus', 'film-movement': 'film-movement-plus',
  'the-roku-channel': 'roku', 'tello-films': 'tello', 'screenpix-tv': 'screenpix', 'bfi-player': 'bfi', 'kino-film': 'kino', 'fandango-at-home-': 'fandango-at-home',
  // "+"/"-plus" spelling variants -> the canonical key.
  'paramount-plus': 'paramount+', 'paramount': 'paramount+', 'apple-tv-plus': 'apple-tv', 'amc-plus': 'amc+', 'amc': 'amc+',
  'disney-plus': 'disney+', 'bet-plus': 'bet+', 'mgm-plus': 'mgm+', 'vix-plus': 'vix', 'cw': 'the-cw',
  'prime-video-uk': 'amazon-prime', 'britboc': 'britbox', 'bbc-one': 'bbc', 'bbc-three': 'bbc', 'bbc-two': 'bbc', 'tvnz-2': 'tvnz',
  'fx': 'fx-now', 'sky-atlantic': 'sky',
};

// Slugs that aren't actual watch sources — hide them.
const WATCH_SKIP = new Set(['subscription', 'tv-time', 'moviesphere', 'tokyvideo']);

export function prettifyProvider(slug: string): string {
  return slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export type ProviderInfo = { slug: string; name: string; url: string; color: string };
export function providerInfo(raw: string): ProviderInfo | null {
  const separatorIndex = raw.indexOf('::');
  const provider = (separatorIndex >= 0 ? raw.slice(0, separatorIndex) : raw).trim();
  const titleUrl = separatorIndex >= 0 ? raw.slice(separatorIndex + 2).trim() : '';
  const key = WATCH_ALIASES[provider] ?? provider;
  if (WATCH_SKIP.has(key)) return null;
  const entry = WATCH_PROVIDERS[key];
  const url = /^https?:\/\//i.test(titleUrl) ? titleUrl : '';
  if (entry) return { slug: key, ...entry, url };
  return { slug: key, name: prettifyProvider(key), url, color: '#8a8a8a' };
}

export function providerDomain(url: string): string | null {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return null; }
}
