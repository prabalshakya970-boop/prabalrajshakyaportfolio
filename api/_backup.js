// Copies into Supabase what the website itself keeps in GitHub: its images and the
// text of its pages. The site never reads these copies, so they cannot break it.
const { getFile, listFiles, getBlob } = require('./_github');
const { fieldsByFile } = require('./_manifest');
const { extractFields } = require('./_markers');
const { saveSiteContent } = require('./_store');
const db = require('./_supabase');

const MIME_BY_EXT = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif' };
const MAX_BYTES = 4 * 1024 * 1024; // limit of the storage bucket
const PREFIX = 'site/';
const BATCH = 8; // small enough to finish well within one request

const extOf = (path) => path.split('.').pop().toLowerCase();

// The content hash is part of the name, so a replaced image is stored next to its
// earlier version instead of over it.
function backupPath(file) {
  const clean = file.path.replace(/[^A-Za-z0-9/._-]/g, '-');
  return `${PREFIX}${clean.slice(0, clean.lastIndexOf('.'))}-${file.sha.slice(0, 10)}.${extOf(file.path)}`;
}

async function imageStatus() {
  const files = (await listFiles()).filter((f) => MIME_BY_EXT[extOf(f.path)] && f.size <= MAX_BYTES);
  const stored = new Set((await db.select('media', 'select=path&order=created_at.desc&limit=1000')).map((r) => r.path));
  return { total: files.length, missing: files.filter((f) => !stored.has(backupPath(f))) };
}

// Copies the next few missing images. Call again until `remaining` is 0.
async function backupImages() {
  const { total, missing } = await imageStatus();
  const batch = missing.slice(0, BATCH);
  for (const file of batch) {
    const path = backupPath(file);
    const buffer = await getBlob(file.sha);
    const url = await db.uploadMedia(path, buffer, MIME_BY_EXT[extOf(file.path)], true);
    await db.upsert('media', 'path', [{ path, url, name: file.path.slice(0, 200), size: buffer.length }]);
  }
  return { total, remaining: missing.length - batch.length };
}

// Text of every editable field as it is on the site right now.
async function readSiteText() {
  const values = {};
  for (const [path, fields] of Object.entries(fieldsByFile())) {
    const { content } = await getFile(path);
    Object.assign(values, extractFields(content, fields));
  }
  return values;
}

async function textStatus() {
  const live = await readSiteText();
  const stored = new Map((await db.select('site_content', 'select=id,value')).map((r) => [r.id, r.value]));
  const outdated = Object.fromEntries(Object.entries(live).filter(([id, value]) => stored.get(id) !== value));
  return { total: Object.keys(live).length, outdated };
}

async function backupText() {
  await saveSiteContent((await textStatus()).outdated);
}

module.exports = { readSiteText, textStatus, backupText, imageStatus, backupImages, PREFIX };
