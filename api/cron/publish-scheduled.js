// Publishes posts whose scheduled date has arrived. Vercel calls this several times
// a day (see vercel.json) because it never retries a failed run itself.
//
// Posts are marked "published" last. If anything fails before that they stay
// scheduled, so the next run does the whole job again.
const { putFile, getSha } = require('../_github');
const { loadAllPosts, saveAllPosts } = require('../_posts');
const { renderPostPage } = require('../_post-template');
const { withSiteChrome } = require('../_chrome');
const { regenerateDerivedFiles } = require('../_regenerate');
const { rerenderDependents } = require('../_relink');
const { recordScheduleRun, usesSupabase } = require('../_store');
const { backupText, backupImages } = require('../_backup');

async function publishDue() {
  const { posts, sha } = await loadAllPosts();
  const now = new Date();
  const due = posts.filter((p) => p.status === 'scheduled' && p.scheduledDate && new Date(p.scheduledDate) <= now);
  if (due.length === 0) return { published: 0 };

  due.forEach((p) => {
    p.status = 'published';
    p.publishDate = p.publishDate || now.toISOString();
    p.scheduledDate = null;
    p.updatedAt = now.toISOString();
  });

  for (const p of due) {
    const pagePath = `blog/${p.slug}/index.html`;
    const pageSha = await getSha(pagePath);
    await putFile(pagePath, await withSiteChrome(renderPostPage(p, posts)), pageSha || undefined, `Publish post page: ${p.title}`);
  }

  // Earlier posts that mention a post published just now get their link added.
  const slugs = due.map((p) => p.slug);
  const relinked = await rerenderDependents(slugs, posts, slugs);
  await regenerateDerivedFiles(posts);
  await saveAllPosts(posts, sha, `Auto-publish ${due.length} scheduled post(s)`);

  return { published: due.length, relinked };
}

module.exports = async (req, res) => {
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret && (req.headers.authorization || '') !== `Bearer ${cronSecret}`) {
    res.status(401).json({ error: 'Not authorized' });
    return;
  }

  try {
    const result = await publishDue();
    await recordScheduleRun({ ok: true, published: result.published });
    // Afterwards, so that a failed backup never affects publishing.
    let backup;
    try {
      if (await usesSupabase()) {
        await backupText();
        backup = await backupImages();
      }
    } catch (err) {
      console.error('Daily backup failed:', err);
      backup = { error: err.message };
    }
    res.status(200).json({ ok: true, ...result, backup });
  } catch (err) {
    console.error('Scheduled publishing failed:', err);
    const error = err.message || 'Failed to publish scheduled posts.';
    await recordScheduleRun({ ok: false, error }).catch(() => {}); // the database may be what failed
    res.status(500).json({ error });
  }
};
