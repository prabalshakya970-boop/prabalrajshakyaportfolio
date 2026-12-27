// Everything in /admin that is not one content type. Routed by
// ?op=status|storage|messages|media|history|revision|export (GET) or
// ?op=import|sync-text|backup-images|preview|upload|media-delete|message-read|message-delete (POST).
const { isAuthenticated } = require('./_auth');
const { checkAccess } = require('./_github');
const { readSiteText, textStatus, backupText, imageStatus, backupImages, PREFIX } = require('./_backup');
const { getState, load, importFromGithub, listRevisions, getRevision, getScheduleRun } = require('./_store');
const { storeImage, listMedia, deleteMedia } = require('./_media');
const { renderPostPage } = require('./_post-template');
const { renderStandalonePage } = require('./_page-template');
const { withSiteChrome } = require('./_chrome');
const db = require('./_supabase');

const MESSAGES_PER_PAGE = 200;
// A post is due at midnight in Nepal and the first run ends by 9:45 AM.
const OVERDUE_AFTER_MS = 10 * 60 * 60 * 1000;
const UUID_RE = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

async function handleStatus(req, res) {
  const state = await getState();
  const hasTables = state === 'supabase' || state === 'needs-import';
  const unread = hasTables ? await db.select('messages', 'select=id&is_read=eq.false&limit=100') : [];
  // Publishing and scheduling both need GitHub, so say so before they fail.
  const github = await checkAccess().then((expiresAt) => ({ ok: true, expiresAt }), (err) => ({ ok: false, error: err.message }));
  let overdue = [];
  if (github.ok || state === 'supabase') {
    const cutoff = Date.now() - OVERDUE_AFTER_MS;
    overdue = (await load('posts')).items
      .filter((p) => p.status === 'scheduled' && Date.parse(p.scheduledDate) < cutoff)
      .map((p) => ({ slug: p.slug, title: p.title }));
  }
  res.status(200).json({ state, unread: unread.length, github, overdue, lastRun: await getScheduleRun() });
}

// What is stored in Supabase, and whether its copy of the page text matches the site.
async function handleStorage(req, res) {
  const state = await getState();
  if (state !== 'supabase') {
    res.status(200).json({ state });
    return;
  }
  const counts = {};
  const tables = { posts: 'slug', pages: 'slug', case_studies: 'slug', messages: 'id' };
  for (const [table, key] of Object.entries(tables)) counts[table] = (await db.select(table, `select=${key}&limit=1000`)).length;
  counts.uploads = (await db.select('media', 'select=path&limit=1000')).filter((m) => !m.path.startsWith(PREFIX)).length;
  const text = await textStatus();
  const images = await imageStatus();
  res.status(200).json({
    state,
    counts,
    text: { total: text.total, outdated: Object.keys(text.outdated).length },
    images: { total: images.total, missing: images.missing.length },
  });
}

// Renders exactly what publishing would produce, without saving anything.
async function handlePreview(req, res) {
  const { kind, item } = req.body || {};
  if (!item || typeof item !== 'object') {
    res.status(400).json({ error: 'Nothing to preview.' });
    return;
  }
  const draft = { ...item, title: item.title || 'Untitled', slug: item.slug || 'preview', updatedAt: new Date().toISOString() };
  let html;
  if (kind === 'page') {
    html = renderStandalonePage(draft);
  } else {
    const { items: posts } = await load('posts');
    html = renderPostPage(kind === 'caseStudy' ? { ...draft, kind: 'case-study' } : draft, posts);
  }
  res.status(200).json({ html: await withSiteChrome(html) });
}

async function handleExport(req, res) {
  const backup = { exportedAt: new Date().toISOString() };
  for (const name of ['posts', 'pages', 'caseStudies']) backup[name] = (await load(name)).items;
  if ((await getState()) === 'supabase') {
    backup.siteContent = await db.select('site_content', 'select=*&order=id.asc');
    backup.messages = await db.select('messages', 'select=id,name,email,phone,website,message,source,is_read,created_at&order=created_at.desc');
  }
  res.status(200).json(backup);
}

async function handleImport(req, res) {
  const state = await getState();
  if (state !== 'needs-import') {
    const reasons = {
      supabase: 'Content has already been imported.',
      github: 'Add SUPABASE_URL and SUPABASE_SECRET_KEY in Vercel and redeploy first.',
      'schema-missing': 'Run supabase/schema.sql in the Supabase SQL Editor first.',
    };
    res.status(400).json({ error: reasons[state] });
    return;
  }
  res.status(200).json({ ok: true, counts: await importFromGithub(await readSiteText()) });
}

module.exports = async (req, res) => {
  const secret = process.env.CMS_SECRET;
  if (!secret || !isAuthenticated(req, secret)) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }
  const op = `${req.method} ${(req.query && req.query.op) || ''}`;
  const body = req.body || {};
  try {
    if (op === 'GET status') {
      await handleStatus(req, res);
    } else if (op === 'GET storage') {
      await handleStorage(req, res);
    } else if (op === 'POST sync-text') {
      await backupText();
      res.status(200).json({ ok: true });
    } else if (op === 'POST backup-images') {
      if ((await getState()) !== 'supabase') res.status(400).json({ error: 'Import your content into Supabase first.' });
      else res.status(200).json(await backupImages());
    } else if (op === 'GET export') {
      await handleExport(req, res);
    } else if (op === 'GET media') {
      res.status(200).json({ media: await listMedia() });
    } else if (op === 'GET history') {
      res.status(200).json({ revisions: await listRevisions() });
    } else if (op === 'GET revision' && /^\d{1,15}$/.test(req.query.id)) {
      const revision = await getRevision(req.query.id);
      if (revision) res.status(200).json({ revision });
      else res.status(404).json({ error: 'That version no longer exists.' });
    } else if (op === 'POST preview') {
      await handlePreview(req, res);
    } else if (op === 'POST media-delete') {
      await deleteMedia(String(body.path));
      res.status(200).json({ ok: true });
    } else if (op === 'GET messages') {
      const offset = /^\d{1,7}$/.test(req.query.offset) ? req.query.offset : 0;
      const messages = await db.select(
        'messages',
        `select=id,name,email,phone,website,message,source,is_read,created_at&order=created_at.desc,id.desc&limit=${MESSAGES_PER_PAGE}&offset=${offset}`
      );
      res.status(200).json({ messages, hasMore: messages.length === MESSAGES_PER_PAGE });
    } else if (op === 'POST import') {
      await handleImport(req, res);
    } else if (op === 'POST message-read' && UUID_RE.test(body.id)) {
      await db.update('messages', `id=eq.${body.id}`, { is_read: !!body.isRead });
      res.status(200).json({ ok: true });
    } else if (op === 'POST message-delete' && UUID_RE.test(body.id)) {
      await db.remove('messages', `id=eq.${body.id}`);
      res.status(200).json({ ok: true });
    } else if (op === 'POST upload') {
      res.status(200).json({ ok: true, path: await storeImage(body.name, body.dataUrl) });
    } else {
      res.status(400).json({ error: 'Unknown operation.' });
    }
  } catch (err) {
    res.status(err.userError ? err.status : 500).json({ error: err.message || 'Request failed.' });
  }
};
