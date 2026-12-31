import Link from 'next/link';

// **bold** and [links](/address). Only addresses that are in the menu of this person become a link.
function Line({ text, hrefs, onLeave }) {
  return text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/).map((part, i) => {
    const [, bold] = part.match(/^\*\*([^*]+)\*\*$/) || [];
    const [, label, href] = part.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/) || [];
    if (bold) return <strong key={i} className="font-semibold">{bold}</strong>;
    if (href) return hrefs.has(href) ? <Link key={i} href={href} onClick={onLeave} className="link">{label}</Link> : label;
    return part;
  });
}

// An answer of the AI: paragraphs and "- " lists.
export default function AnswerText({ text, hrefs, onLeave }) {
  const blocks = [];
  String(text).split('\n').forEach((raw) => {
    const line = raw.trim().replace(/^#{1,4} /, '');
    if (!line) { blocks.push(null); return; }
    const [, item] = line.match(/^(?:[-*•]|\d+[.)]) (.+)/) || [];
    const last = blocks[blocks.length - 1];
    if (item && last?.items) last.items.push(item);
    else blocks.push(item ? { items: [item] } : { line });
  });
  const show = (t) => <Line text={t} hrefs={hrefs} onLeave={onLeave} />;
  return (
    <div className="space-y-2 break-words leading-6">
      {blocks.filter(Boolean).map((b, i) => (b.items ? <ul key={i} className="list-disc space-y-1 pl-5 marker:text-ink-3">{b.items.map((t, n) => <li key={n}>{show(t)}</li>)}</ul> : <p key={i}>{show(b.line)}</p>))}
    </div>
  );
}
