// Where posts, pages and case studies live.
//
// "github"   - JSON files under content/. Used until Supabase is set up AND the
//              existing content has been imported, so the CMS never goes blank
//              halfway through setup.
// "supabase" - Postgres tables (see supabase/schema.sql).
//
// If Supabase is live but unreachable we fail loudly instead of falling back to
// the JSON files: by then they are out of date.
const { getFile, putFile } = require('./_github');
const db = require('./_supabase');

const text = (column) => ({ column, kind: 'text' });
const optionalText = (column) => ({ column, kind: 'optionalText' });
const optionalJson = (column) => ({ column, kind: 'optionalJson' });
const date = (column) => ({ column, kind: 'date' });
const flag = (column) => ({ column, kind: 'flag' });

const COLLECTIONS = {
  posts: {
    table: 'posts',
    file: 'content/posts.json',
    fields: {
      slug: text('slug'), title: text('title'), metaTitle: text('meta_title'), metaDescription: text('meta_description'),
      excerpt: text('excerpt'), coverImage: text('cover_image'), coverAlt: optionalText('cover_alt'),
      category: text('category'), tags: { column: 'tags', kind: 'list' }, author: text('author'),
      authorTitle: optionalText('author_title'), body: text('body'), faq: optionalJson('faq'), sources: optionalJson('sources'),
      readTime: text('read_time'), status: text('status'), publishDate: date('publish_date'),
      scheduledDate: date('scheduled_date'), url: text('url'), external: flag('external'),
      createdAt: date('created_at'), updatedAt: date('updated_at'),
    },
  },
  pages: {
    table: 'pages',
    file: 'content/pages.json',
    fields: {
      slug: text('slug'), title: text('title'), metaTitle: text('meta_title'), metaDescription: text('meta_description'),
      eyebrow: text('eyebrow'), lead: text('lead'), heroImage: text('hero_image'), body: text('body'),
      ctaHeading: text('cta_heading'), ctaSubtext: text('cta_subtext'), status: text('status'), external: flag('external'),
      createdAt: date('created_at'), updatedAt: date('updated_at'),
    },
  },
  caseStudies: {
    table: 'case_studies',
    file: 'content/case-studies.json',
    fields: {
      slug: text('slug'), title: text('title'), clientName: text('client_name'), clientUrl: text('client_url'),
      metaTitle: text('meta_title'), metaDescription: text('meta_description'), excerpt: text('excerpt'),
      coverImage: text('cover_image'), coverAlt: optionalText('cover_alt'), category: text('category'),
      author: text('author'), body: text('body'), readTime: text('read_time'), status: text('status'),
      publishDate: date('publish_date'), createdAt: date('created_at'), updatedAt: date('updated_at'),
    },
  },
};

function toRow(collection, item) {
  const row = {};
  const extra = {};
  for (const [name, { column, kind }] of Object.entries(collection.fields)) {
    const v = item[name];
    if (kind === 'date' || kind === 'optionalJson') row[column] = v || null;
    else if (kind === 'list') row[column] = v || [];
    else if (kind === 'flag') row[column] = !!v;
    else row[column] = v === undefined || v === null ? '' : String(v);
  }
  // Never lose a property just because it has no column yet.
  for (const [name, v] of Object.entries(item)) {
    if (!(name in collection.fields) && v !== undefined) extra[name] = v;
  }
  row.extra = extra;
  const now = new Date().toISOString();
  row.created_at = row.created_at || now;
  row.updated_at = row.updated_at || now;
  return row;
}

function fromRow(collection, row) {
  const item = {};
  for (const [name, { column, kind }] of Object.entries(collection.fields)) {
    const v = row[column];
    if (kind === 'date') item[name] = v ? new Date(v).toISOString() : null;
    else if (kind === 'optionalJson' || kind === 'optionalText' || kind === 'flag') {
      if (v) item[name] = v;
    } else item[name] = v;
  }
  return Object.assign(item, row.extra || {});
}

let importedCache = false;

// 'github' | 'schema-missing' | 'needs-import' | 'supabase'
async function getState() {
  if (!db.isConfigured()) return 'github';
  if (importedCache) return 'supabase';
  try {
    const rows = await db.select('cms_meta', 'select=value&key=eq.imported_at');
    if (!rows.length) return 'needs-import';
    importedCache = true;
    return 'supabase';
  } catch (err) {
    // PGRST205 / 42P01: the table does not exist, i.e. schema.sql was not run.
    if (err.code === 'PGRST205' || err.code === '42P01') return 'schema-missing';
    throw err;
  }
}

async function usesSupabase() {
  return (await getState()) === 'supabase';
}

async function loadFromGithub(collection) {
  try {
    const { content, sha } = await getFile(collection.file);
    return { items: JSON.parse(content || '[]'), version: sha };
  } catch (err) {
    if (err.status === 404) return { items: [], version: null };
    throw err;
  }
}

// `version` is opaque to callers: hand it back to save() unchanged. For GitHub it
// is the file sha; for Supabase it is a snapshot of the loaded rows, so save()
// writes only what changed and leaves other rows alone.
async function load(name) {
  const collection = COLLECTIONS[name];
  if (!(await usesSupabase())) return loadFromGithub(collection);
  const rows = await db.select(collection.table, 'select=*&order=created_at.asc,slug.asc');
  const items = rows.map((r) => fromRow(collection, r));
  return { items, version: new Map(items.map((i) => [i.slug, JSON.stringify(toRow(collection, i))])) };
}

async function save(name, items, version, message) {
  const collection = COLLECTIONS[name];
  if (!(await usesSupabase())) {
    const result = await putFile(collection.file, JSON.stringify(items, null, 2) + '\n', version || undefined, message);
    return result.content.sha;
  }
  const before = version instanceof Map ? version : new Map();
  const rows = items.map((i) => toRow(collection, i));
  const changed = rows.filter((r) => before.get(r.slug) !== JSON.stringify(r));
  const kept = new Set(rows.map((r) => r.slug));
  const removed = [...before.keys()].filter((slug) => !kept.has(slug));
  // Keep the outgoing version first: if that fails, nothing has been overwritten.
  const replaced = changed.map((r) => r.slug).filter((slug) => before.has(slug)).concat(removed);
  await addRevisions(replaced.map((slug) => {
    const data = JSON.parse(before.get(slug));
    return { collection: name, slug, title: data.title, data };
  }));
  if (changed.length) await db.upsert(collection.table, 'slug', changed);
  for (const slug of removed) await db.remove(collection.table, `slug=eq.${encodeURIComponent(slug)}`);
  return null;
}

// One-time copy of the JSON files and page text into Supabase. The marker row is
// written last, so an interrupted import can simply be run again.
async function importFromGithub(siteValues) {
  const counts = {};
  for (const [name, collection] of Object.entries(COLLECTIONS)) {
    const { items } = await loadFromGithub(collection);
    if (items.length) await db.upsert(collection.table, 'slug', items.map((i) => toRow(collection, i)));
    counts[name] = items.length;
  }
  await saveSiteContent(siteValues);
  counts.siteContent = Object.keys(siteValues).length;
  await db.upsert('cms_meta', 'key', [{ key: 'imported_at', value: new Date().toISOString() }]);
  return counts;
}

// Outcome of the latest scheduler run, shown in /admin.
async function recordScheduleRun(result) {
  if (!(await usesSupabase())) return;
  await db.upsert('cms_meta', 'key', [{ key: 'last_schedule_run', value: JSON.stringify({ at: new Date().toISOString(), ...result }) }]);
}

async function getScheduleRun() {
  if (!(await usesSupabase())) return null;
  const [row] = await db.select('cms_meta', 'select=value&key=eq.last_schedule_run');
  return row ? JSON.parse(row.value) : null;
}

async function addRevisions(rows) {
  if (rows.length) await db.insert('revisions', rows);
}

async function listRevisions() {
  return db.select('revisions', 'select=id,collection,slug,title,created_at&order=id.desc&limit=150');
}

// One stored version, in the same shape the editors use.
async function getRevision(id) {
  const [rev] = await db.select('revisions', `select=*&id=eq.${id}`);
  if (!rev) return null;
  const collection = COLLECTIONS[rev.collection];
  return { ...rev, data: undefined, item: collection ? fromRow(collection, rev.data) : rev.data };
}

// `previous` maps field id -> { value, label } as it was before this save.
async function saveSiteContent(values, previous) {
  const old = Object.entries(previous || {}).filter(([id, p]) => p.value !== values[id]);
  await addRevisions(old.map(([id, p]) => ({ collection: 'siteContent', slug: id, title: p.label, data: { value: p.value } })));
  const updated_at = new Date().toISOString();
  const rows = Object.entries(values).map(([id, value]) => ({ id, value, updated_at }));
  if (rows.length) await db.upsert('site_content', 'id', rows);
}

module.exports = { load, save, getState, usesSupabase, importFromGithub, saveSiteContent, listRevisions, getRevision, recordScheduleRun, getScheduleRun };
