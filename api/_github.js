function config() {
  const token = process.env.GITHUB_TOKEN;
  const repo = process.env.GITHUB_REPO; // "owner/name"
  const branch = process.env.GITHUB_BRANCH || 'main';
  if (!token || !repo) {
    throw new Error('Missing GITHUB_TOKEN or GITHUB_REPO environment variable.');
  }
  const [owner, name] = repo.split('/');
  return { token, owner, name, branch };
}

async function getFile(path, ref) {
  const { token, owner, name, branch } = config();
  const url = `https://api.github.com/repos/${owner}/${name}/contents/${encodeURI(path)}?ref=${encodeURIComponent(ref || branch)}`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    },
  });
  if (res.status === 404) {
    const err = new Error(`GitHub GET ${path} failed: 404 Not Found`);
    err.status = 404;
    throw err;
  }
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    const err = new Error(`GitHub GET ${path} failed: ${res.status} ${body}`);
    err.status = res.status;
    throw err;
  }
  const data = await res.json();
  const content = Buffer.from(data.content, 'base64').toString('utf8');
  return { content, sha: data.sha };
}

async function putFile(path, content, sha, message, encoding) {
  const { token, owner, name, branch } = config();
  const url = `https://api.github.com/repos/${owner}/${name}/contents/${encodeURI(path)}`;
  const base64Content = encoding === 'base64' ? content : Buffer.from(content, 'utf8').toString('base64');
  const res = await fetch(url, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      message,
      content: base64Content,
      sha,
      branch,
    }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    const err = new Error(`GitHub PUT ${path} failed: ${res.status} ${body}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

async function deleteFile(path, sha, message) {
  const { token, owner, name, branch } = config();
  const url = `https://api.github.com/repos/${owner}/${name}/contents/${encodeURI(path)}`;
  const res = await fetch(url, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ message, sha, branch }),
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    const err = new Error(`GitHub DELETE ${path} failed: ${res.status} ${body}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

async function getSha(path) {
  const { token, owner, name, branch } = config();
  const url = `https://api.github.com/repos/${owner}/${name}/contents/${encodeURI(path)}?ref=${encodeURIComponent(branch)}`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    },
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    const err = new Error(`GitHub GET ${path} failed: ${res.status} ${body}`);
    err.status = res.status;
    throw err;
  }
  const data = await res.json();
  return data.sha;
}

// Throws if the token no longer works. Returns when it expires (ISO), or null if
// GitHub does not say.
async function checkAccess() {
  const { token, owner, name, branch } = config();
  const res = await fetch(`https://api.github.com/repos/${owner}/${name}/contents/vercel.json?ref=${encodeURIComponent(branch)}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    },
  });
  if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
  // Sent as "2026-03-01 12:00:00 UTC" (or with a numeric offset).
  const [day, time, zone] = (res.headers.get('github-authentication-token-expiration') || '').split(' ');
  const expires = new Date(`${day}T${time}${/^[+-]\d{4}$/.test(zone) ? zone.slice(0, 3) + ':' + zone.slice(3) : 'Z'}`);
  return Number.isNaN(expires.getTime()) ? null : expires.toISOString();
}

async function getJson(path, method, body) {
  const { token, owner, name } = config();
  const res = await fetch(`https://api.github.com/repos/${owner}/${name}/git/${path}`, {
    method,
    body: body && JSON.stringify(body),
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    },
  });
  if (!res.ok) throw new Error(`GitHub ${method || 'GET'} ${path} failed: ${res.status}`);
  return res.json();
}

// Every file on the branch as { path, sha, size }.
async function listFiles(ref) {
  const { tree } = await getJson(`trees/${encodeURIComponent(ref || config().branch)}?recursive=1`);
  return tree.filter((f) => f.type === 'blob');
}

const getHead = async () => (await getJson(`ref/heads/${encodeURIComponent(config().branch)}`)).object.sha;

// Saves several files as one commit, so the site redeploys once. `head` is the commit
// the files were read from: if anything was saved since, GitHub refuses the update.
async function commitFiles(head, files, message) {
  const base = await getJson(`commits/${head}`);
  const tree = await getJson('trees', 'POST', {
    base_tree: base.tree.sha,
    tree: files.map(({ path, content }) => ({ path, content, mode: '100644', type: 'blob' })),
  });
  const commit = await getJson('commits', 'POST', { message, tree: tree.sha, parents: [head] });
  await getJson(`refs/heads/${encodeURIComponent(config().branch)}`, 'PATCH', { sha: commit.sha, force: false });
}

async function getBlob(sha) {
  return Buffer.from((await getJson(`blobs/${sha}`)).content, 'base64');
}

module.exports = { getHead, commitFiles, listFiles, getBlob, checkAccess, getFile, putFile, deleteFile, getSha };
