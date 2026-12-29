// Policies are plain text: "# " starts a heading and "- " a list item.
export default function PolicyText({ text }) {
  const blocks = [];
  String(text || '').split('\n').forEach((raw) => {
    const line = raw.trim();
    const last = blocks[blocks.length - 1];
    if (!line) return blocks.push({ type: 'gap' });
    if (/^#+\s/.test(line)) return blocks.push({ type: 'heading', text: line.replace(/^#+\s+/, '') });
    if (/^[-*•]\s/.test(line)) {
      const item = line.replace(/^[-*•]\s+/, '');
      return last?.type === 'list' ? last.items.push(item) : blocks.push({ type: 'list', items: [item] });
    }
    return last?.type === 'text' ? last.lines.push(line) : blocks.push({ type: 'text', lines: [line] });
  });
  return (
    <div className="max-w-2xl space-y-3 break-words leading-6 text-ink-2">
      {blocks.filter((b) => b.type !== 'gap').map((b, i) => {
        if (b.type === 'heading') return <h3 key={i} className="pt-3 text-base text-ink first:pt-0">{b.text}</h3>;
        if (b.type === 'list') return <ul key={i} className="list-disc space-y-1.5 pl-5 marker:text-brand">{b.items.map((item, n) => <li key={n}>{item}</li>)}</ul>;
        return <p key={i} className="whitespace-pre-line">{b.lines.join('\n')}</p>;
      })}
    </div>
  );
}
