'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { ArrowDown, ArrowLeft, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { automationsAPI } from '../../lib/api';
import { DAY_OPTIONS, blankStep, blankTiming, fits, optionsFor } from '../../lib/automations';
import { errorText } from '../../lib/people';
import { useConfirm } from '../Confirm';
import { Field } from '../RecordForm';
import { IconButton, Segmented } from '../ui';
import { ConditionFields, DetailText } from './fields';
import PeoplePicker from './PeoplePicker';
import Preview from './Preview';

const number = (value) => (value === '' ? '' : Number(value));
const byGroup = (items) => items.reduce((groups, item) => ({ ...groups, [item.group]: [...(groups[item.group] || []), item] }), {});

// One block of the flow, joined to the next by a line.
function Block({ title, hint, actions, last, children }) {
  return (
    <li className="relative pb-6 last:pb-0">
      {!last && <span aria-hidden="true" className="absolute bottom-0 left-8 h-6 w-px bg-line-2" />}
      <section aria-label={title} className="card p-5">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0"><h2 className="text-base leading-6">{title}</h2>{hint && <p className="text-[13px] text-ink-3">{hint}</p>}</div>
          {actions && <div className="-mr-2 -mt-1 flex">{actions}</div>}
        </div>
        {children}
      </section>
    </li>
  );
}

function Timing({ trigger, config, onChange }) {
  const set = (patch) => onChange({ ...config, ...patch });
  const time = <Field label="Time of day"><input type="time" required className="input" value={config.time || ''} onChange={(e) => set({ time: e.target.value })} /></Field>;
  if (trigger.kind === 'date') {
    return (
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <Field label="When"><select className="input" value={config.when} onChange={(e) => set({ when: e.target.value })}>{!trigger.afterOnly && <><option value="on">On the day</option><option value="before">Before it</option></>}<option value="after">After it</option></select></Field>
        {config.when !== 'on' && <Field label="How many days"><input type="number" min="1" max="730" className="input" value={config.days ?? ''} onChange={(e) => set({ days: number(e.target.value) })} /></Field>}
        {time}
      </div>
    );
  }
  return (
    <div className="mt-4 grid gap-4 sm:grid-cols-3">
      <Field label="How often"><select className="input" value={config.every} onChange={(e) => set({ every: e.target.value })}><option value="day">Every day</option><option value="weekday">Monday to Friday</option><option value="week">Every week</option><option value="month">Every month</option></select></Field>
      {config.every === 'week' && <Field label="Day"><select className="input" value={config.weekday ?? 1} onChange={(e) => set({ weekday: Number(e.target.value) })}>{DAY_OPTIONS.map(([day, text]) => <option key={day} value={day}>{text}</option>)}</select></Field>}
      {config.every === 'month' && <Field label="Day of the month" hint={config.monthDay > 28 ? 'The last day in shorter months' : undefined}><input type="number" min="1" max="31" className="input" value={config.monthDay ?? ''} onChange={(e) => set({ monthDay: number(e.target.value) })} /></Field>}
      {time}
    </div>
  );
}

function StepFields({ action, config, onChange, trigger, catalog }) {
  const set = (key, value) => onChange({ ...config, [key]: value });
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {action.fields.map((f) => {
        const value = config[f.key];
        const optional = !f.required;
        if (f.type === 'people') {
          return (
            <div key={f.key} className="sm:col-span-2">
              <p className="mb-1.5 text-[13px] text-ink-2">{f.label}{optional && <span className="text-ink-3"> (optional)</span>}</p>
              <PeoplePicker label={f.label} value={value || []} onChange={(v) => set(f.key, v)} people={trigger.people} roles={catalog.roles} users={catalog.users} />
              {f.hint && <p className="mt-1.5 text-[13px] text-ink-3">{f.hint}</p>}
            </div>
          );
        }
        if (f.type === 'condition') return <div key={f.key} className="sm:col-span-2"><ConditionFields label={f.label} condition={value || { field: '', op: '', value: '' }} onChange={(v) => set(f.key, v)} fields={trigger.fields} operators={catalog.operators} noValue={catalog.noValue} /></div>;
        if (f.type === 'boolean') return <label key={f.key} className="flex items-center gap-2.5 sm:col-span-2"><input type="checkbox" checked={!!value} onChange={(e) => set(f.key, e.target.checked)} /> {f.label}</label>;
        if (f.type === 'choice') return <Field key={f.key} label={f.label} hint={f.hint} optional={optional}><select className="input" value={value ?? ''} onChange={(e) => set(f.key, e.target.value)}>{optional && <option value="">None</option>}{optionsFor(f, trigger).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></Field>;
        if (f.type === 'number') return <Field key={f.key} label={f.label} hint={f.hint} optional={optional}><input type="number" min={f.min} max={f.max} className="input" value={value ?? ''} onChange={(e) => set(f.key, number(e.target.value))} /></Field>;
        return <div key={f.key} className="sm:col-span-2"><DetailText label={f.label} optional={optional} max={f.max} long={f.type === 'textarea'} value={value} onChange={(v) => set(f.key, v)} fields={trigger.fields} /></div>;
      })}
    </div>
  );
}

let nextId = 0;
const withId = (item) => ({ ...item, id: (nextId += 1) });

// `initial` is a saved automation, a ready-made one, or nothing.
export default function Builder({ initial, catalog }) {
  const router = useRouter();
  const confirm = useConfirm();
  const start = catalog.triggers.find((t) => t.key === initial?.trigger?.key);
  const [name, setName] = useState(initial?.name || '');
  const [enabled, setEnabled] = useState(initial?._id ? initial.enabled : true);
  const [trigger, setTrigger] = useState({ key: start?.key || '', config: start ? { ...blankTiming[start.kind], ...initial.trigger.config } : {} });
  const [match, setMatch] = useState(initial?.match || 'all');
  const [conditions, setConditions] = useState(() => (initial?.conditions || []).map(withId));
  const [steps, setSteps] = useState(() => (initial?.steps || []).filter((s) => catalog.actions.some((a) => a.key === s.action)).map(withId));
  const [saving, setSaving] = useState(false);
  const chosen = catalog.triggers.find((t) => t.key === trigger.key);

  const strip = ({ id, ...rest }) => rest;
  const draft = { name, trigger, match, conditions: conditions.map(strip), steps: steps.map(strip) };
  const now = JSON.stringify([draft, enabled]);
  const first = useRef(now);
  const dirty = now !== first.current;
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const chooseTrigger = (key) => {
    const next = catalog.triggers.find((t) => t.key === key);
    if (!next) return;
    setTrigger({ key, config: { ...blankTiming[next.kind], ...(next.afterOnly && { when: 'after' }) } });
    // Checks and people that only the old start knew about would never match.
    const known = (c) => next.fields.some((f) => f.key === c.field && (f.type !== 'choice' || f.options.some((o) => String(o.value) === String(c.value))));
    const reach = (who) => /^(role|user):/.test(who) || next.people.some((p) => p.key === who);
    setConditions((list) => list.filter(known));
    // An email template belongs to one kind of person, and some steps only work on a schedule.
    const stays = (s) => { const a = catalog.actions.find((x) => x.key === s.action); return fits(a, next) && (!a.contact || optionsFor(a.fields[0], next).some((o) => o.value === s.config.template)); };
    setSteps((list) => list.filter(stays).map((s) => ({ ...s, config: Object.fromEntries(Object.entries(s.config).map(([k, v]) => [k, Array.isArray(v) ? v.filter(reach) : v])) })));
  };
  const change = (setter, id, patch) => setter((list) => list.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  const remove = (setter, id) => setter((list) => list.filter((x) => x.id !== id));
  const move = (index, by) => setSteps((list) => {
    const next = [...list];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    return next;
  });
  const leave = async () => {
    if (dirty && !(await confirm({ title: 'Discard your changes?', body: 'What you changed has not been saved.', action: 'Discard' }))) return;
    router.push('/dashboard/automations');
  };
  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const body = { ...draft, enabled };
      await (initial?._id ? automationsAPI.update(initial._id, body) : automationsAPI.create({ ...body, template: initial?.key }));
      toast.success(enabled ? 'Saved and turned on' : 'Saved. It is turned off');
      first.current = now;
      router.push('/dashboard/automations');
    } catch (err) {
      toast.error(errorText(err, 'Could not save the automation'));
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} noValidate>
      <button type="button" onClick={leave} className="mb-3 inline-flex items-center gap-1.5 rounded text-[13px] text-ink-3 transition-colors hover:text-ink"><ArrowLeft size={14} strokeWidth={1.5} /> Automations</button>
      <h1 className="mb-6 text-[26px] font-semibold leading-9">{initial?._id ? 'Edit automation' : 'New automation'}</h1>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0">
          <Field label="Name" className="mb-6"><input className="input" maxLength={80} placeholder="Welcome a new employee" value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <ol>
            <Block title="When this happens">
              <select aria-label="What starts it" className="input" value={trigger.key} onChange={(e) => chooseTrigger(e.target.value)}>
                <option value="" disabled>Choose what starts it</option>
                {Object.entries(byGroup(catalog.triggers)).map(([group, list]) => <optgroup key={group} label={group}>{list.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}</optgroup>)}
              </select>
              {chosen && chosen.kind !== 'event' && <Timing trigger={chosen} config={trigger.config} onChange={(config) => setTrigger({ ...trigger, config })} />}
            </Block>
            {chosen && chosen.kind !== 'schedule' && (
              <Block title="Only if" hint={conditions.length ? undefined : 'Leave this empty to run every time'}>
                {conditions.length > 1 && <div className="mb-4"><Segmented label="How the conditions combine" value={match} onChange={setMatch} items={[['all', 'All are true'], ['any', 'At least one is true']]} /></div>}
                {conditions.length > 0 && (
                  <ul className="mb-4 space-y-4">
                    {conditions.map(({ id, ...c }, i) => (
                      <li key={id} className="flex items-start gap-2">
                        <ConditionFields label={`Condition ${i + 1}`} condition={c} onChange={(next) => change(setConditions, id, next)} fields={chosen.fields} operators={catalog.operators} noValue={catalog.noValue} />
                        <IconButton icon={Trash2} label={`Remove condition ${i + 1}`} onClick={() => remove(setConditions, id)} />
                      </li>
                    ))}
                  </ul>
                )}
                <button type="button" onClick={() => setConditions([...conditions, withId({ field: '', op: '', value: '' })])} className="btn-secondary btn-sm"><Plus size={14} strokeWidth={1.5} /> Add condition</button>
              </Block>
            )}
            {chosen && steps.map((s, i) => {
              const action = catalog.actions.find((a) => a.key === s.action);
              return (
                <Block
                  key={s.id}
                  title={`${i + 1}. ${action.label}`}
                  hint={action.hint}
                  actions={
                    <>
                      <IconButton icon={ArrowUp} label={`Move step ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)} />
                      <IconButton icon={ArrowDown} label={`Move step ${i + 1} down`} disabled={i === steps.length - 1} onClick={() => move(i, 1)} />
                      <IconButton icon={Trash2} label={`Remove step ${i + 1}`} onClick={() => remove(setSteps, s.id)} />
                    </>
                  }
                >
                  {!catalog.sender && (action.contact || s.config.email) && <p className="mb-4 rounded-lg bg-warn-tint px-3 py-2 text-warn">No email goes out until there is a shared mailbox under Email, Mailboxes.</p>}
                  <StepFields action={action} config={s.config} onChange={(config) => change(setSteps, s.id, { config })} trigger={chosen} catalog={catalog} />
                </Block>
              );
            })}
            {chosen && (
              <Block title={steps.length ? 'Then' : 'Do this'} last>
                <div className="grid gap-2 sm:grid-cols-2">
                  {catalog.actions.filter((a) => fits(a, chosen)).map((a) => (
                    <button key={a.key} type="button" onClick={() => setSteps([...steps, withId(blankStep(a, chosen))])} className="flex items-start gap-2.5 rounded-lg border border-line-2 px-3 py-2.5 text-left transition-colors hover:border-ink-3 hover:bg-canvas">
                      <Plus size={16} strokeWidth={1.5} className="mt-0.5 shrink-0 text-brand" />
                      <span className="min-w-0"><span className="block font-medium">{a.label}</span>{a.hint && <span className="block text-[13px] text-ink-3">{a.hint}</span>}</span>
                    </button>
                  ))}
                </div>
              </Block>
            )}
          </ol>
        </div>
        <div className="space-y-4 lg:sticky lg:top-20">
          <section className="card space-y-4 p-5">
            <label className="flex items-center gap-2.5"><input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} /> Turned on</label>
            <button disabled={saving || !chosen || !steps.length} className="btn-primary w-full">{saving ? 'Saving…' : 'Save automation'}</button>
          </section>
          <Preview draft={draft} trigger={chosen} catalog={catalog} />
        </div>
      </div>
    </form>
  );
}
