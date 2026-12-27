// Shared image upload: validates a data: URL and stores it in Supabase Storage,
// or in the repo while Supabase is not live yet.
const { putFile } = require('./_github');
const { usesSupabase } = require('./_store');
const { slugify } = require('./_posts');
const db = require('./_supabase');

// Vercel rejects request bodies over 4.5MB and base64 adds a third, so 3MB is
// the largest file that can actually arrive.
const MAX_BYTES = 3 * 1024 * 1024;
const EXT_BY_MIME = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };

function badRequest(message) {
  const err = new Error(message);
  err.status = 400;
  err.userError = true;
  return err;
}

function parseImage(dataUrl) {
  const match = typeof dataUrl === 'string' && dataUrl.match(/^data:([^;,]+);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) throw badRequest('No valid image data received.');
  const ext = EXT_BY_MIME[match[1]];
  if (!ext) throw badRequest('Please use a JPG, PNG, WebP or GIF image.');
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > MAX_BYTES) throw badRequest('Image is too large. Please use a file under 3MB.');
  return { mime: match[1], ext, base64: match[2], buffer };
}

// Returns the value to store in an image field: an absolute URL (Supabase) or a
// root-relative path (repo). The timestamp makes every upload a new URL, so
// browsers and social networks never keep showing an old image.
async function storeImage(fileName, dataUrl) {
  const img = parseImage(dataUrl);
  const base = slugify(String(fileName || '').replace(/\.[a-z0-9]+$/i, '')).slice(0, 60) || 'image';
  const path = `${base}-${Date.now()}.${img.ext}`;
  if (await usesSupabase()) {
    const url = await db.uploadMedia(path, img.buffer, img.mime);
    await db.insert('media', [{ path, url, name: String(fileName || path).slice(0, 200), size: img.buffer.length }]);
    return url;
  }
  await putFile(`media/${path}`, img.base64, undefined, `Upload image: ${path}`, 'base64');
  return `/media/${path}`;
}

const listMedia = () => db.select('media', 'select=path,url,name,size,created_at&order=created_at.desc&limit=300');

async function deleteMedia(path) {
  if (!/^[a-z0-9-]+\.(jpg|png|webp|gif)$/.test(path)) throw badRequest('Unknown file.');
  await db.deleteMedia(path);
  await db.remove('media', `path=eq.${path}`);
}

module.exports = { parseImage, storeImage, listMedia, deleteMedia };
