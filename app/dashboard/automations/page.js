'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { automationsAPI } from '../../../lib/api';
import { startText } from '../../../lib/automations';
import { errorText, formatMoment, plural } from '../../../lib/people';
import { useTab } from '../../../hooks/useTab';
import { useConfirm } from '../../../components/Confirm';
import Flows from '../../../components/automations/Flows';
import Runs from '../../../components/automations/Runs';
import { Card, Empty, IconButton, LoadError, PageHeader, PageLoading, Tabs } from '../../../components/ui';

function Templates({ templates, triggers }) {
  const groups = [...new Set(templates.map((t) => t.group))];
  return (
    <div className="space-y-6">
      {groups.map((group) => (
        <section key={group} aria-label={group}>
          <h2 className="mb-3 text-base">{group}</h2>
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {templates.filter((t) => t.group === group).map((t) => (
              <li key={t.key} className="card relative p-5 transition-colors hover:border-ink-3">
                <Link href={`/dashboard/automations/new?template=${t.key}`} className="stretch font-medium">{t.name}</Link>
                <p className="mt-1 text-ink-2">{t.description}</p>
                <p className="mt-3 text-[13px] text-ink-3">{startText(triggers.find((x) => x.key === t.trigger.key), t.trigger.config)}</p>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export default function AutomationsPage() {
  const confirm = useConfirm();
  const [tab, setTab] = useTab(['flows', 'all', 'ready', 'history'], 'flows');
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    setFailed(false);
    try {
      const [list, catalog] = await Promise.all([automationsAPI.list(), automationsAPI.catalog()]);
      setData({ list: list.data.data, catalog: catalog.data.data });
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  if (failed) return <LoadError what="automations" onRetry={load} />;
  if (!data) return <PageLoading />;
  const { catalog } = data;
  const list = data.list.filter((a) => !a.flow);
  const flows = new Set(catalog.flows.flatMap((g) => g.rows.map((r) => r.key)));
  const templates = catalog.templates.filter((t) => !flows.has(t.key));
  const actionLabel = (key) => catalog.actions.find((a) => a.key === key)?.label.toLowerCase() || 'a step that no longer exists';

  const toggle = async (a) => {
    try {
      await automationsAPI.setEnabled(a._id, !a.enabled);
      toast.success(a.enabled ? 'Turned off' : 'Turned on');
    } catch (err) {
      toast.error(errorText(err, 'Could not change the automation'));
    }
    load();
  };
  const remove = async (a) => {
    if (!(await confirm({ title: `Delete ${a.name}?`, body: a.waiting ? `${plural(a.waiting, 'run')} in progress will stop, and their open tasks are cancelled.` : 'Its history stays.' }))) return;
    try {
      await automationsAPI.delete(a._id);
      toast.success('Automation deleted');
    } catch (err) {
      toast.error(errorText(err, 'Could not delete the automation'));
    }
    load();
  };

  return (
    <>
      <PageHeader title="Automations" description="When something happens in the ERP, the next steps happen by themselves" actions={<Link href="/dashboard/automations/new" className="btn-primary"><Plus size={16} strokeWidth={1.5} /> New automation</Link>} />
      <Tabs className="mb-6" label="Automations" value={tab} onChange={setTab} items={[['flows', 'Between departments', flows.size], ['all', 'Your automations', list.length], ['ready', 'Ready-made', templates.length], ['history', 'History']]} />
      {tab === 'ready' && <Templates templates={templates} triggers={catalog.triggers} />}
      {tab === 'flows' && <Flows groups={catalog.flows} list={data.list} onToggle={toggle} />}
      {tab === 'history' && <Card flush><Runs /></Card>}
      {tab === 'all' && (
        <Card flush>
          {list.length ? (
            <ul className="divide-y divide-line">
              {list.map((a) => (
                <li key={a._id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4">
                  <div className="min-w-0 flex-1 basis-72">
                    <Link href={`/dashboard/automations/${a._id}`} className="break-words font-medium hover:underline">{a.name}</Link>
                    <p className="break-words text-ink-2">{startText(catalog.triggers.find((t) => t.key === a.trigger.key), a.trigger.config)}{a.conditions.length > 0 && `, with ${plural(a.conditions.length, 'condition')}`}. Then {a.steps.map((s) => actionLabel(s.action)).join(', ')}.</p>
                    <p className="mt-0.5 text-[13px] text-ink-3">{a.runCount ? `Ran ${plural(a.runCount, 'time')}, last on ${formatMoment(a.lastRunAt)}` : 'Has not run yet'}{a.waiting > 0 && `. ${a.waiting} in progress`}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <label className="mr-2 flex items-center gap-2 text-[13px] text-ink-2"><input type="checkbox" checked={a.enabled} aria-label={`${a.name} is on`} onChange={() => toggle(a)} /> {a.enabled ? 'On' : 'Off'}</label>
                    <Link href={`/dashboard/automations/${a._id}`} aria-label={`Edit ${a.name}`} title={`Edit ${a.name}`} className="btn-icon"><Pencil size={16} strokeWidth={1.5} /></Link>
                    <IconButton icon={Trash2} label={`Delete ${a.name}`} onClick={() => remove(a)} />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="No automations yet" action={<button type="button" onClick={() => setTab('ready')} className="btn-secondary">See ready-made ones</button>}>Start from a ready-made one, or build your own.</Empty>
          )}
        </Card>
      )}
    </>
  );
}
