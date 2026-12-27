const { createSessionCookie, checkPassword } = require('./_auth');
const db = require('./_supabase');
const { senderKey, minutesAgo } = require('./_sender');

const WINDOW_MINUTES = 15;
const MAX_FAILURES = 8;

// The limiter must never lock the owner out because the database is down or not
// set up yet, so its own errors are logged and ignored.
async function limiter(task) {
  if (!db.isConfigured()) return null;
  try {
    return await task();
  } catch (err) {
    console.error('Login limiter unavailable:', err.message);
    return null;
  }
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const secret = process.env.CMS_SECRET;
  const adminPassword = process.env.CMS_ADMIN_PASSWORD;
  if (!secret || !adminPassword) {
    res.status(500).json({ error: 'CMS is not configured. Missing CMS_SECRET or CMS_ADMIN_PASSWORD.' });
    return;
  }

  const sender_key = senderKey(req, 'login');
  const failures = await limiter(() =>
    db.select('login_attempts', `select=id&sender_key=eq.${sender_key}&created_at=gte.${minutesAgo(WINDOW_MINUTES)}&limit=${MAX_FAILURES}`)
  );
  if (failures && failures.length >= MAX_FAILURES) {
    res.status(429).json({ error: `Too many attempts. Please wait ${WINDOW_MINUTES} minutes and try again.` });
    return;
  }

  const password = req.body && req.body.password;
  if (!checkPassword(password, adminPassword)) {
    await limiter(() => db.insert('login_attempts', [{ sender_key }]));
    res.status(401).json({ error: 'Incorrect password.' });
    return;
  }

  await limiter(() => db.remove('login_attempts', `sender_key=eq.${sender_key}`));
  res.setHeader('Set-Cookie', createSessionCookie(secret));
  res.status(200).json({ ok: true });
};
