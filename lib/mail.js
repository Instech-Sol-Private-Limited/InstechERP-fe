import DOMPurify from 'dompurify';
import { formatMoment, shortDate } from './people';

export const FOLDER_NAMES = { inbox: 'Inbox', sent: 'Sent', drafts: 'Drafts', archive: 'Archive', spam: 'Spam', trash: 'Trash' };
export const folderName = (f) => FOLDER_NAMES[f.kind] || f.name;
export const personName = (p) => p?.name || p?.address || 'Unknown';
export const personText = (p) => (p.name && p.name !== p.address ? `${p.name} <${p.address}>` : p.address);
export const isAddress = (text) => /^[^\s@<>,;:"()[\]\\]+@[^\s@<>,;:"()[\]\\]+\.[^\s@<>,;:"()[\]\\]+$/.test(text);

// Today shows the time, anything older the day.
export const mailDate = (value) => {
  if (!value) return '';
  const date = new Date(value);
  return date.toDateString() === new Date().toDateString() ? date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : shortDate(value);
};

export const fileSize = (bytes) => (bytes < 1024 * 1024 ? `${Math.max(Math.round(bytes / 1024), 1)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);
export const MAX_FILES = 20 * 1024 * 1024;
export const readFile = (file, name = file.name) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ name, size: file.size, data: String(reader.result).split(',')[1] || '' });
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

export const escapeHtml = (text) => String(text ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const linesToHtml = (text) => escapeHtml(text).replace(/\r?\n/g, '<br>');

// What may be in the text somebody writes: formatting and links, nothing that loads or runs.
const WRITING = { ALLOWED_TAGS: ['p', 'div', 'br', 'b', 'strong', 'i', 'em', 'u', 's', 'a', 'ul', 'ol', 'li', 'blockquote', 'h1', 'h2', 'h3', 'h4', 'pre', 'code', 'hr', 'span', 'table', 'thead', 'tbody', 'tr', 'td', 'th'], ALLOWED_ATTR: ['href', 'colspan', 'rowspan'], ALLOW_DATA_ATTR: false };
export const cleanWriting = (html) => DOMPurify.sanitize(String(html || ''), WRITING);

// A received email. It is shown in a frame that runs no scripts and, until the reader agrees, loads no pictures:
// a picture tells the sender that and where the email was opened.
export function emailDocument(html, pictures) {
  const clean = DOMPurify.sanitize(html, { FORBID_TAGS: ['form', 'input', 'button', 'select', 'textarea', 'iframe', 'object', 'embed', 'audio', 'video', 'link', 'meta', 'base', 'svg', 'math'], WHOLE_DOCUMENT: false, FORCE_BODY: true });
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:${pictures ? ' https:' : ''}"><meta name="referrer" content="no-referrer"><base target="_blank"><style>body{margin:0;padding:2px;font:14px/1.6 Arial,Helvetica,sans-serif;color:#15171B;overflow-wrap:anywhere}img{max-width:100%;height:auto}blockquote{margin:12px 0;padding-left:12px;border-left:2px solid #D3CFC5}pre{white-space:pre-wrap}</style></head><body>${clean}</body></html>`;
}
export const hasPictures = (html) => /(src|srcset|background)\s*=\s*["']?\s*https?:|url\(\s*["']?https?:/i.test(html);

export const signatureHtml = (box) => (box?.signature ? `<p>${linesToHtml(box.signature)}</p>` : '');
export const blankMail = (box) => ({ to: [], cc: [], bcc: [], subject: '', html: `<p><br></p>${signatureHtml(box)}`, files: [], branded: false });

const prefixed = (prefix, subject) => (new RegExp(`^${prefix}:`, 'i').test(subject) ? subject : `${prefix}: ${subject}`);
const original = (m) => (m.html ? cleanWriting(m.html) : linesToHtml(m.text));

export function replyTo(m, box, folder, all) {
  const notMe = (p) => p.address.toLowerCase() !== box.address;
  const mine = m.from.length > 0 && !m.from.some(notMe);
  const to = mine ? m.to : m.replyTo.length ? m.replyTo : m.from;
  const known = to.map((p) => p.address.toLowerCase());
  const others = [...(mine ? [] : m.to), ...m.cc].filter((p) => notMe(p) && !known.includes(p.address.toLowerCase()));
  return {
    ...blankMail(box),
    to,
    cc: all ? others : [],
    subject: prefixed('Re', m.subject),
    html: `<p><br></p>${signatureHtml(box)}<p>On ${escapeHtml(formatMoment(m.date))}, ${escapeHtml(personName(m.from[0]))} wrote:</p><blockquote>${original(m)}</blockquote>`,
    inReplyTo: m.messageId, references: m.references, folder, uid: String(m.uid),
  };
}
export const canReplyAll = (m, box) => new Set([...m.from, ...m.to, ...m.cc].map((p) => p.address.toLowerCase()).filter((a) => a !== box.address)).size > 1;

export const forward = (m, box, files) => ({
  ...blankMail(box),
  subject: prefixed('Fwd', m.subject),
  html: `<p><br></p>${signatureHtml(box)}<p>Forwarded email<br>From: ${escapeHtml(m.from.map(personText).join(', '))}<br>Date: ${escapeHtml(formatMoment(m.date))}<br>Subject: ${escapeHtml(m.subject)}<br>To: ${escapeHtml(m.to.map(personText).join(', '))}</p><blockquote>${original(m)}</blockquote>`,
  files,
});
