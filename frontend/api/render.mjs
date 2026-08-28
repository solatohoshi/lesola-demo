const CANONICAL_ORIGIN = 'https://sapphiclist.com';
const REQUEST_TIMEOUT_MS = 10_000;

function catalogPage(canonicalPath, mediaType, title, description, heading, copy) {
  return { canonicalPath, mediaType, title, description, eyebrow: 'Sapphic Lists catalog', heading, copy };
}

const STATIC_PAGES = {
  home: {
    canonicalPath: '/',
    title: 'Sapphic Books, Movies, TV & More | Sapphic Lists',
    description: 'Browse and review sapphic and lesbian books, movies, TV series, anime, manga, games, and music in the Sapphic Lists catalog.',
    eyebrow: 'Sapphic Lists',
    heading: 'Find sapphic books, ACG, music, movies, and TV.',
    copy: 'Mark your favorite media, rate and review, and discover new sapphic creations.',
  },
  books: catalogPage('/books', 'BOOK', 'Sapphic & Lesbian Books | Sapphic Lists', 'Browse sapphic and lesbian books, novels, memoirs, poetry, ratings, reviews, and community recommendations.', 'Browse sapphic and lesbian books.', 'Find fiction, nonfiction, poetry, memoirs, and new books recommended by the community.'),
  acg: catalogPage('/acg', 'ACG', 'Sapphic Anime, Manga & Games | Sapphic Lists', 'Browse sapphic anime, manga, manhwa, and games with ratings, reviews, and community recommendations.', 'Browse sapphic anime, comics, and games.', 'Explore anime, manga, manhwa, and games featuring sapphic stories and characters.'),
  manga: catalogPage('/manga', 'MANGA', 'Sapphic & Yuri Manga | Sapphic Lists', 'Browse sapphic and yuri manga with ratings, reviews, and community recommendations.', 'Browse sapphic and yuri manga.', 'Find manga centered on sapphic relationships, characters, and stories.'),
  manhwa: catalogPage('/manhwa', 'MANHWA', 'Sapphic & GL Manhwa | Sapphic Lists', 'Browse sapphic and girls love manhwa with ratings, reviews, and community recommendations.', 'Browse sapphic and GL manhwa.', 'Find Korean comics featuring sapphic relationships, characters, and stories.'),
  anime: catalogPage('/anime', 'ANIME', 'Sapphic & Yuri Anime | Sapphic Lists', 'Browse sapphic and yuri anime series and films with ratings, reviews, and community recommendations.', 'Browse sapphic and yuri anime.', 'Find anime featuring sapphic relationships, characters, and stories.'),
  games: catalogPage('/games', 'GAME', 'Sapphic & Lesbian Games | Sapphic Lists', 'Browse games with sapphic and lesbian characters, romances, stories, ratings, and reviews.', 'Browse sapphic and lesbian games.', 'Find interactive stories and games featuring sapphic characters and romance options.'),
  music: catalogPage('/music', 'MUSIC', 'Sapphic & Lesbian Music | Sapphic Lists', 'Discover sapphic and lesbian musicians, albums, songs, ratings, reviews, and community recommendations.', 'Discover sapphic and lesbian music.', 'Explore artists, albums, and songs recommended by the community.'),
  movies: catalogPage('/movies', 'MOVIE', 'Sapphic & Lesbian Movies | Sapphic Lists', 'Browse sapphic and lesbian movies, films, documentaries, ratings, reviews, and where-to-watch information.', 'Browse sapphic and lesbian movies.', 'Find films and documentaries featuring sapphic stories and characters.'),
  tv: catalogPage('/tv', 'TV', 'Sapphic & Lesbian TV Shows | Sapphic Lists', 'Browse sapphic and lesbian TV shows and series with ratings, reviews, episode information, and where-to-watch links.', 'Browse sapphic and lesbian TV shows.', 'Find series featuring sapphic stories, relationships, and characters.'),
  discover: {
    canonicalPath: '/discover',
    title: 'Discover Sapphic Media Reviews & Recommendations | Sapphic Lists',
    description: 'Discover recent sapphic media reviews, new catalog finds, curated collections, articles, and community recommendations.',
    eyebrow: 'Discover',
    heading: 'Reviews, recommendations, and conversations around the catalog.',
    copy: 'Explore new sapphic media, community reviews, editorial collections, and culture stories.',
  },
  collections: {
    canonicalPath: '/collections',
    title: 'Curated Sapphic Media Collections | Sapphic Lists',
    description: 'Explore curated collections of sapphic and lesbian books, movies, TV, anime, manga, games, and music selected by Sapphic Lists.',
    eyebrow: 'Discover',
    heading: 'Curated sapphic media collections',
    copy: 'Explore every collection curated by the Sapphic Lists team.',
  },
  groups: {
    indexable: false,
    canonicalPath: '/groups',
    title: 'Sapphic Community Groups & Discussions | Sapphic Lists',
    description: 'Find sapphic community groups, share recommendations, and join discussions about books, movies, TV, ACG, games, and music.',
    eyebrow: 'Groups',
    heading: 'Follow groups, share recommendations, and join recent threads.',
    copy: 'Find community conversations about the sapphic media you love.',
  },
  allGroups: {
    indexable: false,
    canonicalPath: '/group/allgroups',
    title: 'All Sapphic Community Groups | Sapphic Lists',
    description: 'Browse every Sapphic Lists community group and join discussions about sapphic books, screen media, ACG, and music.',
    eyebrow: 'Groups',
    heading: 'All sapphic community groups',
    copy: 'Browse every community group and find conversations to follow.',
  },
  terms: {
    indexable: false,
    canonicalPath: '/terms',
    title: 'Terms of Use | Sapphic Lists',
    description: 'Read the Terms of Use for Sapphic Lists, including account, community-content, catalog, and acceptable-use rules.',
    eyebrow: 'Sapphic Lists',
    heading: 'Terms of Use',
    copy: 'The rules that apply when browsing, registering, contributing content, and participating in the Sapphic Lists community.',
  },
  privacy: {
    indexable: false,
    canonicalPath: '/privacy',
    title: 'Privacy Policy | Sapphic Lists',
    description: 'Learn what information Sapphic Lists collects, why it is used, how public profiles work, and the choices available to users.',
    eyebrow: 'Sapphic Lists',
    heading: 'Privacy Policy',
    copy: 'How Sapphic Lists handles account information, public contributions, uploaded images, and privacy choices.',
  },
};

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function plainText(value) {
  if (!value) return '';
  let candidate = String(value);
  try {
    const parsed = JSON.parse(candidate);
    if (parsed?.version === 2 && typeof parsed.html === 'string') candidate = parsed.html;
    if (parsed?.version === 1 && Array.isArray(parsed.blocks)) {
      candidate = parsed.blocks.map((block) => block?.text || block?.alt || block?.caption || '').join(' ');
    }
  } catch {
    // Plain text and legacy HTML are handled below.
  }
  return candidate
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function description(value, fallback) {
  const normalized = plainText(value) || fallback;
  return normalized.length > 160 ? `${normalized.slice(0, 157).trimEnd()}…` : normalized;
}

function pageCopy(value, fallback) {
  const normalized = plainText(value) || fallback;
  return normalized.length > 12_000 ? `${normalized.slice(0, 11_997).trimEnd()}…` : normalized;
}

function mediaTypeLabel(type) {
  return ({ BOOK: 'Book', MANGA: 'Manga', MANHWA: 'Manhwa', ANIME: 'Anime', GAME: 'Game', MUSIC: 'Music', MOVIE: 'Movie', TV: 'TV' })[type] || 'Media';
}

function mediaPath(item) {
  return `/media/${encodeURIComponent(item.slug || item.id)}`;
}

function mediaSchemaType(type) {
  return ({ BOOK: 'Book', MANGA: 'Book', MANHWA: 'Book', ANIME: 'TVSeries', GAME: 'VideoGame', MUSIC: 'MusicAlbum', MOVIE: 'Movie', TV: 'TVSeries' })[type] || 'CreativeWork';
}

function requestHostname(request) {
  const forwarded = request.headers?.['x-forwarded-host'];
  const rawHost = Array.isArray(forwarded) ? forwarded[0] : forwarded || request.headers?.host || '';
  return String(rawHost).split(',')[0].trim().split(':')[0].toLowerCase();
}

function queryValue(request, name) {
  const value = request.query?.[name];
  return Array.isArray(value) ? String(value[0] ?? '') : String(value ?? '');
}

function safeIdentifier(value) {
  const normalized = value.trim();
  return normalized && normalized.length <= 240 ? normalized : '';
}

async function fetchApi(path) {
  const baseUrl = String(process.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');
  if (!baseUrl) throw new Error('Public API URL is not configured');
  const response = await fetch(`${baseUrl}${path}`, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Public API returned ${response.status}`);
  return response.json();
}

function linkList(items) {
  if (!items.length) return '';
  return `<ul>${items.map((item) => `<li><a href="${escapeHtml(item.href)}">${escapeHtml(item.label)}</a>${item.copy ? ` — ${escapeHtml(item.copy)}` : ''}</li>`).join('')}</ul>`;
}

async function loadStaticPage(route) {
  const base = STATIC_PAGES[route];
  if (!base) return null;
  const page = { ...base, status: 200, indexable: base.indexable !== false, links: [], schema: { '@context': 'https://schema.org', '@type': 'WebPage', name: base.heading, url: `${CANONICAL_ORIGIN}${base.canonicalPath}` } };

  if (route === 'home' || base.mediaType) {
    const typeQuery = base.mediaType ? `&type=${encodeURIComponent(base.mediaType)}` : '';
    const data = await fetchApi(`/api/media?sort=recently_added&page=1&limit=20${typeQuery}`);
    page.links = (data?.items ?? []).map((item) => ({ href: mediaPath(item), label: item.title, copy: item.creator || mediaTypeLabel(item.type) }));
  } else if (route === 'discover' || route === 'collections') {
    const data = await fetchApi('/api/discover');
    const articleLinks = (data?.newsPosts ?? []).map((post) => ({ href: `/articles/${encodeURIComponent(post.slug || post.id)}`, label: post.title, copy: post.summary || '' }));
    const collectionLinks = (data?.collections ?? []).map((collection) => ({ href: `/collections/${encodeURIComponent(collection.slug || collection.id)}`, label: collection.title, copy: collection.description || '' }));
    const mediaLinks = (data?.newFinds ?? []).map((item) => ({ href: mediaPath(item), label: item.title, copy: item.creator || mediaTypeLabel(item.type) }));
    page.links = [...articleLinks, ...collectionLinks, ...mediaLinks];
  } else if (route === 'groups' || route === 'allGroups') {
    const data = await fetchApi('/api/forum/categories');
    page.links = (data?.categories ?? []).map((group) => ({ href: `/groups/${encodeURIComponent(group.id)}`, label: group.name, copy: group.description || '' }));
  }
  return page;
}

async function loadDynamicPage(route, identifier) {
  const id = safeIdentifier(identifier);
  if (!id) return null;

  if (route === 'media') {
    const data = await fetchApi(`/api/media/${encodeURIComponent(id)}`);
    if (!data?.item) return null;
    const item = data.item;
    const typeLabel = mediaTypeLabel(item.type);
    const canonicalPath = mediaPath(item);
    const pageDescription = description(item.description, `Explore ${item.title}${item.creator ? ` by ${item.creator}` : ''}, including ratings, reviews, related recommendations, and where to watch or find it.`);
    return {
      status: 200,
      indexable: true,
      redirectPath: item.slug && id !== item.slug ? canonicalPath : undefined,
      canonicalPath,
      title: `${item.title} — ${typeLabel} | Sapphic Lists`,
      description: pageDescription,
      eyebrow: typeLabel,
      heading: item.title,
      copy: pageCopy(item.description, pageDescription),
      imageUrl: item.coverImageUrl || '',
      links: (data.recommendations ?? []).map((recommendation) => ({ href: mediaPath(recommendation), label: recommendation.title, copy: recommendation.creator || mediaTypeLabel(recommendation.type) })),
      schema: {
        '@context': 'https://schema.org',
        '@type': mediaSchemaType(item.type),
        name: item.title,
        alternateName: item.originalTitle || undefined,
        description: pageDescription,
        image: item.coverImageUrl || undefined,
        datePublished: item.releaseYear ? String(item.releaseYear) : undefined,
        url: `${CANONICAL_ORIGIN}${canonicalPath}`,
      },
    };
  }

  if (route === 'article') {
    const data = await fetchApi(`/api/news/${encodeURIComponent(id)}`);
    if (!data?.post) return null;
    const post = data.post;
    const canonicalPath = `/articles/${encodeURIComponent(post.slug || post.id)}`;
    const pageDescription = description(post.summary || post.body, 'Read sapphic culture, media, and community stories from Sapphic Lists.');
    return {
      status: 200,
      indexable: true,
      canonicalPath,
      title: `${post.title} | Sapphic Lists`,
      description: pageDescription,
      eyebrow: `${post.sourceName || 'Sapphic Lists editorial'}`,
      heading: post.title,
      copy: pageCopy(post.body, pageDescription),
      imageUrl: post.imageUrl || '',
      links: [],
      schema: {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: post.title,
        description: pageDescription,
        image: post.imageUrl || undefined,
        datePublished: post.publishedAt || undefined,
        dateModified: post.updatedAt || post.publishedAt || undefined,
        mainEntityOfPage: `${CANONICAL_ORIGIN}${canonicalPath}`,
        publisher: { '@type': 'Organization', name: 'Sapphic Lists' },
      },
    };
  }

  if (route === 'collection') {
    const data = await fetchApi(`/api/discover/collections/${encodeURIComponent(id)}`);
    if (!data?.collection) return null;
    const collection = data.collection;
    const canonicalPath = `/collections/${encodeURIComponent(collection.slug || collection.id)}`;
    const pageDescription = description(collection.description, `Explore ${collection.title}, a curated sapphic media collection from Sapphic Lists.`);
    const links = (collection.items ?? []).map((entry) => ({
      href: mediaPath(entry.mediaItem),
      label: entry.mediaItem.title,
      copy: entry.note || entry.mediaItem.description || entry.mediaItem.creator || mediaTypeLabel(entry.mediaItem.type),
    }));
    return {
      status: 200,
      indexable: true,
      redirectPath: collection.slug && id !== collection.slug ? canonicalPath : undefined,
      canonicalPath,
      title: `${collection.title} | Sapphic Lists`,
      description: pageDescription,
      eyebrow: 'Sapphic Lists collection',
      heading: collection.title,
      copy: pageCopy(collection.description, pageDescription),
      imageUrl: collection.items?.[0]?.mediaItem?.coverImageUrl || '',
      links,
      schema: {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: collection.title,
        description: pageDescription,
        image: collection.items?.[0]?.mediaItem?.coverImageUrl || undefined,
        dateModified: collection.updatedAt || undefined,
        mainEntityOfPage: `${CANONICAL_ORIGIN}${canonicalPath}`,
        publisher: { '@type': 'Organization', name: 'Sapphic Lists' },
        about: {
          '@type': 'ItemList',
          numberOfItems: collection.items?.length || 0,
          itemListElement: (collection.items ?? []).map((entry, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: entry.mediaItem.title,
            url: `${CANONICAL_ORIGIN}${mediaPath(entry.mediaItem)}`,
          })),
        },
      },
    };
  }

  if (route === 'group') {
    const data = await fetchApi('/api/forum/categories');
    const group = (data?.categories ?? []).find((candidate) => candidate.id === id);
    if (!group) return null;
    const canonicalPath = `/groups/${encodeURIComponent(group.id)}`;
    const pageDescription = description(group.description, `Join ${group.name} to share sapphic media recommendations and take part in community discussions.`);
    return {
      status: 200,
      indexable: false,
      canonicalPath,
      title: `${group.name} Community Group | Sapphic Lists`,
      description: pageDescription,
      eyebrow: 'Community group',
      heading: group.name,
      copy: pageCopy(group.description, pageDescription),
      imageUrl: group.avatarUrl || '',
      links: [],
      schema: { '@context': 'https://schema.org', '@type': 'CollectionPage', name: group.name, description: pageDescription, url: `${CANONICAL_ORIGIN}${canonicalPath}` },
    };
  }

  if (route === 'post') {
    const data = await fetchApi(`/api/forum/posts/${encodeURIComponent(id)}`);
    if (!data?.post) return null;
    const post = data.post;
    const canonicalPath = `/posts/${encodeURIComponent(post.id)}`;
    const pageDescription = description(post.body, `Join the discussion about ${post.title} in the Sapphic Lists community.`);
    const links = [];
    if (post.category?.id) links.push({ href: `/groups/${encodeURIComponent(post.category.id)}`, label: post.category.name || 'Community group' });
    if (post.author?.id) links.push({ href: `/users/${encodeURIComponent(post.author.id)}`, label: post.author.displayName || 'Community member' });
    return {
      status: 200,
      indexable: false,
      canonicalPath,
      title: `${post.title} | Sapphic Lists`,
      description: pageDescription,
      eyebrow: post.category?.name || 'Community discussion',
      heading: post.title,
      copy: pageCopy(post.body, pageDescription),
      links,
      schema: {
        '@context': 'https://schema.org',
        '@type': 'DiscussionForumPosting',
        headline: post.title,
        text: plainText(post.body),
        datePublished: post.createdAt || undefined,
        author: post.author ? { '@type': 'Person', name: post.author.displayName, url: post.author.id ? `${CANONICAL_ORIGIN}/users/${encodeURIComponent(post.author.id)}` : undefined } : undefined,
        url: `${CANONICAL_ORIGIN}${canonicalPath}`,
      },
    };
  }

  if (route === 'profile') {
    const data = await fetchApi(`/api/users/${encodeURIComponent(id)}`);
    if (!data?.profile) return null;
    const profile = data.profile;
    const canonicalPath = `/users/${encodeURIComponent(profile.id)}`;
    if (profile.isPrivate) {
      return {
        status: 200,
        indexable: false,
        canonicalPath,
        title: `Private Profile | Sapphic Lists`,
        description: 'This Sapphic Lists profile is private.',
        eyebrow: 'Profile',
        heading: profile.displayName || 'Private profile',
        copy: 'This person keeps their profile and activity private.',
        imageUrl: profile.avatarUrl || '',
        links: [],
      };
    }
    const pageDescription = description(profile.bio, `Explore ${profile.displayName}'s public sapphic media lists, ratings, reviews, and recently marked titles.`);
    const links = (profile.lists ?? []).map((list) => ({ href: `/lists/${encodeURIComponent(list.id)}`, label: list.name, copy: list.description || `${list._count?.items || 0} items` }));
    return {
      status: 200,
      indexable: false,
      canonicalPath,
      title: `${profile.displayName}'s Sapphic Lists Profile | Sapphic Lists`,
      description: pageDescription,
      eyebrow: 'Community profile',
      heading: profile.displayName,
      copy: pageCopy(profile.bio, pageDescription),
      imageUrl: profile.avatarUrl || '',
      links,
      schema: { '@context': 'https://schema.org', '@type': 'ProfilePage', name: `${profile.displayName}'s profile`, description: pageDescription, url: `${CANONICAL_ORIGIN}${canonicalPath}` },
    };
  }

  if (route === 'list') {
    const data = await fetchApi(`/api/lists/${encodeURIComponent(id)}`);
    if (!data?.list?.isPublic) return null;
    const list = data.list;
    const canonicalPath = `/lists/${encodeURIComponent(list.id)}`;
    const pageDescription = description(list.description, `Browse all ${list._count?.items || list.items?.length || 0} sapphic media picks in ${list.name}, a public list by ${list.user?.displayName || 'a Sapphic Lists member'}.`);
    const links = (list.items ?? []).map((entry) => ({ href: mediaPath(entry.mediaItem), label: entry.mediaItem.title, copy: entry.note || entry.mediaItem.creator || mediaTypeLabel(entry.mediaItem.type) }));
    return {
      status: 200,
      indexable: true,
      canonicalPath,
      title: `${list.name} by ${list.user?.displayName || 'a community member'} | Sapphic Lists`,
      description: pageDescription,
      eyebrow: 'Public list',
      heading: list.name,
      copy: pageCopy(list.description, pageDescription),
      links,
      schema: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: list.name,
        description: pageDescription,
        url: `${CANONICAL_ORIGIN}${canonicalPath}`,
        mainEntity: {
          '@type': 'ItemList',
          itemListElement: (list.items ?? []).map((entry, index) => ({ '@type': 'ListItem', position: index + 1, name: entry.mediaItem.title, url: `${CANONICAL_ORIGIN}${mediaPath(entry.mediaItem)}` })),
        },
      },
    };
  }

  return null;
}

function clientBootstrap() {
  return `<script>(()=>{fetch('/index.html',{credentials:'same-origin'}).then(r=>r.text()).then(html=>{const doc=new DOMParser().parseFromString(html,'text/html');doc.querySelectorAll('link[rel="stylesheet"]').forEach(link=>{if(!document.querySelector('link[href="'+link.getAttribute('href')+'"]'))document.head.append(link.cloneNode(true));});const entry=doc.querySelector('script[type="module"][src]');if(entry){const script=document.createElement('script');script.type='module';script.crossOrigin='anonymous';script.src=entry.src;document.head.append(script);}}).catch(()=>{});})();</script>`;
}

function renderDocument(page, productionHost) {
  const status = page?.status || 404;
  const indexable = Boolean(page?.indexable && status === 200 && productionHost);
  const robots = indexable ? 'index, follow' : 'noindex, nofollow';
  const title = page?.title || 'Page Not Found | Sapphic Lists';
  const pageDescription = page?.description || 'The requested Sapphic Lists page could not be found.';
  const heading = page?.heading || 'Page not found';
  const copy = page?.copy || 'The page may have moved or may no longer be available.';
  const canonical = page?.indexable && page?.canonicalPath ? `${CANONICAL_ORIGIN}${page.canonicalPath}` : '';
  const schema = page?.schema ? JSON.stringify(page.schema).replaceAll('<', '\\u003c') : '';
  const image = page?.imageUrl ? `<img src="${escapeHtml(page.imageUrl)}" alt="" loading="eager">` : '';
  const canonicalTag = canonical ? `<link rel="canonical" href="${escapeHtml(canonical)}">` : '';
  const socialImage = page?.imageUrl ? `<meta property="og:image" content="${escapeHtml(page.imageUrl)}"><meta name="twitter:image" content="${escapeHtml(page.imageUrl)}">` : '';
  const structuredData = schema ? `<script type="application/ld+json">${schema}</script>` : '';
  const links = linkList(page?.links ?? []);

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8">
    <!-- Google tag (gtag.js) -->
    <script async src="https://www.googletagmanager.com/gtag/js?id=G-3CZXJHXSWN"></script>
    <script>
      window.dataLayer = window.dataLayer || [];
      function gtag(){dataLayer.push(arguments);}
      gtag('js', new Date());
      gtag('config', 'G-3CZXJHXSWN');
    </script>
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="description" content="${escapeHtml(pageDescription)}">
    <meta name="robots" content="${robots}">
    ${canonicalTag}
    <meta property="og:site_name" content="Sapphic Lists">
    <meta property="og:type" content="${page?.schema?.['@type'] === 'Article' ? 'article' : 'website'}">
    <meta property="og:title" content="${escapeHtml(title)}">
    <meta property="og:description" content="${escapeHtml(pageDescription)}">
    ${canonical ? `<meta property="og:url" content="${escapeHtml(canonical)}">` : ''}
    ${socialImage}
    <meta name="twitter:card" content="${page?.imageUrl ? 'summary_large_image' : 'summary'}">
    <meta name="twitter:title" content="${escapeHtml(title)}">
    <meta name="twitter:description" content="${escapeHtml(pageDescription)}">
    <link rel="icon" href="/favicon.svg" type="image/svg+xml">
    <title>${escapeHtml(title)}</title>
    ${structuredData}
    <style>html{background:#edf2e9;color:#171817;font-family:Inter,ui-sans-serif,system-ui,sans-serif}body{margin:0}.seoSnapshot{box-sizing:border-box;max-width:900px;margin:0 auto;padding:48px 24px}.seoSnapshot a{color:#a92840}.seoSnapshot img{display:block;max-width:220px;max-height:320px;object-fit:cover;border-radius:10px}.seoSnapshot .eyebrow{color:#a92840;font-size:.8rem;font-weight:800;text-transform:uppercase}.seoSnapshot h1{font-size:clamp(2rem,5vw,3.6rem);line-height:1.05}.seoSnapshot p,.seoSnapshot li{line-height:1.6}.seoSnapshot ul{padding-left:1.3rem}.seoSnapshot nav{margin-bottom:30px}</style>
  </head>
  <body>
    <div id="root"><main class="seoSnapshot" data-seo-snapshot><nav><a href="/">Sapphic Lists</a> · <a href="/books">Books</a> · <a href="/movies">Movies</a> · <a href="/tv">TV</a> · <a href="/acg">ACG</a> · <a href="/anime">Anime</a> · <a href="/manga">Manga</a> · <a href="/manhwa">Manhwa</a> · <a href="/games">Games</a> · <a href="/music">Music</a> · <a href="/discover">Discover</a> · <a href="/collections">Collections</a></nav>${image}<p class="eyebrow">${escapeHtml(page?.eyebrow || 'Sapphic Lists')}</p><h1>${escapeHtml(heading)}</h1><p>${escapeHtml(copy)}</p>${links}<p><a href="/">Browse the Sapphic Lists catalog</a></p></main></div>
    ${clientBootstrap()}
  </body>
</html>`;
}

export default async function handler(request, response) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.setHeader('Allow', 'GET, HEAD');
    return response.status(405).send('Method not allowed');
  }

  const hostname = requestHostname(request);
  const productionHost = hostname === 'sapphiclist.com' || hostname === 'www.sapphiclist.com';
  const route = queryValue(request, 'route');
  const identifier = queryValue(request, 'id');

  let page;
  let status = 200;
  try {
    page = STATIC_PAGES[route] ? await loadStaticPage(route) : await loadDynamicPage(route, identifier);
    if (!page) status = 404;
  } catch {
    status = 503;
    page = {
      status,
      indexable: false,
      title: 'Sapphic Lists Temporarily Unavailable',
      description: 'This Sapphic Lists page is temporarily unavailable. Please try again shortly.',
      eyebrow: 'Sapphic Lists',
      heading: 'This page is temporarily unavailable',
      copy: 'Please try again shortly.',
      links: [],
    };
  }

  if (status === 404) {
    page = {
      status,
      indexable: false,
      title: 'Page Not Found | Sapphic Lists',
      description: 'The requested Sapphic Lists page could not be found.',
      eyebrow: '404',
      heading: 'Page not found',
      copy: 'The page may have moved or may no longer be available.',
      links: [],
    };
  }

  if (page.redirectPath) {
    response.setHeader('Location', page.redirectPath);
    response.setHeader('X-Robots-Tag', 'noindex, nofollow');
    response.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600');
    response.setHeader('Vary', 'Host');
    return response.status(308).send('');
  }

  const body = renderDocument(page, productionHost);
  response.setHeader('Content-Type', 'text/html; charset=utf-8');
  response.setHeader('X-Robots-Tag', page.indexable && productionHost && status === 200 ? 'index, follow' : 'noindex, nofollow');
  response.setHeader('Cache-Control', status === 200 ? 'public, max-age=0, s-maxage=60, stale-while-revalidate=600' : 'no-store');
  response.setHeader('Vary', 'Host');
  return response.status(status).send(request.method === 'HEAD' ? '' : body);
}

export { loadDynamicPage, renderDocument };
