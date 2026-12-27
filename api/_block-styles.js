// The designed boxes an editor can add with "+ Add block" in /admin. Shared by the
// post and page templates. The admin shows them the same way (see .richtext-box).
const BLOCK_STYLES = `    article.prose a.cta-btn, article.prose a.cta-btn-ghost { text-decoration: none; }
    .cta-box { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 18px; background: #0f172a; color: #e2e8f0; border-radius: 18px; padding: 26px 28px; margin: 36px 0; }
    .cta-box .cta-text { flex: 1 1 320px; }
    article.prose .cta-box strong, .cta-box strong { display: block; color: #fff; font-size: 19px; line-height: 1.3; margin-bottom: 6px; }
    .cta-box p { margin: 0 !important; font-size: 14.5px; color: #cbd5e1; line-height: 1.6; }
    .cta-actions { display: flex; flex-wrap: wrap; gap: 10px; }
    article.prose .cta-box a.cta-btn { display: inline-flex; align-items: center; background: #fff; color: #0f172a; font-weight: 800; font-size: 14px; padding: 13px 22px; border-radius: 10px; transition: transform .2s ease, box-shadow .2s ease; }
    article.prose .cta-box a.cta-btn:hover { transform: translateY(-2px); box-shadow: 0 12px 24px rgba(0,0,0,.3); }
    article.prose .cta-box a.cta-btn-ghost { display: inline-flex; align-items: center; color: #fff; font-weight: 700; font-size: 14px; padding: 11px 20px; border-radius: 10px; border: 2px solid rgba(255,255,255,.4); }
    article.prose .cta-box a.cta-btn-ghost:hover { border-color: #fff; }
    article.prose .faq-item { border-top: 1px solid var(--hairline); padding: 6px 0; }
    article.prose .faq-item h3 { margin: 18px 0 8px; }
    article.prose .faq-item p { margin: 0 0 14px; }
    .experience-note { background: var(--accent-soft); border-left: 4px solid var(--accent); border-radius: 12px; padding: 16px 20px; margin: 24px 0; color: var(--ink); font-size: 15px; line-height: 1.7; }
    .experience-note strong { color: var(--ink); }
    .stat-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 14px; margin: 28px 0; }
    .stat-card { background: #0f172a; border-radius: 16px; padding: 20px 22px; }
    .stat-card b { display: block; color: #fff; font-size: 34px; line-height: 1.1; font-weight: 800; letter-spacing: -.01em; }
    .stat-card span { display: block; margin-top: 8px; color: #cbd5e1; font-size: 13.5px; line-height: 1.5; }
    .takeaways { background: var(--surface); border: 1px solid var(--hairline); border-radius: 18px; padding: 26px 28px; margin: 32px 0; }
    .takeaways h2 { margin: 0 0 14px !important; font-size: 15px !important; text-transform: uppercase; letter-spacing: .08em; color: var(--navy, #1c2a6b) !important; }
    .takeaways ul { margin: 0 !important; padding-left: 20px !important; }
    .takeaways li { color: var(--ink); font-size: 14.5px; }`;

module.exports = { BLOCK_STYLES };
