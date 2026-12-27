const { isAuthenticated } = require('./_auth');
const { getFile, putFile, getHead, listFiles, commitFiles } = require('./_github');
const { FIELDS } = require('./_manifest');
const { applyFields, extractFields } = require('./_markers');
const { usesSupabase, saveSiteContent } = require('./_store');
const { applyShared, sharedValues, globalizeLinks } = require('./_chrome');

const isPage = (path) => /(^|\/)index\.html$/.test(path) && !path.startsWith('admin/');

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const secret = process.env.CMS_SECRET;
  if (!secret || !isAuthenticated(req, secret)) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }

  const values = (req.body && req.body.values) || {};
  const knownIds = new Set(FIELDS.map((f) => f.id));
  const submitted = {};
  for (const [id, val] of Object.entries(values)) {
    if (knownIds.has(id) && typeof val === 'string') {
      submitted[id] = val;
    }
  }

  if (Object.keys(submitted).length === 0) {
    res.status(400).json({ error: 'No valid fields submitted.' });
    return;
  }

  if ('contact-email' in submitted && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(submitted['contact-email'])) {
    res.status(400).json({ error: 'Please enter a valid contact email.' });
    return;
  }
  if ('contact-phone' in submitted && submitted['contact-phone'].replace(/\D/g, '').length < 7) {
    res.status(400).json({ error: 'Please enter a valid contact phone number.' });
    return;
  }

  try {
    const fields = FIELDS.filter((f) => f.id in submitted);
    const shared = {};
    for (const f of fields.filter((x) => x.everywhere)) shared[f.id] = globalizeLinks(submitted[f.id]);
    const changesEveryPage = Object.keys(shared).length > 0;

    // Everything is read from one commit, so the pages cannot change halfway.
    const head = await getHead();
    const paths = new Set(fields.flatMap((f) => [f.file, ...(f.alsoIn || [])]));
    if (changesEveryPage) (await listFiles(head)).forEach((f) => { if (isPage(f.path) || f.path === 'llms.txt') paths.add(f.path); });
    const files = await Promise.all([...paths].map(async (path) => ({ path, ...(await getFile(path, head)) })));
    const oldContact = changesEveryPage ? sharedValues(files.find((f) => f.path === 'index.html').content) : {};

    const previous = {};
    const saved = {};
    const changedFiles = [];
    for (const { path, content, sha } of files) {
      const own = {};
      for (const f of fields) if (!f.everywhere && (f.file === path || (f.alsoIn || []).includes(path))) own[f.id] = submitted[f.id];
      let next = applyFields(content, own);
      if (changesEveryPage) next = applyShared(next, shared, oldContact);

      const primary = fields.filter((f) => f.file === path);
      const before = extractFields(content, primary);
      for (const f of primary) if (f.id in before) previous[f.id] = { value: before[f.id], label: `${f.page}: ${f.label}` };
      Object.assign(saved, extractFields(next, primary));
      if (next !== content) changedFiles.push({ path, content: next, sha });
    }
    const message = `Update content via CMS: ${Object.keys(submitted).join(', ')}`;
    if (changedFiles.length === 1) await putFile(changedFiles[0].path, changedFiles[0].content, changedFiles[0].sha, message);
    else if (changedFiles.length) await commitFiles(head, changedFiles, message);
    const updatedFiles = changedFiles.map((f) => f.path);

    // The page file is what visitors get and what /admin reads back, so it is
    // written first. A failed Supabase copy is reported, not treated as a lost edit.
    let warning;
    try {
      if (await usesSupabase()) await saveSiteContent(saved, previous);
    } catch (err) {
      warning = `Saved to the site, but not copied to Supabase: ${err.message}`;
    }
    res.status(200).json({ ok: true, updatedFiles, warning });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to save content.' });
  }
};
