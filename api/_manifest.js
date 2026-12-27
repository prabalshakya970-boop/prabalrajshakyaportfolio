// Every editable field on the site. `id` must match the marker id used in the
// HTML comments (<!--cms:id-->...<!--cms:/id--> or <!--cms-attr:id:attr:transform-->).
// `page` groups fields into the admin's page navigation; `group` is the sub-section within a page.
// type is a UI hint: text = single line, textarea = multi line, richtext = Bold/Italic box,
// richtext-full = Bold/Italic/Headings/Lists box, repeater-steps/repeater-faq/repeater-cards/
// repeater-checklist/repeater-skills/repeater-tools/repeater-logos/repeater-experience/repeater-achievements
// = add/remove/reorder card lists.
// `alsoIn` lists other files that show the same content and are updated with it.
// `everywhere` means every page of the site shows it (see _chrome.js).
const FIELDS = [
  { id: 'meta-title', label: 'Page Title (SEO)', type: 'text', file: 'index.html', page: 'Homepage', group: 'SEO' },
  { id: 'meta-description', label: 'Meta Description (SEO)', type: 'textarea', file: 'index.html', page: 'Homepage', group: 'SEO' },

  { id: 'hero-h1', label: 'Hero Headline', type: 'text', file: 'index.html', page: 'Homepage', group: 'Hero' },
  { id: 'hero-lead', label: 'Hero Subtext', type: 'textarea', file: 'index.html', page: 'Homepage', group: 'Hero' },

  { id: 'trust-heading', label: 'Section Heading', type: 'text', file: 'index.html', page: 'Homepage', group: 'Trusted By' },
  { id: 'trust-subtext', label: 'Section Subtext', type: 'textarea', file: 'index.html', page: 'Homepage', group: 'Trusted By' },
  { id: 'trust-logos', label: 'Logos (also shown on the SEO landing page)', type: 'repeater-logos', file: 'index.html', alsoIn: ['best-seo-expert-in-nepal/index.html'], page: 'Homepage', group: 'Trusted By' },

  { id: 'about-heading', label: 'Section Heading', type: 'text', file: 'index.html', page: 'Homepage', group: 'About' },
  { id: 'about-body', label: 'Body', type: 'richtext', file: 'index.html', page: 'Homepage', group: 'About' },

  { id: 'engage-heading', label: 'Section Heading', type: 'text', file: 'index.html', page: 'Homepage', group: 'Video Portfolio' },
  { id: 'engage-subtext', label: 'Section Subtext', type: 'textarea', file: 'index.html', page: 'Homepage', group: 'Video Portfolio' },

  { id: 'process-subtext', label: 'Section Subtext', type: 'textarea', file: 'index.html', page: 'Homepage', group: 'Process' },
  { id: 'process-steps', label: 'Steps', type: 'repeater-steps', file: 'index.html', page: 'Homepage', group: 'Process' },

  { id: 'skills-subtext', label: 'Section Subtext', type: 'textarea', file: 'index.html', page: 'Homepage', group: 'Skills' },
  { id: 'skills-list', label: 'Skill Cards', type: 'repeater-skills', file: 'index.html', page: 'Homepage', group: 'Skills' },
  { id: 'tools-subtext', label: 'Section Subtext', type: 'textarea', file: 'index.html', page: 'Homepage', group: 'Tools' },
  { id: 'tools-seo', label: 'SEO Tools', type: 'repeater-tools', file: 'index.html', page: 'Homepage', group: 'Tools' },
  { id: 'tools-extensions', label: 'SEO Browser Extensions', type: 'repeater-tools', file: 'index.html', page: 'Homepage', group: 'Tools' },
  { id: 'tools-creative', label: 'Marketing & Creative', type: 'repeater-tools', file: 'index.html', page: 'Homepage', group: 'Tools' },
  { id: 'experience-list', label: 'Jobs (newest first)', type: 'repeater-experience', file: 'index.html', page: 'Homepage', group: 'Experience' },
  { id: 'insights-subtext', label: 'Section Subtext', type: 'textarea', file: 'index.html', page: 'Homepage', group: 'Insights' },

  { id: 'faq-list', label: 'FAQ Items', type: 'repeater-faq', file: 'index.html', page: 'Homepage', group: 'FAQ' },

  { id: 'achievements-list', label: 'Certifications & Education', type: 'repeater-achievements', file: 'index.html', page: 'Homepage', group: 'Achievements' },
  { id: 'contact-cta-heading', label: 'Banner Heading', type: 'text', file: 'index.html', page: 'Homepage', group: 'Contact' },
  { id: 'contact-cta-subtext', label: 'Banner Subtext', type: 'textarea', file: 'index.html', page: 'Homepage', group: 'Contact' },
  { id: 'contact-lead', label: 'Section Intro', type: 'textarea', file: 'index.html', page: 'Homepage', group: 'Contact' },


  { id: 'nav-logo', label: 'Logo (optional)', type: 'site-logo', file: 'index.html', everywhere: true, page: 'Header & Footer', group: 'Header' },
  { id: 'nav-menu', label: 'Menu', type: 'site-menu', file: 'index.html', everywhere: true, page: 'Header & Footer', group: 'Header' },
  { id: 'nav-button', label: 'Button on the right', type: 'site-button', file: 'index.html', everywhere: true, page: 'Header & Footer', group: 'Header' },
  { id: 'footer-eyebrow', label: 'Small heading', type: 'text', file: 'index.html', everywhere: true, page: 'Header & Footer', group: 'Footer' },
  { id: 'footer-heading', label: 'Main heading', type: 'text', file: 'index.html', everywhere: true, page: 'Header & Footer', group: 'Footer' },
  { id: 'footer-button', label: 'Button', type: 'footer-button', file: 'index.html', everywhere: true, page: 'Header & Footer', group: 'Footer' },
  { id: 'footer-email-label', label: 'Text above the email address', type: 'text', file: 'index.html', everywhere: true, page: 'Header & Footer', group: 'Footer' },
  { id: 'footer-columns', label: 'Link columns', type: 'footer-columns', file: 'index.html', everywhere: true, page: 'Header & Footer', group: 'Footer' },
  { id: 'footer-social', label: 'Social icons', type: 'footer-social', file: 'index.html', everywhere: true, page: 'Header & Footer', group: 'Footer' },
  { id: 'footer-copyright', label: 'Copyright line', type: 'text', file: 'index.html', everywhere: true, page: 'Header & Footer', group: 'Footer' },
  { id: 'contact-email', label: 'Contact email (updated everywhere it appears; form messages still go to the address set in Web3Forms)', type: 'text', file: 'index.html', everywhere: true, page: 'Header & Footer', group: 'Contact details' },
  { id: 'contact-phone', label: 'Contact phone, e.g. +977 9848853606 (also used for WhatsApp)', type: 'text', file: 'index.html', everywhere: true, page: 'Header & Footer', group: 'Contact details' },

  { id: 'seo-meta-title', label: 'Page Title (SEO)', type: 'text', file: 'best-seo-expert-in-nepal/index.html', page: 'SEO Landing Page', group: 'SEO' },
  { id: 'seo-meta-description', label: 'Meta Description (SEO)', type: 'textarea', file: 'best-seo-expert-in-nepal/index.html', page: 'SEO Landing Page', group: 'SEO' },
  { id: 'seo-hero-h1', label: 'Hero Headline', type: 'text', file: 'best-seo-expert-in-nepal/index.html', page: 'SEO Landing Page', group: 'Hero' },
  { id: 'seo-hero-lead', label: 'Hero Subtext', type: 'textarea', file: 'best-seo-expert-in-nepal/index.html', page: 'SEO Landing Page', group: 'Hero' },

  { id: 'seo-whyme-heading', label: 'Section Heading', type: 'text', file: 'best-seo-expert-in-nepal/index.html', page: 'SEO Landing Page', group: 'Why Me' },
  { id: 'seo-whyme-subtext', label: 'Section Subtext', type: 'textarea', file: 'best-seo-expert-in-nepal/index.html', page: 'SEO Landing Page', group: 'Why Me' },
  { id: 'seo-whyme-cards', label: 'Cards', type: 'repeater-cards', file: 'best-seo-expert-in-nepal/index.html', page: 'SEO Landing Page', group: 'Why Me' },

  { id: 'seo-services-heading', label: 'Section Heading', type: 'text', file: 'best-seo-expert-in-nepal/index.html', page: 'SEO Landing Page', group: 'Services' },
  { id: 'seo-services-cards', label: 'Cards', type: 'repeater-cards', file: 'best-seo-expert-in-nepal/index.html', page: 'SEO Landing Page', group: 'Services' },

  { id: 'seo-skillreq-heading', label: 'Section Heading', type: 'text', file: 'best-seo-expert-in-nepal/index.html', page: 'SEO Landing Page', group: 'Skills & Requirements' },
  { id: 'seo-skillreq-subtext', label: 'Section Subtext', type: 'textarea', file: 'best-seo-expert-in-nepal/index.html', page: 'SEO Landing Page', group: 'Skills & Requirements' },
  { id: 'seo-skillreq-skills-list', label: 'Core Skills List', type: 'repeater-checklist', file: 'best-seo-expert-in-nepal/index.html', page: 'SEO Landing Page', group: 'Skills & Requirements' },
  { id: 'seo-skillreq-req-list', label: 'Requirements List', type: 'repeater-checklist', file: 'best-seo-expert-in-nepal/index.html', page: 'SEO Landing Page', group: 'Skills & Requirements' },
  { id: 'seo-skillreq-callout', label: 'Closing Callout', type: 'textarea', file: 'best-seo-expert-in-nepal/index.html', page: 'SEO Landing Page', group: 'Skills & Requirements' },

  { id: 'seo-process-subtext', label: 'Section Subtext', type: 'textarea', file: 'best-seo-expert-in-nepal/index.html', page: 'SEO Landing Page', group: 'Process' },
  { id: 'seo-process-steps', label: 'Steps', type: 'repeater-steps', file: 'best-seo-expert-in-nepal/index.html', page: 'SEO Landing Page', group: 'Process' },

  { id: 'seo-faq-heading', label: 'Section Heading', type: 'text', file: 'best-seo-expert-in-nepal/index.html', page: 'SEO Landing Page', group: 'FAQ' },
  { id: 'seo-faq-list', label: 'FAQ Items', type: 'repeater-faq', file: 'best-seo-expert-in-nepal/index.html', page: 'SEO Landing Page', group: 'FAQ' },

  { id: 'seo-contact-heading', label: 'Banner Heading', type: 'text', file: 'best-seo-expert-in-nepal/index.html', page: 'SEO Landing Page', group: 'Contact' },
  { id: 'seo-contact-subtext', label: 'Banner Subtext', type: 'textarea', file: 'best-seo-expert-in-nepal/index.html', page: 'SEO Landing Page', group: 'Contact' },

  { id: 'blog-meta-title', label: 'Page Title (SEO)', type: 'text', file: 'blog/index.html', page: 'Blog Page', group: 'SEO' },
  { id: 'blog-meta-description', label: 'Meta Description (SEO)', type: 'textarea', file: 'blog/index.html', page: 'Blog Page', group: 'SEO' },
  { id: 'blog-h1', label: 'Page Headline', type: 'text', file: 'blog/index.html', page: 'Blog Page', group: 'Header' },
  { id: 'blog-lead', label: 'Page Subtext', type: 'textarea', file: 'blog/index.html', page: 'Blog Page', group: 'Header' },

  { id: 'contactpage-meta-title', label: 'Page Title (SEO)', type: 'text', file: 'contact/index.html', page: 'Contact Page', group: 'SEO' },
  { id: 'contactpage-meta-description', label: 'Meta Description (SEO)', type: 'textarea', file: 'contact/index.html', page: 'Contact Page', group: 'SEO' },
  { id: 'contactpage-h1', label: 'Page Headline', type: 'text', file: 'contact/index.html', page: 'Contact Page', group: 'Header' },
  { id: 'contactpage-lead', label: 'Page Subtext', type: 'textarea', file: 'contact/index.html', page: 'Contact Page', group: 'Header' },
  { id: 'casespage-meta-title', label: 'Page Title (SEO)', type: 'text', file: 'case-studies/index.html', page: 'Case Studies Page', group: 'SEO' },
  { id: 'casespage-meta-description', label: 'Meta Description (SEO)', type: 'textarea', file: 'case-studies/index.html', page: 'Case Studies Page', group: 'SEO' },
  { id: 'casespage-h1', label: 'Page Headline', type: 'text', file: 'case-studies/index.html', page: 'Case Studies Page', group: 'Header' },
  { id: 'casespage-lead', label: 'Page Subtext', type: 'textarea', file: 'case-studies/index.html', page: 'Case Studies Page', group: 'Header' },

  { id: 'article-meta-title', label: 'Page Title (SEO)', type: 'text', file: 'blog/what-is-seo-and-how-does-it-work/index.html', page: 'Article — What Is SEO', group: 'SEO' },
  { id: 'article-meta-description', label: 'Meta Description (SEO)', type: 'textarea', file: 'blog/what-is-seo-and-how-does-it-work/index.html', page: 'Article — What Is SEO', group: 'SEO' },
  { id: 'article-h1', label: 'Article Headline', type: 'text', file: 'blog/what-is-seo-and-how-does-it-work/index.html', page: 'Article — What Is SEO', group: 'Header' },
  { id: 'article-body', label: 'Article Body', type: 'richtext-full', file: 'blog/what-is-seo-and-how-does-it-work/index.html', page: 'Article — What Is SEO', group: 'Body' },
];

function fieldsByFile() {
  const map = {};
  for (const f of FIELDS) {
    if (!map[f.file]) map[f.file] = [];
    map[f.file].push(f);
  }
  return map;
}

module.exports = { FIELDS, fieldsByFile };
