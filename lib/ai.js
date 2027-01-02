import { aiAPI } from './api';
import { escapeHtml } from './mail';

// Opens "Ask AI" (components/ai/AskAi.js) from anywhere. `about` is { title, text } of a record; without it, it is the page.
export const openAskAi = (detail = {}) => window.dispatchEvent(new CustomEvent('ask-ai', { detail }));

// What Ask AI prepared for a form, until that form opens: on its page, within a few seconds.
let handed = null;
export const handOver = (href, text) => { handed = { path: href.split('?')[0], text, until: Date.now() + 20000 }; };
export const takeHandOver = () => {
  const found = handed && handed.until > Date.now() && handed.path === window.location.pathname ? handed.text : '';
  if (found) handed = null;
  return found;
};

const SKIP = /^(SCRIPT|STYLE|SVG|CANVAS|IMG|INPUT|SELECT|TEXTAREA|NOSCRIPT)$/i;
const BLOCK = /^(ADDRESS|ARTICLE|ASIDE|BUTTON|DD|DIV|DL|DT|FOOTER|FORM|H[1-6]|HEADER|LABEL|LI|OL|P|SECTION|TABLE|TR|UL)$/;
// What somebody can read on the page, a line for each row or paragraph.
export function pageText(root) {
  let out = '';
  const walk = (node) => {
    if (node.nodeType === Node.TEXT_NODE) { out += node.textContent.replace(/\s+/g, ' '); return; }
    if (node.nodeType !== Node.ELEMENT_NODE || SKIP.test(node.tagName) || node.getAttribute('aria-hidden') === 'true') return;
    const { display, visibility } = getComputedStyle(node);
    if (display === 'none' || visibility === 'hidden') return;
    if (node.getAttribute('role') === 'img' && node.getAttribute('aria-label')) { out += ` ${node.getAttribute('aria-label')} `; return; }
    const block = BLOCK.test(node.tagName);
    // A cell stays on the line of its row.
    const cell = /^T[DH]$/.test(node.tagName) ? out.length : -1;
    if (block) out += '\n';
    node.childNodes.forEach(walk);
    if (block) out += '\n';
    if (cell >= 0) out = `${out.slice(0, cell)}${out.slice(cell).replace(/\s+/g, ' ').trim()} | `;
  };
  if (root) walk(root);
  return out.replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{2,}/g, '\n').trim().slice(0, 40000);
}

export const AI_USES = { ask: 'Ask AI', text: 'Texts in forms', fill: 'Fill in from a text', document: 'Documents', email: 'Emails', request: 'Requests', analysis: 'Company analysis' };
export const AI_PLACES = { '': 'Everywhere', ask: 'Ask AI', text: 'Texts in forms', document: 'Documents', email: 'Emails', request: 'Requests', analysis: 'Company analysis' };

const wordsOf = (text) => String(text || '').toLowerCase().match(/[\p{L}\d]+/gu) || [];
// Tells the ERP how much of a draft was left when the text was sent. Only the two percentages leave the page.
export function reportDraft(draft, final) {
  if (!draft) return;
  const before = wordsOf(draft.text);
  const after = wordsOf(final);
  const left = new Map();
  after.forEach((w) => left.set(w, (left.get(w) || 0) + 1));
  const kept = before.filter((w) => { const n = left.get(w) || 0; if (n) left.set(w, n - 1); return n > 0; }).length;
  const share = (n) => (before.length ? Math.round((n / before.length) * 100) : 0);
  aiAPI.use(draft.id, { used: true, kept: share(kept), length: share(after.length) }).catch(() => {});
}

// The answer is plain text with "- " for lists and "## " for headings.
export function textToHtml(text) {
  return String(text).trim().split(/\n\s*\n/).map((block) => {
    const out = [];
    let lines = [];
    let items = [];
    const flush = () => {
      if (lines.length) out.push(`<p>${lines.join('<br>')}</p>`);
      if (items.length) out.push(`<ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul>`);
      lines = [];
      items = [];
    };
    block.split('\n').forEach((line) => {
      const [, heading] = line.match(/^#{1,3} (.+)/) || [];
      const [, item] = line.match(/^[-*•] (.+)/) || [];
      if (heading || (item && lines.length) || (!item && items.length)) flush();
      if (heading) out.push(`<h2>${escapeHtml(heading)}</h2>`);
      else if (item) items.push(escapeHtml(item));
      else if (line.trim()) lines.push(escapeHtml(line));
    });
    flush();
    return out.join('');
  }).join('');
}

export function htmlToText(html) {
  const page = new DOMParser().parseFromString(String(html || ''), 'text/html');
  page.querySelectorAll('style, script').forEach((n) => n.remove());
  page.querySelectorAll('br').forEach((n) => n.replaceWith('\n'));
  page.querySelectorAll('li').forEach((n) => n.prepend('- '));
  page.querySelectorAll('p, div, li, h1, h2, h3, h4, tr, blockquote').forEach((n) => n.append('\n'));
  page.querySelectorAll('p, ul, ol, h1, h2, h3, h4').forEach((n) => { if (!n.closest('li')) n.append('\n'); });
  return page.body.textContent.replace(/\u00a0/g, ' ').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

// An email in the making: what they write themselves, what follows it (signature, earlier email), and that earlier email.
export function splitMail(html, signature) {
  const { body } = new DOMParser().parseFromString(String(html || ''), 'text/html');
  const nodes = [...body.childNodes];
  const plain = (s) => String(s || '').replace(/\s+/g, '');
  const quoteAt = nodes.findIndex((n) => n.nodeName === 'BLOCKQUOTE' && /( wrote:|^Forwarded email)/.test(n.previousSibling?.textContent || ''));
  const signAt = signature ? nodes.findIndex((n) => plain(n.textContent) === plain(signature)) : -1;
  const ends = [signAt, quoteAt > 0 ? quoteAt - 1 : -1].filter((i) => i >= 0);
  const at = ends.length ? Math.min(...ends) : nodes.length;
  const htmlOf = (list) => list.map((n) => n.outerHTML ?? escapeHtml(n.textContent)).join('');
  return { own: htmlToText(htmlOf(nodes.slice(0, at))), rest: htmlOf(nodes.slice(at)), original: quoteAt > 0 ? htmlToText(nodes[quoteAt].innerHTML) : '' };
}
