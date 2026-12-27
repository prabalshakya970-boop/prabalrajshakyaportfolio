// Minimal Supabase client (REST + Storage) over fetch, so the site keeps having
// no npm dependencies. Server-side only: the secret key bypasses Row Level
// Security and must never reach the browser.
const BUCKET = 'media';

function config() {
  const url = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '');
  const key = (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  return { url, key };
}

function isConfigured() {
  const { url, key } = config();
  return !!(url && key);
}

function authHeaders(key) {
  const headers = { apikey: key };
  // Legacy service_role keys are JWTs and are also expected as a bearer token.
  // New sb_secret_ keys are not JWTs and go in the apikey header alone.
  if (key.startsWith('eyJ')) headers.Authorization = `Bearer ${key}`;
  return headers;
}

async function request(path, options) {
  const { url, key } = config();
  if (!url || !key) throw new Error('Missing SUPABASE_URL or SUPABASE_SECRET_KEY environment variable.');
  const { method = 'GET', body, headers } = options || {};
  const res = await fetch(url + path, { method, body, headers: { ...authHeaders(key), ...headers } });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* non-JSON error page */ }
  if (!res.ok) {
    const err = new Error(`Supabase ${method} failed: ${res.status} ${(data && data.message) || text.slice(0, 200)}`);
    err.status = res.status;
    err.code = data && data.code;
    throw err;
  }
  return data;
}

function select(table, query) {
  return request(`/rest/v1/${table}?${query || 'select=*'}`);
}

function write(method, table, query, body, prefer) {
  return request(`/rest/v1/${table}${query ? `?${query}` : ''}`, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
    headers: { 'Content-Type': 'application/json', Prefer: prefer || 'return=minimal' },
  });
}

const insert = (table, rows) => write('POST', table, '', rows);
const update = (table, query, values) => write('PATCH', table, query, values);
const remove = (table, query) => write('DELETE', table, query);
const upsert = (table, conflictKey, rows) =>
  write('POST', table, `on_conflict=${conflictKey}`, rows, 'resolution=merge-duplicates,return=minimal');

async function uploadMedia(path, buffer, mime, overwrite) {
  await request(`/storage/v1/object/${BUCKET}/${path}`, {
    method: 'POST',
    body: buffer,
    headers: { 'Content-Type': mime, 'Cache-Control': 'max-age=31536000', ...(overwrite && { 'x-upsert': 'true' }) },
  });
  return `${config().url}/storage/v1/object/public/${BUCKET}/${path}`;
}

async function deleteMedia(path) {
  try {
    await request(`/storage/v1/object/${BUCKET}/${path}`, { method: 'DELETE' });
  } catch (err) {
    if (err.status !== 404) throw err; // already gone
  }
}

module.exports = { isConfigured, select, insert, update, remove, upsert, uploadMedia, deleteMedia };
