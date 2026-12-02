// يجمع AniList (أنمي ومانجا ومانهوا) وTMDB (أفلام ومسلسلات) بشكل موحّد.
const TTL = 10 * 60 * 1000;
const cache = new Map();
async function cached(key, fn) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.t < TTL) return hit.v;
  const v = await fn();
  cache.set(key, { t: Date.now(), v });
  if (cache.size > 300) cache.delete(cache.keys().next().value);
  return v;
}

const clean = (s) =>
  String(s || '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim().slice(0, 600);

/* ---------- AniList ---------- */
const AL_SORT = { trend: 'TRENDING_DESC', season: 'START_DATE_DESC', pop: 'POPULARITY_DESC', top: 'SCORE_DESC' };
const AL_QUERY = `query($page:Int,$type:MediaType,$sort:[MediaSort],$search:String){
  Page(page:$page,perPage:24){
    pageInfo{hasNextPage}
    media(type:$type,sort:$sort,search:$search,isAdult:false,status_not:NOT_YET_RELEASED){
      id format countryOfOrigin episodes chapters seasonYear startDate{year} averageScore
      title{romaji english} coverImage{large} description(asHtml:false) genres
    }
  }
}`;

function alItem(m, cat) {
  const manga = cat === 'manga';
  return {
    id: (manga ? 'm' : 'a') + m.id,
    cat,
    name: m.title.english || m.title.romaji,
    year: m.seasonYear || m.startDate?.year || 0,
    rate: m.averageScore ? +(m.averageScore / 10).toFixed(1) : 0,
    type: manga
      ? ({ KR: 'مانهوا', CN: 'مانهوا', TW: 'مانهوا' }[m.countryOfOrigin] || 'مانجا')
      : (m.format === 'MOVIE' ? 'فيلم أنمي' : 'أنمي'),
    cover: m.coverImage?.large || '',
    eps: m.format === 'MOVIE' ? 1 : (manga ? m.chapters : m.episodes) || 0,
    desc: clean(m.description),
    genres: (m.genres || []).slice(0, 4)
  };
}

async function anilist(type, sort, q, page) {
  const r = await fetch('https://graphql.anilist.co', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      query: AL_QUERY,
      variables: { page, type, sort: q ? ['SEARCH_MATCH'] : [AL_SORT[sort]], search: q || undefined }
    })
  });
  if (!r.ok) throw new Error('AniList ' + r.status);
  const j = await r.json();
  if (j.errors) throw new Error(j.errors[0].message);
  const p = j.data.Page;
  return { items: p.media.map((m) => alItem(m, type === 'ANIME' ? 'anime' : 'manga')), more: p.pageInfo.hasNextPage };
}

/* ---------- TMDB ---------- */
const GENRES = { 28: 'Action', 12: 'Adventure', 16: 'Animation', 35: 'Comedy', 80: 'Crime', 99: 'Documentary', 18: 'Drama', 10751: 'Family', 14: 'Fantasy', 36: 'History', 27: 'Horror', 10402: 'Music', 9648: 'Mystery', 10749: 'Romance', 878: 'Sci-Fi', 53: 'Thriller', 10752: 'War', 37: 'Western', 10759: 'Action & Adventure', 10765: 'Sci-Fi & Fantasy', 10768: 'War & Politics' };
const TM = 'https://api.themoviedb.org/3';

async function tmdb(p, params) {
  const key = process.env.TMDB_API_KEY;
  if (!key) throw Object.assign(new Error('TMDB_API_KEY غير مضبوط في ملف .env'), { status: 503 });
  const u = new URL(TM + p);
  u.search = new URLSearchParams({ language: 'en-US', ...params });
  const headers = {};
  if (key.length > 50) headers.Authorization = 'Bearer ' + key; // رمز v4
  else u.searchParams.set('api_key', key); // مفتاح v3
  const r = await fetch(u, { headers });
  if (!r.ok) throw new Error('TMDB ' + r.status);
  return r.json();
}

function tmItem(m, kind) {
  const tv = kind === 'tv';
  return {
    id: (tv ? 'tv' : 'mv') + m.id,
    cat: 'movies',
    name: m.title || m.name,
    year: +(m.release_date || m.first_air_date || '0').slice(0, 4) || 0,
    rate: m.vote_average ? +m.vote_average.toFixed(1) : 0,
    type: tv ? 'مسلسل' : 'فيلم',
    cover: m.poster_path ? 'https://image.tmdb.org/t/p/w342' + m.poster_path : '',
    eps: tv ? 0 : 1,
    desc: clean(m.overview),
    genres: (m.genre_ids || []).map((g) => GENRES[g]).filter(Boolean).slice(0, 4)
  };
}

async function movies(sort, q, page) {
  const today = new Date().toISOString().slice(0, 10);
  const kinds = ['movie', 'tv'];
  const rs = await Promise.all(
    kinds.map((k) => {
      if (q) return tmdb(`/search/${k}`, { query: q, page });
      if (sort === 'trend') return tmdb(`/trending/${k}/week`, { page });
      if (sort === 'pop') return tmdb(`/${k}/popular`, { page });
      if (sort === 'top') return tmdb(`/${k}/top_rated`, { page });
      return tmdb(`/discover/${k}`, k === 'tv'
        ? { sort_by: 'first_air_date.desc', 'first_air_date.lte': today, 'vote_count.gte': 20, page }
        : { sort_by: 'primary_release_date.desc', 'primary_release_date.lte': today, 'vote_count.gte': 50, page });
    })
  );
  const a = rs[0].results.map((m) => tmItem(m, 'movie'));
  const b = rs[1].results.map((m) => tmItem(m, 'tv'));
  const items = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) { if (a[i]) items.push(a[i]); if (b[i]) items.push(b[i]); }
  if (!q && sort === 'top') items.sort((x, y) => y.rate - x.rate);
  if (!q && sort === 'season') items.sort((x, y) => y.year - x.year);
  return { items, more: rs.some((r) => page < r.total_pages) };
}

/* ---------- الواجهة الموحّدة ---------- */
async function one(type, sort, q, page) {
  if (type === 'movies') return movies(sort, q, page);
  return anilist(type === 'manga' ? 'MANGA' : 'ANIME', sort, q, page);
}

export async function catalog({ type = 'anime', sort = 'trend', q = '', page = 1 }) {
  page = Math.max(1, Math.min(+page || 1, 50));
  q = String(q).trim().slice(0, 80);
  if (!AL_SORT[sort]) sort = 'trend';
  const key = [type, sort, q, page].join('|');
  return cached(key, async () => {
    if (type === 'all') {
      const rs = await Promise.allSettled(['anime', 'manga', 'movies'].map((t) => one(t, sort, q, page)));
      const ok = rs.filter((r) => r.status === 'fulfilled').map((r) => r.value);
      if (!ok.length) throw rs[0].reason;
      return { items: ok.flatMap((r) => r.items), more: ok.some((r) => r.more) };
    }
    if (!['anime', 'manga', 'movies'].includes(type)) throw Object.assign(new Error('نوع غير معروف'), { status: 400 });
    return one(type, sort, q, page);
  });
}
