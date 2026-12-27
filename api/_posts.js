const { getFile, putFile } = require('./_github');
const { load, save } = require('./_store');

const INDEX_PATH = 'content/posts-index.json';
const SITE_ORIGIN = 'https://www.prabalrajshakya.com.np';

function slugify(input) {
  return String(input)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function estimateReadTime(html) {
  const text = String(html || '').replace(/<[^>]+>/g, ' ');
  const words = text.split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(1, Math.round(words / 200));
  return minutes + ' min read';
}

// `sha` is an opaque version token from _store.js; pass it back to saveAllPosts.
async function loadAllPosts() {
  const { items, version } = await load('posts');
  return { posts: items, sha: version };
}

const saveAllPosts = (posts, sha, message) => save('posts', posts, sha, message);

// Images are root-relative repo paths or absolute Supabase Storage URLs.
function absoluteUrl(path) {
  return /^https?:\/\//i.test(path) ? path : SITE_ORIGIN + path;
}

// FAQ schema must match the visible questions, so it is always read from the
// article's own FAQ blocks instead of being typed a second time.
function faqFromBody(html) {
  const text = (s) =>
    s.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  const items = [];
  const re = /<div class="faq-item">\s*<h3[^>]*>([\s\S]*?)<\/h3>([\s\S]*?)<\/div>/g;
  let m;
  while ((m = re.exec(html || ''))) {
    const item = { q: text(m[1]), a: text(m[2]) };
    if (item.q && item.a) items.push(item);
  }
  return items.length ? items : undefined;
}

function cleanSources(list) {
  const out = (Array.isArray(list) ? list : [])
    .map((s) => ({ t: String((s && s.t) || '').trim(), u: String((s && s.u) || '').trim() }))
    .filter((s) => s.t && /^https?:\/\/\S+$/i.test(s.u));
  return out.length ? out : undefined;
}

function buildPublicIndex(posts) {
  return posts
    .filter((p) => p.status === 'published')
    .slice()
    .sort((a, b) => new Date(b.publishDate) - new Date(a.publishDate))
    .map((p) => ({
      slug: p.slug,
      title: p.title,
      excerpt: p.excerpt,
      coverImage: p.coverImage,
      category: p.category,
      tags: p.tags || [],
      author: p.author,
      publishDate: p.publishDate,
      readTime: p.readTime,
      url: p.url || `/blog/${p.slug}/`,
    }));
}

async function savePublicIndex(posts) {
  let sha = null;
  try {
    const existing = await getFile(INDEX_PATH);
    sha = existing.sha;
  } catch (err) {
    if (err.status !== 404) throw err;
  }
  const content = JSON.stringify(buildPublicIndex(posts), null, 2) + '\n';
  await putFile(INDEX_PATH, content, sha || undefined, 'Update posts-index.json');
}

module.exports = {
  INDEX_PATH,
  SITE_ORIGIN,
  absoluteUrl,
  slugify,
  estimateReadTime,
  faqFromBody,
  cleanSources,
  loadAllPosts,
  saveAllPosts,
  buildPublicIndex,
  savePublicIndex,
};
