const { getFile, getSha, putFile } = require('./_github');
const { loadAllPosts, savePublicIndex } = require('./_posts');
const { loadAllPages } = require('./_pages');
const { INDEX_PATH: CASE_INDEX_PATH, loadAllCaseStudies, applyCaseStudyIndex } = require('./_case-studies');
const { withSiteChrome } = require('./_chrome');
const { buildSitemap, buildRss, buildLlmsTxt } = require('./_seo-files');

// Sitemap needs posts, pages and case studies regardless of which one changed, so this
// always reloads both fresh rather than trusting a caller-supplied list.
// The exception is `pendingPosts`: the scheduler passes posts it has not saved yet.
async function regenerateDerivedFiles(pendingPosts) {
  const posts = pendingPosts || (await loadAllPosts()).posts;
  const { pages } = await loadAllPages();
  const { caseStudies } = await loadAllCaseStudies();

  await savePublicIndex(posts);

  const sitemapSha = await getSha('sitemap.xml');
  await putFile('sitemap.xml', buildSitemap(posts, pages, caseStudies), sitemapSha || undefined, 'Update sitemap.xml');

  const rssSha = await getSha('rss.xml');
  await putFile('rss.xml', buildRss(posts), rssSha || undefined, 'Update rss.xml');

  const llmsSha = await getSha('llms.txt');
  await putFile('llms.txt', await withSiteChrome(buildLlmsTxt(posts, pages, caseStudies)), llmsSha || undefined, 'Update llms.txt');

  const caseIndex = await getFile(CASE_INDEX_PATH);
  const nextCaseIndex = applyCaseStudyIndex(caseIndex.content, caseStudies);
  if (nextCaseIndex !== caseIndex.content) {
    await putFile(CASE_INDEX_PATH, nextCaseIndex, caseIndex.sha, 'Update case studies index');
  }
}

module.exports = { regenerateDerivedFiles };
