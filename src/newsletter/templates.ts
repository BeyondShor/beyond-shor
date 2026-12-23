/**
 * Mail templates (DE/EN). Plain HTML with inline styles and a text part,
 * no images, no tracking pixel, no click tracking.
 */
import { Marked } from 'marked';
import { siteUrl, PATHS, type Lang } from './config';

export interface Mail {
  subject: string;
  html: string;
  text: string;
}

// Light colours of the website (frontend/app/globals.css). Mails stay light: dark
// variants need media queries, which several mail clients strip.
const C = {
  bg: '#fbfbfd',
  pan: '#eef0f7',
  ink: '#13162e',
  muted: '#50556f',
  line: '#c9cddd',
  warn: '#755600',
};

const FONT = "'Schibsted Grotesk',-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const MONO = "'Atkinson Hyperlegible Mono',Consolas,Menlo,monospace";
const LINK = `color:${C.ink};text-decoration:underline`;
const H1 = `font-size:28px;line-height:1.15;font-weight:500;letter-spacing:-.02em;margin:0 0 20px;color:${C.ink}`;

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// ─── Markdown → mail HTML ─────────────────────────────────────────────────────

const STYLES: Record<string, string> = {
  h1: `font-size:24px;line-height:1.2;font-weight:500;letter-spacing:-.02em;margin:34px 0 12px;color:${C.ink}`,
  h2: `font-size:22px;line-height:1.2;font-weight:500;letter-spacing:-.02em;margin:34px 0 12px;color:${C.ink}`,
  h3: `font-size:18px;line-height:1.3;font-weight:700;margin:26px 0 8px;color:${C.ink}`,
  p: 'margin:0 0 16px',
  ul: 'margin:0 0 16px;padding-left:22px',
  ol: 'margin:0 0 16px;padding-left:22px',
  li: 'margin:0 0 6px',
  blockquote: `margin:0 0 16px;padding:2px 0 2px 16px;border-left:2px solid ${C.ink};color:${C.ink}`,
  code: `font-family:${MONO};font-size:14px;background:${C.pan};padding:1px 4px`,
  pre: `background:${C.pan};padding:14px;overflow-x:auto;font-size:14px;margin:0 0 16px`,
  table: `border-collapse:collapse;width:100%;margin:0 0 16px;font-size:15px;line-height:1.4`,
  th: `border-bottom:2px solid ${C.ink};padding:8px 12px 8px 0;text-align:left;vertical-align:bottom`,
  td: `border-bottom:1px solid ${C.line};padding:8px 12px 8px 0;vertical-align:top`,
  hr: `border:none;border-top:1px solid ${C.line};margin:28px 0`,
};

const md = new Marked({ gfm: true, breaks: false });
md.use({
  renderer: {
    // Raw HTML in the Markdown is shown as text, never interpreted.
    html(token) {
      return escapeHtml(token.text);
    },
  },
});

/** Markdown (from Strapi) to HTML with inline styles that mail clients keep. */
export function markdownToMailHtml(markdown: string): string {
  let html = md.parse(markdown ?? '', { async: false }) as string;
  for (const [tag, style] of Object.entries(STYLES)) {
    html = html.replace(new RegExp(`<${tag}(\\s[^>]*)?>`, 'g'), (_m, attrs = '') => `<${tag}${attrs} style="${style}">`);
  }
  // The last paragraph of a quote would stretch its border
  html = html.replace(/<p style="[^"]*">((?:(?!<p[ >])[\s\S])*?)<\/p>\s*<\/blockquote>/g, '<p style="margin:0">$1</p></blockquote>');
  // Links: underlined ink, as on the website; relative links are made absolute so they work in a mail.
  html = html.replace(/<a href="([^"]*)"/g, (_m, href: string) => {
    const abs = href.startsWith('/') ? `${siteUrl()}${href}` : href;
    return `<a href="${abs}" style="${LINK}"`;
  });
  return html;
}

/** Markdown kept readable for the text part; relative links made absolute. */
export function markdownToText(markdown: string): string {
  return (markdown ?? '')
    .replace(/\]\((\/[^)]*)\)/g, (_m, p) => `](${siteUrl()}${p})`)
    .replace(/\r\n/g, '\n')
    .trim();
}

// ─── Layout ───────────────────────────────────────────────────────────────────

function layout(opts: { lang: Lang; preheader?: string; title?: string; content: string; footer: string }): string {
  const pre = opts.preheader
    ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${escapeHtml(opts.preheader)}</div>`
    : '';
  return `<!doctype html>
<html lang="${opts.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>${escapeHtml(opts.title ?? 'Beyond Shor')}</title>
</head>
<body style="margin:0;padding:0;background:${C.bg};">
${pre}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.bg};">
<tr><td align="center" style="padding:20px 18px 32px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:620px;">
<tr><td style="padding:0 0 12px;border-bottom:2px solid ${C.ink};font-family:${FONT};font-size:20px;font-weight:700;color:${C.ink};">
<a href="${siteUrl()}/${opts.lang}" style="color:${C.ink};text-decoration:none;">Beyond Shor</a>
</td></tr>
<tr><td style="padding:28px 0 32px;font-family:${FONT};font-size:17px;line-height:1.55;color:${C.ink};">
${opts.content}
</td></tr>
<tr><td style="padding:16px 0 0;border-top:2px solid ${C.ink};font-family:${FONT};font-size:14px;line-height:1.6;color:${C.muted};">
${opts.footer}
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

function button(href: string, label: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:20px 0 24px;"><tr><td style="background:${C.ink};">
<a href="${href}" style="display:inline-block;padding:13px 22px;font-weight:500;font-size:17px;line-height:1.3;color:${C.bg};text-decoration:none;">${escapeHtml(label)}</a>
</td></tr></table>`;
}

function legalFooter(lang: Lang): { html: string; text: string } {
  const s = siteUrl();
  const p = PATHS[lang];
  const imprint = lang === 'de' ? 'Impressum' : 'Imprint';
  const privacy = lang === 'de' ? 'Datenschutz' : 'Privacy policy';
  return {
    html: `Beyond Shor · Marvin Sprey · <a href="${s}${p.imprint}" style="color:${C.muted};">${imprint}</a> · <a href="${s}${p.privacy}" style="color:${C.muted};">${privacy}</a>`,
    text: `Beyond Shor · Marvin Sprey\n${imprint}: ${s}${p.imprint}\n${privacy}: ${s}${p.privacy}`,
  };
}

// ─── Double opt-in ────────────────────────────────────────────────────────────

export function confirmMail(lang: Lang, link: string): Mail {
  const legal = legalFooter(lang);
  if (lang === 'de') {
    const intro = 'Sie haben sich auf beyond-shor.eu für den monatlichen Newsletter angemeldet: das PQC-Lagebild, neue Artikel und was sich bei Post-Quanten-Kryptografie getan hat.';
    const ask = 'Bitte bestätigen Sie die Anmeldung. Erst danach erhalten Sie den Newsletter.';
    const ignore = 'Falls Sie sich nicht angemeldet haben, ignorieren Sie diese Mail einfach. Ohne Bestätigung wird Ihre Adresse nach sieben Tagen gelöscht.';
    return {
      subject: 'Bitte bestätigen Sie Ihre Newsletter-Anmeldung',
      html: layout({
        lang,
        title: 'Newsletter-Anmeldung bestätigen',
        content: `<h1 style="${H1}">Fast geschafft</h1><p style="margin:0 0 14px;">${intro}</p><p style="margin:0 0 6px;">${ask}</p>${button(link, 'Anmeldung bestätigen')}<p style="margin:0 0 14px;font-size:15px;color:${C.muted};">${ignore}</p>`,
        footer: legal.html,
      }),
      text: `Fast geschafft\n\n${intro}\n\n${ask}\n\n${link}\n\n${ignore}\n\n--\n${legal.text}\n`,
    };
  }
  const intro = 'You signed up for the monthly newsletter on beyond-shor.eu: the PQC Monitor, new articles and what happened in post-quantum cryptography.';
  const ask = 'Please confirm your subscription. You will only receive the newsletter after that.';
  const ignore = 'If you did not sign up, just ignore this email. Without confirmation, your address is deleted after seven days.';
  return {
    subject: 'Please confirm your newsletter subscription',
    html: layout({
      lang,
      title: 'Confirm your newsletter subscription',
      content: `<h1 style="${H1}">Almost done</h1><p style="margin:0 0 14px;">${intro}</p><p style="margin:0 0 6px;">${ask}</p>${button(link, 'Confirm subscription')}<p style="margin:0 0 14px;font-size:15px;color:${C.muted};">${ignore}</p>`,
      footer: legal.html,
    }),
    text: `Almost done\n\n${intro}\n\n${ask}\n\n${link}\n\n${ignore}\n\n--\n${legal.text}\n`,
  };
}

/** Sent when a confirmed address signs up again: no change, just the way to the settings. */
export function alreadySubscribedMail(lang: Lang, preferencesLink: string): Mail {
  const legal = legalFooter(lang);
  if (lang === 'de') {
    const body = 'Diese Adresse ist bereits für den Beyond-Shor-Newsletter angemeldet. Es hat sich nichts geändert. Sprache ändern oder abmelden können Sie hier:';
    return {
      subject: 'Sie sind bereits angemeldet',
      html: layout({
        lang,
        content: `<h1 style="${H1}">Schon dabei</h1><p style="margin:0 0 6px;">${body}</p>${button(preferencesLink, 'Newsletter-Einstellungen')}`,
        footer: legal.html,
      }),
      text: `Schon dabei\n\n${body}\n${preferencesLink}\n\n--\n${legal.text}\n`,
    };
  }
  const body = 'This address is already subscribed to the Beyond Shor newsletter. Nothing has changed. You can change the language or unsubscribe here:';
  return {
    subject: 'You are already subscribed',
    html: layout({
      lang,
      content: `<h1 style="${H1}">Already on the list</h1><p style="margin:0 0 6px;">${body}</p>${button(preferencesLink, 'Newsletter settings')}`,
      footer: legal.html,
    }),
    text: `Already on the list\n\n${body}\n${preferencesLink}\n\n--\n${legal.text}\n`,
  };
}

// ─── Issue ────────────────────────────────────────────────────────────────────

export interface IssueContent {
  lang: Lang;
  documentId: string; // for the verifier link
  edition: string;
  subject: string;
  preheader?: string | null;
  bodyHtml: string;   // markdownToMailHtml(body), rendered once per language
  bodyText: string;   // markdownToText(body)
  signature?: string | null; // ML-DSA-65, hex; stored when the issue is approved
}

/** Verifier, newsletter mode: loads subject, body and the stored signature by documentId. */
export function verifyUrl(lang: Lang, documentId: string): string {
  return `${siteUrl()}/${lang}/verify?mode=newsletter&docId=${encodeURIComponent(documentId)}`;
}

export function issueMail(issue: IssueContent, links: { preferences: string }, opts: { test?: boolean } = {}): Mail {
  const { lang } = issue;
  const legal = legalFooter(lang);
  const verify = verifyUrl(lang, issue.documentId);
  const t = lang === 'de'
    ? {
        check: 'Signatur prüfen',
        sigTitle: 'Signatur',
        signed: 'Diese Ausgabe ist mit ML-DSA-65 (FIPS 204) signiert. Die Signatur beginnt so:',
        sigMore: 'Der Verifier lädt die vollständige Signatur, prüft sie in Ihrem Browser und zeigt das Bild, das aus ihr berechnet wird.',
        why: 'Sie erhalten diese Mail, weil Sie den Newsletter auf beyond-shor.eu abonniert haben.',
        prefs: 'Sprache ändern oder abmelden',
        reply: 'Antworten auf diese Mail lese ich persönlich.',
        test: 'TESTVERSAND – diese Mail ging nur an die Testadresse.',
      }
    : {
        check: 'Verify signature',
        sigTitle: 'Signature',
        signed: 'This issue is signed with ML-DSA-65 (FIPS 204). The signature starts like this:',
        sigMore: 'The verifier loads the full signature, checks it in your browser and shows the picture computed from it.',
        why: 'You are receiving this email because you subscribed to the newsletter on beyond-shor.eu.',
        prefs: 'Change language or unsubscribe',
        reply: 'I read replies to this email personally.',
        test: 'TEST SEND – this email only went to the test address.',
      };

  const testBanner = opts.test
    ? `<p style="margin:0 0 18px;padding:8px 12px;border:2px solid ${C.warn};color:${C.warn};font-size:15px;font-weight:700;">${t.test}</p>`
    : '';
  // First 32 bytes, as in the signature box of an article
  const sigStart = issue.signature ? `${issue.signature.slice(0, 64).match(/../g)?.join(' ')} …` : '';
  const signatureBox = sigStart
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:28px 0 0;"><tr><td style="background:${C.pan};padding:20px 22px;font-family:${FONT};font-size:15px;line-height:1.5;color:${C.ink};">
<p style="margin:0 0 8px;font-size:20px;line-height:1.2;font-weight:500;letter-spacing:-.02em;">${t.sigTitle}</p>
<p style="margin:0 0 10px;">${t.signed}</p>
<p style="margin:0 0 10px;font-family:${MONO};font-size:14px;word-break:break-word;">${sigStart}</p>
<p style="margin:0;">${t.sigMore} <a href="${verify}" style="${LINK}">${t.check}</a></p>
</td></tr></table>`
    : '';

  const html = layout({
    lang,
    title: issue.subject,
    preheader: issue.preheader ?? undefined,
    content: `${testBanner}<p style="margin:0 0 6px;font-size:15px;color:${C.muted};">${escapeHtml(issue.edition)}</p>
<h1 style="${H1}">${escapeHtml(issue.subject)}</h1>
${issue.bodyHtml}
<p style="margin:28px 0 0;">${t.reply}</p>
${signatureBox}`,
    footer: `${t.why}<br><a href="${links.preferences}" style="color:${C.muted};">${t.prefs}</a><br>${legal.html}`,
  });

  const text = [
    opts.test ? `${t.test}\n` : '',
    `${issue.subject}`,
    issue.edition,
    '',
    issue.bodyText,
    '',
    '--',
    t.reply,
    sigStart ? `\n${t.signed}\n${sigStart}\n${t.sigMore}\n${t.check}: ${verify}` : '',
    '',
    t.why,
    `${t.prefs}: ${links.preferences}`,
    legal.text,
  ].filter((l) => l !== null).join('\n');

  return { subject: opts.test ? `[TEST] ${issue.subject}` : issue.subject, html, text };
}
