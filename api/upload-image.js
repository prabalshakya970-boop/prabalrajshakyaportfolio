const { isAuthenticated } = require('./_auth');
const { getSha, putFile } = require('./_github');
const { findImageField } = require('./_images');

const { parseImage } = require('./_media');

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

  const { id, dataUrl, webpDataUrl } = req.body || {};
  const field = findImageField(id);
  if (!field) {
    res.status(400).json({ error: 'Unknown image field.' });
    return;
  }

  try {
    const wanted = [[field.path, parseImage(dataUrl)]];
    if (field.webp) wanted.push([field.webp, parseImage(webpDataUrl)]);
    for (const [path, img] of wanted) {
      const ext = path.split('.').pop();
      if (img.ext !== ext) {
        res.status(400).json({ error: `Could not prepare a .${ext} version of this image. Please try again in Chrome or Edge.` });
        return;
      }
    }
    for (const [path, img] of wanted) {
      await putFile(path, img.base64, await getSha(path), `Update image via CMS: ${field.label}`, 'base64');
    }
    res.status(200).json({ ok: true, path: field.path });
  } catch (err) {
    res.status(err.userError ? err.status : 500).json({ error: err.message || 'Failed to upload image.' });
  }
};
