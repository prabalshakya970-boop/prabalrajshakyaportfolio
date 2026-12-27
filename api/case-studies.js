// Routed by ?op=list|save|delete (GET for list, POST for the rest).
const { isAuthenticated } = require('./_auth');
const { putFile, deleteFile, getSha } = require('./_github');
const { slugify, estimateReadTime, loadAllPosts } = require('./_posts');
const { loadAllCaseStudies, saveAllCaseStudies } = require('./_case-studies');
const { renderPostPage } = require('./_post-template');
const { withSiteChrome } = require('./_chrome');
const { regenerateDerivedFiles } = require('./_regenerate');

const pagePathFor = (slug) => `case-studies/${slug}/index.html`;

async function removePage(slug, title) {
  const sha = await getSha(pagePathFor(slug));
  if (sha) await deleteFile(pagePathFor(slug), sha, `Remove case study page: ${title}`);
}

async function handleList(req, res) {
  const { caseStudies } = await loadAllCaseStudies();
  res.status(200).json({ caseStudies });
}

async function handleSave(req, res) {
  const { caseStudy: input, action, originalSlug } = req.body || {};
  if (!input || typeof input.title !== 'string' || !input.title.trim()) {
    res.status(400).json({ error: 'A title is required.' });
    return;
  }
  if (action !== 'draft' && action !== 'publish') {
    res.status(400).json({ error: 'Invalid action.' });
    return;
  }
  const clientUrl = String(input.clientUrl || '').trim();
  if (clientUrl && !/^https?:\/\/\S+$/i.test(clientUrl)) {
    res.status(400).json({ error: 'The client website must start with http:// or https://.' });
    return;
  }

  const { caseStudies, version } = await loadAllCaseStudies();
  const slug = originalSlug || slugify(input.slug || input.title);
  if (!slug) {
    res.status(400).json({ error: 'Could not derive a valid URL slug from the title.' });
    return;
  }
  const index = caseStudies.findIndex((c) => c.slug === slug);
  if (originalSlug && index === -1) {
    res.status(404).json({ error: 'Case study not found.' });
    return;
  }
  if (!originalSlug && index !== -1) {
    res.status(400).json({ error: 'A case study with this URL slug already exists.' });
    return;
  }

  const existing = index === -1 ? {} : caseStudies[index];
  const now = new Date().toISOString();
  const status = action === 'publish' ? 'published' : 'draft';
  const str = (v) => String(v || '').trim();
  const next = {
    ...existing,
    slug,
    title: input.title.trim(),
    clientName: str(input.clientName),
    clientUrl,
    metaTitle: str(input.metaTitle) || input.title.trim(),
    metaDescription: str(input.metaDescription) || str(input.excerpt),
    excerpt: str(input.excerpt),
    coverImage: str(input.coverImage),
    coverAlt: str(input.coverAlt) || undefined,
    category: str(input.category),
    author: existing.author || 'Prabal Raj Shakya',
    body: String(input.body || ''),
    readTime: estimateReadTime(input.body),
    status,
    publishDate: existing.publishDate || (status === 'published' ? now : null),
    createdAt: existing.createdAt || now,
    updatedAt: now,
  };
  if (index === -1) caseStudies.push(next);
  else caseStudies[index] = next;

  await saveAllCaseStudies(caseStudies, version, `${originalSlug ? 'Update' : 'Create'} case study: ${next.title}`);

  const wasLive = existing.status === 'published';
  if (status === 'published') {
    const { posts } = await loadAllPosts();
    const sha = await getSha(pagePathFor(slug));
    await putFile(pagePathFor(slug), await withSiteChrome(renderPostPage({ ...next, kind: 'case-study' }, posts)), sha || undefined, `Publish case study: ${next.title}`);
  } else if (wasLive) {
    await removePage(slug, next.title);
  }
  if (status === 'published' || wasLive) await regenerateDerivedFiles();

  res.status(200).json({ ok: true, caseStudy: next });
}

async function handleDelete(req, res) {
  const { slug } = req.body || {};
  const { caseStudies, version } = await loadAllCaseStudies();
  const index = caseStudies.findIndex((c) => c.slug === slug);
  if (index === -1) {
    res.status(404).json({ error: 'Case study not found.' });
    return;
  }
  const [removed] = caseStudies.splice(index, 1);
  await saveAllCaseStudies(caseStudies, version, `Delete case study: ${removed.title}`);
  await removePage(slug, removed.title);
  await regenerateDerivedFiles();
  res.status(200).json({ ok: true });
}

module.exports = async (req, res) => {
  const secret = process.env.CMS_SECRET;
  if (!secret || !isAuthenticated(req, secret)) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }
  const op = (req.query && req.query.op) || (req.method === 'GET' ? 'list' : null);
  try {
    if (req.method === 'GET' && op === 'list') return await handleList(req, res);
    if (req.method === 'POST' && op === 'save') return await handleSave(req, res);
    if (req.method === 'POST' && op === 'delete') return await handleDelete(req, res);
    res.status(400).json({ error: 'Unknown operation.' });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Request failed.' });
  }
};
