const crypto = require('crypto');

// One-way id for a visitor, for rate limiting without storing IP addresses.
// x-real-ip is set by Vercel and cannot be forged by the client.
function senderKey(req, purpose) {
  const ip = String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return crypto.createHmac('sha256', process.env.CMS_SECRET).update(`${purpose}:${ip}`).digest('hex').slice(0, 32);
}

const minutesAgo = (n) => encodeURIComponent(new Date(Date.now() - n * 60000).toISOString());

module.exports = { senderKey, minutesAgo };
