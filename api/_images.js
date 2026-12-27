// Images that can be replaced in place from the admin. Uploading a new file for
// one of these overwrites the exact same path in the repo, so no HTML changes
// are ever needed — every page referencing that path picks up the new image
// automatically. `path` is relative to the repo root. `webp` is the copy that
// browsers actually show through <picture>, so both must be replaced together.
const IMAGE_FIELDS = [
  { id: 'hero-photo', label: 'Hero Photo (homepage + SEO landing page)', path: 'prabal-profile.png', webp: 'prabal-profile.webp', group: 'Images' },
  { id: 'article-cover', label: 'Article Cover — What Is SEO', path: 'blog/what-is-seo-and-how-does-it-work/cover.jpg', group: 'Images' },
];

const SITE_ORIGIN = 'https://www.prabalrajshakya.com.np';

function findImageField(id) {
  return IMAGE_FIELDS.find((f) => f.id === id);
}

module.exports = { IMAGE_FIELDS, SITE_ORIGIN, findImageField };
