'use client';

import { useEffect, useState } from 'react';
import { automationsAPI } from '../../lib/api';
import { errorText } from '../../lib/people';
import { Card } from '../ui';

// What each step would say and who would get it, worked out by the server as you build. Nothing is sent.
export default function Preview({ draft, trigger, catalog }) {
  const [employee, setEmployee] = useState('');
  const [result, setResult] = useState(null);
  const [problem, setProblem] = useState('');
  const asksEmployee = trigger && trigger.about !== 'none' && catalog.employees.length > 0;
  const body = JSON.stringify({ ...draft, employee: asksEmployee && employee ? employee : undefined });
  const ready = !!trigger && draft.steps.length > 0;

  useEffect(() => {
    if (!ready) return undefined;
    let current = true;
    const timer = setTimeout(async () => {
      try {
        const { data } = await automationsAPI.preview(JSON.parse(body));
        if (current) {
          setResult(data.data);
          setProblem('');
        }
      } catch (err) {
        if (current) setProblem(errorText(err, 'The preview could not be loaded.'));
      }
    }, 500);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [body, ready]);

  return (
    <Card title="Preview" description="With example details. Nothing is sent">
      {asksEmployee && (
        <select aria-label="Preview with this employee" className="input mb-4" value={employee} onChange={(e) => setEmployee(e.target.value)}>
          <option value="">{result?.employee && !employee ? result.employee : 'First employee'}</option>
          {catalog.employees.map((e) => <option key={e._id} value={e._id}>{e.employeeName}</option>)}
        </select>
      )}
      {!ready ? (
        <p className="text-ink-3">Choose what starts it and add a step.</p>
      ) : problem ? (
        <p role="status" className="rounded-lg bg-warn-tint px-3 py-2 text-warn">{problem}</p>
      ) : !result ? (
        <p className="text-ink-3">Loading…</p>
      ) : (
        <ol className="space-y-4">
          {result.steps.map((s, i) => {
            const action = catalog.actions.find((a) => a.key === s.action);
            const texts = action.fields.filter((f) => s[f.key] && ['text', 'textarea'].includes(f.type)).map((f) => s[f.key]);
            return (
              <li key={i} className="flex gap-3">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded bg-ink/5 text-xs text-ink-2">{i + 1}</span>
                <div className="min-w-0">
                  <p className="text-[13px] text-ink-3">{action.label}{s.to?.names.length > 0 && `: ${s.to.names.join(', ')}`}</p>
                  {s.to && !s.to.names.length && <p className="text-[13px] text-warn">{s.to.missing.length ? `The ERP can't find ${s.to.missing.join(' or ')}.` : 'Nobody has this role yet.'} {s.action === 'notify' ? 'This step would be skipped.' : 'It would go to the Super Admin and the Operations Manager.'}</p>}
                  {s.action === 'email_contact' && <p className="font-medium">{action.fields[0].options.find((o) => o.value === draft.steps[i]?.config.template)?.label}</p>}
                  {s.action === 'day' && <p className="text-ink-2">Meetings, approvals, tasks and follow-ups of each of them. Nothing to people on leave or with nothing to do.</p>}
                  {texts.map((t, n) => <p key={n} className={`whitespace-pre-wrap break-words ${n ? 'text-ink-2' : 'font-medium'}`}>{t}</p>)}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}
