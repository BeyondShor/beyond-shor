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

const C = {
  bg: '#f1f5f9',
  card: '#ffffff',
  text: '#1e293b',
  muted: '#64748b',
  border: '#e2e8f0',
  primary: '#0891b2',
};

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
  h1: `font-size:22px;line-height:1.3;margin:28px 0 12px;color:${C.text}`,
  h2: `font-size:19px;line-height:1.35;margin:26px 0 10px;color:${C.text}`,
  h3: `font-size:16px;line-height:1.4;margin:22px 0 8px;color:${C.text}`,
  p: 'margin:0 0 14px',
  ul: 'margin:0 0 14px;padding-left:22px',
  ol: 'margin:0 0 14px;padding-left:22px',
  li: 'margin:0 0 6px',
  blockquote: `margin:0 0 14px;padding:4px 0 4px 14px;border-left:3px solid ${C.primary};color:${C.muted}`,
  code: `font-family:Consolas,Menlo,monospace;font-size:13px;background:${C.bg};padding:1px 4px;border-radius:3px`,
  pre: `background:${C.bg};padding:12px;border-radius:6px;overflow-x:auto;font-size:13px;margin:0 0 14px`,
  table: `border-collapse:collapse;width:100%;margin:0 0 14px;font-size:14px`,
  th: `border:1px solid ${C.border};padding:6px 8px;text-align:left;background:${C.bg}`,
  td: `border:1px solid ${C.border};padding:6px 8px`,
  hr: `border:none;border-top:1px solid ${C.border};margin:24px 0`,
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
  // Links: brand colour; relative links are made absolute so they work in a mail.
  html = html.replace(/<a href="([^"]*)"/g, (_m, href: string) => {
    const abs = href.startsWith('/') ? `${siteUrl()}${href}` : href;
    return `<a href="${abs}" style="color:${C.primary};text-decoration:underline"`;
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
<tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:620px;">
<tr><td style="padding:0 4px 14px;font-family:Consolas,Menlo,monospace;font-size:13px;letter-spacing:.08em;color:${C.primary};">
<a href="${siteUrl()}/${opts.lang}" style="color:${C.primary};text-decoration:none;">// BEYOND SHOR</a>
</td></tr>
<tr><td style="background:${C.card};border:1px solid ${C.border};border-radius:10px;padding:28px 28px 16px;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;color:${C.text};">
${opts.content}
</td></tr>
<tr><td style="padding:16px 8px;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:12px;line-height:1.6;color:${C.muted};text-align:center;">
${opts.footer}
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

function button(href: string, label: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 20px;"><tr><td style="border-radius:6px;background:${C.primary};">
<a href="${href}" style="display:inline-block;padding:12px 22px;font-weight:600;font-size:15px;color:#ffffff;text-decoration:none;border-radius:6px;">${escapeHtml(label)}</a>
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
        content: `<h1 style="font-size:20px;margin:0 0 14px;">Fast geschafft</h1><p style="margin:0 0 14px;">${intro}</p><p style="margin:0 0 6px;">${ask}</p>${button(link, 'Anmeldung bestätigen')}<p style="margin:0 0 14px;font-size:13px;color:${C.muted};">${ignore}</p>`,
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
      content: `<h1 style="font-size:20px;margin:0 0 14px;">Almost done</h1><p style="margin:0 0 14px;">${intro}</p><p style="margin:0 0 6px;">${ask}</p>${button(link, 'Confirm subscription')}<p style="margin:0 0 14px;font-size:13px;color:${C.muted};">${ignore}</p>`,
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
        content: `<h1 style="font-size:20px;margin:0 0 14px;">Schon dabei</h1><p style="margin:0 0 6px;">${body}</p>${button(preferencesLink, 'Newsletter-Einstellungen')}`,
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
      content: `<h1 style="font-size:20px;margin:0 0 14px;">Already on the list</h1><p style="margin:0 0 6px;">${body}</p>${button(preferencesLink, 'Newsletter settings')}`,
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
  signed: boolean;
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
        signed: 'Diese Ausgabe ist mit ML-DSA-65 signiert, die Signatur lässt sich im Verifier prüfen.',
        why: 'Sie erhalten diese Mail, weil Sie den Newsletter auf beyond-shor.eu abonniert haben.',
        prefs: 'Sprache ändern oder abmelden',
        reply: 'Antworten auf diese Mail lese ich persönlich.',
        test: 'TESTVERSAND – diese Mail ging nur an die Testadresse.',
      }
    : {
        check: 'Verify signature',
        signed: 'This issue is signed with ML-DSA-65; you can verify the signature in the verifier.',
        why: 'You are receiving this email because you subscribed to the newsletter on beyond-shor.eu.',
        prefs: 'Change language or unsubscribe',
        reply: 'I read replies to this email personally.',
        test: 'TEST SEND – this email only went to the test address.',
      };

  const testBanner = opts.test
    ? `<p style="margin:0 0 18px;padding:8px 12px;border-radius:6px;background:#fef3c7;color:#92400e;font-size:13px;font-weight:600;">${t.test}</p>`
    : '';
  const signedLine = issue.signed
    ? `<p style="margin:18px 0 0;font-size:12px;color:${C.muted};">${t.signed} <a href="${verify}" style="color:${C.primary};">${t.check}</a></p>`
    : '';

  const html = layout({
    lang,
    title: issue.subject,
    preheader: issue.preheader ?? undefined,
    content: `${testBanner}<p style="margin:0 0 4px;font-family:Consolas,Menlo,monospace;font-size:12px;color:${C.muted};">${escapeHtml(issue.edition)}</p>
<h1 style="font-size:24px;line-height:1.3;margin:0 0 20px;color:${C.text};">${escapeHtml(issue.subject)}</h1>
${issue.bodyHtml}
<hr style="border:none;border-top:1px solid ${C.border};margin:24px 0 12px;">
<p style="margin:0;font-size:13px;color:${C.muted};">${t.reply}</p>
${signedLine}`,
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
    issue.signed ? `${t.signed}\n${t.check}: ${verify}` : '',
    '',
    t.why,
    `${t.prefs}: ${links.preferences}`,
    legal.text,
  ].filter((l) => l !== null).join('\n');

  return { subject: opts.test ? `[TEST] ${issue.subject}` : issue.subject, html, text };
}
