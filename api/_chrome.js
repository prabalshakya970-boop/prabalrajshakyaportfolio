// The header, footer and contact details shared by every page. index.html holds the
// current version between its markers; every other page carries the same markers.
const { getFile } = require('./_github');
const { FIELDS } = require('./_manifest');
const { extractFields, applyFields } = require('./_markers');

const SHARED = FIELDS.filter((f) => f.everywhere);
// What the page templates are written with.
const TEMPLATE_CONTACT = { 'contact-email': 'prabalraj980@gmail.com', 'contact-phone': '+977 9848853606' };

const digits = (phone) => String(phone).replace(/\D/g, '');

// Menu links to homepage sections are stored as "/#about". On a page that has that
// section itself they become "#about", so they scroll instead of leaving the page.
function localizeLinks(html) {
  return html.replace(/<(header|footer)\b[\s\S]*?<\/\1>/g, (part) =>
    part.replace(/href="\/#([\w-]+)"/g, (link, id) => (html.includes(`id="${id}"`) ? `href="#${id}"` : link)));
}
const globalizeLinks = (value) => value.replace(/href="#(?=[\w-])/g, 'href="/#');

// Email and phone also appear in links, structured data and messages.
function swapContact(text, from, to) {
  let next = text;
  const swap = (a, b) => { if (a && b && a !== b) next = next.split(a).join(b); };
  swap(from['contact-email'], to['contact-email']);
  swap(from['contact-phone'], to['contact-phone']);
  swap(digits(from['contact-phone']), digits(to['contact-phone']));
  return next;
}

function sharedValues(indexHtml) {
  const values = extractFields(indexHtml, SHARED);
  for (const id of Object.keys(values)) values[id] = globalizeLinks(values[id]);
  return values;
}

function applyShared(html, values, oldContact) {
  return swapContact(localizeLinks(applyFields(html, values)), oldContact, { ...oldContact, ...values });
}

// Gives a freshly rendered page (or text file) the site's current header and footer.
async function withSiteChrome(html) {
  const { content } = await getFile('index.html');
  return applyShared(html, sharedValues(content), TEMPLATE_CONTACT);
}

module.exports = { withSiteChrome, applyShared, sharedValues, globalizeLinks };
