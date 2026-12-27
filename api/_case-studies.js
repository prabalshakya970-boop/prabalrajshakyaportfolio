const { SITE_ORIGIN } = require('./_posts');
const { load, save } = require('./_store');

const INDEX_PATH = 'case-studies/index.html';

async function loadAllCaseStudies() {
  const { items, version } = await load('caseStudies');
  return { caseStudies: items, version };
}

const saveAllCaseStudies = (items, version, message) => save('caseStudies', items, version, message);

function publishedCaseStudies(items) {
  return (items || [])
    .filter((c) => c.status === 'published')
    .sort((a, b) => new Date(b.publishDate) - new Date(a.publishDate));
}

function escapeHtml(s) {
  return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function renderCard(c) {
  const media = c.coverImage
    ? `<div class="post-card-media"><img src="${escapeHtml(c.coverImage)}" alt="${escapeHtml(c.coverAlt || c.title)}" width="1200" height="630" loading="lazy" decoding="async"></div>`
    : '';
  return `
          <a class="post-card is-live" href="${c.slug}/">
            ${media}
            <div class="post-card-body">
              <span class="post-badge live">Read now</span>
              <h3>${escapeHtml(c.title)}</h3>
              <p>${escapeHtml(c.excerpt)}</p>
              <div class="post-card-meta"><span>${escapeHtml(c.category || 'Case study')} &middot; ${escapeHtml(c.readTime)}</span></div>
            </div>
          </a>`;
}

// Rebuild the card grid and the ItemList schema inside the case studies index.
function applyCaseStudyIndex(html, items) {
  const live = publishedCaseStudies(items);
  const grid = live.map(renderCard).join('') || '\n          <p>New case studies are on the way.</p>';
  const gridRe = /(<!--case-grid-->)[\s\S]*?(<!--\/case-grid-->)/;
  if (!gridRe.test(html)) throw new Error(`${INDEX_PATH} is missing its case-grid markers.`);

  let next = html.replace(gridRe, (_m, open, close) => `${open}${grid}\n          ${close}`);
  next = next.replace(/(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/, (_m, open, json, close) => {
    const schema = JSON.parse(json);
    const page = (schema['@graph'] || []).find((n) => n['@type'] === 'CollectionPage');
    if (page) {
      page.mainEntity = {
        '@type': 'ItemList',
        itemListElement: live.map((c, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          url: `${SITE_ORIGIN}/case-studies/${c.slug}/`,
          name: c.title,
        })),
      };
    }
    return `${open}\n${JSON.stringify(schema, null, 2).replace(/</g, '\\u003c')}\n  ${close}`;
  });
  return next;
}

module.exports = { INDEX_PATH, loadAllCaseStudies, saveAllCaseStudies, publishedCaseStudies, applyCaseStudyIndex };
