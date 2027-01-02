'use client';

// The company rules: the figures the policies are filled in with. Most come from the ERP's settings; the rest is asked once.
import Link from 'next/link';
import RecordForm from '../RecordForm';
import { Badge, Card } from '../ui';

const WHERE = { erp: ['ERP setting', 'plain'], answer: ['Decided', 'good'], suggested: ['Suggested', 'warn'], open: ['Missing', 'bad'] };
const asked = (rules) => rules.filter((r) => r.group);
const shownValue = (r) => r.value.replace(/\n- /g, '; ');

export function RulesForm({ rules, onClose, onSave }) {
  const open = asked(rules);
  const groups = [...new Set(open.map((r) => r.group))];
  return (
    <RecordForm
      title="Company rules"
      description="Your policies and contracts use these. What you save here counts as decided"
      submitLabel="Save company rules"
      initial={Object.fromEntries(open.map((r) => [r.key, r.value]))}
      onClose={onClose}
      onSave={onSave}
      sections={groups.map((group) => ({
        title: group,
        fields: open.filter((r) => r.group === group).map((r) => ({
          name: r.key,
          label: r.label,
          wide: !r.most,
          ai: false,
          hint: r.from === 'answer' ? undefined : r.from === 'suggested' ? `Suggested. ${r.why}` : r.why,
          ...(r.most ? { type: 'number', min: 0, max: r.most, step: 1 } : r.long ? { type: 'textarea', rows: 3, maxLength: 600 } : { maxLength: 300 }),
        })),
      }))}
    />
  );
}

export function RulesNotice({ rules, onOpen }) {
  const suggested = rules.filter((r) => r.from === 'suggested').length;
  const missing = rules.filter((r) => r.from === 'open');
  if (!suggested && !missing.length) return null;
  const settings = missing.filter((r) => !r.group);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-warn-tint px-4 py-3 text-warn">
      <div className="min-w-0 flex-1 basis-72">
        {suggested > 0 && <p>{suggested === 1 ? '1 company rule is' : `${suggested} company rules are`} only suggested so far. Check them before you publish.</p>}
        {missing.length > 0 && <p>Still missing: {missing.map((r) => r.label).join('; ')}.{settings.length > 0 && <> Set the {settings.length === 1 ? 'setting' : 'settings'} under {settings.map((r, i) => <span key={r.key}>{i ? ', ' : ''}<Link href={r.href} className="underline">{r.label}</Link></span>)}.</>}</p>}
      </div>
      <button type="button" onClick={onOpen} className="btn-secondary btn-sm">Check the rules</button>
    </div>
  );
}

// Which of them one policy uses, and how sure each of them is.
export function RulesInPolicy({ facts, onEdit }) {
  if (!facts?.length) return null;
  return (
    <Card title="Figures in this policy" action={facts.some((f) => f.group) && <button type="button" onClick={onEdit} className="btn-quiet btn-sm">Change</button>}>
      <ul className="space-y-4">
        {facts.map((f) => (
          <li key={f.key}>
            <span className="flex items-start justify-between gap-2"><span className="text-[13px] text-ink-3">{f.label}</span><Badge tone={WHERE[f.from][1]}>{WHERE[f.from][0]}</Badge></span>
            {f.value && <span className="block break-words">{f.href ? <Link href={f.href} className="hover:underline">{shownValue(f)}</Link> : shownValue(f)}</span>}
          </li>
        ))}
      </ul>
    </Card>
  );
}
