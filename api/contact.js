// Public endpoint: stores a contact form submission in Supabase. The form also
// sends to Web3Forms for the email notification, so this never sends mail.
// The checks repeat the ones in the page because bots can post here directly.
const { isConfigured, select, insert } = require('./_supabase');
const { senderKey, minutesAgo } = require('./_sender');

const WINDOW_MINUTES = 10;
const MAX_PER_SENDER = 3;
const MAX_TOTAL = 30;

function validate(b) {
  const v = (name) => (typeof b[name] === 'string' ? b[name].trim() : '');
  const m = { name: v('name'), email: v('email'), phone: v('phone'), website: v('website'), message: v('message'), source: v('source').slice(0, 200) };
  const digits = m.phone.replace(/\D/g, '').length;
  const ok =
    m.name.length >= 2 && m.name.length <= 80 &&
    m.email.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(m.email) &&
    /^[+()\d\s./-]{7,25}$/.test(m.phone) && digits >= 7 && digits <= 15 &&
    m.website.length <= 200 &&
    m.message.length >= 10 && m.message.length <= 2000 &&
    (m.message.match(/https?:\/\/|www\./gi) || []).length <= 2;
  return ok ? m : null;
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  const secret = process.env.CMS_SECRET;
  if (!isConfigured() || !secret) {
    res.status(503).json({ error: 'Message storage is not set up.' });
    return;
  }
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  if (body.company_website || body.botcheck) {
    res.status(200).json({ ok: true }); // bot: look successful, store nothing
    return;
  }
  const message = validate(body);
  if (!message) {
    res.status(400).json({ error: 'Please check the form and try again.' });
    return;
  }

  try {
    const sender_key = senderKey(req, 'contact');
    const recent = await select('messages', `select=sender_key&created_at=gte.${minutesAgo(WINDOW_MINUTES)}&limit=${MAX_TOTAL}`);
    if (recent.length >= MAX_TOTAL || recent.filter((r) => r.sender_key === sender_key).length >= MAX_PER_SENDER) {
      res.status(429).json({ error: 'Too many messages. Please try again later.' });
      return;
    }
    await insert('messages', [{ ...message, sender_key }]);
    res.status(200).json({ ok: true });
  } catch (err) {
    console.error('Contact message not stored:', err.message);
    res.status(500).json({ error: 'Could not store the message.' });
  }
};
