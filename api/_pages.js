const { load, save } = require('./_store');

// Slugs that would collide with real paths already used by the site/deployment.
const RESERVED_SLUGS = new Set([
  'admin', 'api', 'blog', 'assets', 'content', 'skill-icons',
  'best-seo-expert-in-nepal', 'what-is-seo-and-how-does-it-work',
  'index', '404', 'favicon', 'robots', 'sitemap', 'rss', 'vercel', 'blog-media',
  'case-studies', 'contact', 'page-media', 'case-study-media', 'media', 'supabase', 'llms',
]);

async function loadAllPages() {
  const { items, version } = await load('pages');
  return { pages: items, sha: version };
}

const saveAllPages = (pages, sha, message) => save('pages', pages, sha, message);

module.exports = { RESERVED_SLUGS, loadAllPages, saveAllPages };
