'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { bugsAPI, testingAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { RESULTS, RESULT_TONES, devLink } from '../../lib/development';
import { plural, shortDate } from '../../lib/people';
import { useConfirm } from '../Confirm';
import RecordForm from '../RecordForm';
import { Badge, Blocks, Card, Empty, IconButton, LoadError, PageHeader, PageLoading, Stat, Stats } from '../ui';
import { BugForm } from './BugsPanel';
import OneProject, { ProjectPicker } from './OneProject';

const byArea = (list) => {
  const areas = new Map();
  for (const item of list) areas.set(item.area || 'Other', [...(areas.get(item.area || 'Other') || []), item]);
  return [...areas];
};
const runLink = (project, run) => `${devLink('testing', run)}&project=${project}`;

function CaseForm({ test, areas, onClose, onSave }) {
  return (
    <RecordForm
      title={test._id ? 'Edit test' : 'Add test'}
      initial={{ title: test.title || '', area: test.area || '', steps: test.steps || '', expected: test.expected || '' }}
      onClose={onClose}
      onSave={onSave}
      sections={[{ fields: [
        { name: 'title', label: 'What is tested', required: true, wide: true, maxLength: 200, placeholder: 'Order with a discount code' },
        { name: 'area', label: 'Part of the project', wide: true, optional: true, maxLength: 60, placeholder: 'Checkout', list: 'test-areas' },
        { name: 'steps', label: 'Steps', type: 'textarea', wide: true, optional: true, maxLength: 3000 },
        { name: 'expected', label: 'What should happen', type: 'textarea', wide: true, optional: true, maxLength: 1000 },
        { name: 'areas', wide: true, render: () => <datalist id="test-areas">{areas.map((a) => <option key={a} value={a} />)}</datalist> },
      ] }]}
    />
  );
}

function RunForm({ data, onClose, onSave }) {
  const all = data.cases.map((c) => c._id);
  return (
    <RecordForm
      title="Start a test run"
      description="A copy of the chosen tests is kept with the results"
      submitLabel="Start"
      initial={{ title: '', where: '', release: '', cases: all }}
      onClose={onClose}
      onSave={onSave}
      sections={(form) => [
        { fields: [
          { name: 'title', label: 'Name', required: true, wide: true, maxLength: 120, placeholder: 'Before version 1.4' },
          { name: 'where', label: 'Where you test', optional: true, maxLength: 300, placeholder: 'Test site, Chrome and iPhone' },
          { name: 'release', label: 'For a release', options: [['', 'None'], ...data.releases.map((r) => [r._id, r.version])], hint: 'It can only go live when these tests are finished' },
        ] },
        { title: `Tests, ${form.cases.length} of ${all.length}`, fields: [{ name: 'cases', wide: true, render: (f, set) => (
          <div className="space-y-4">
            <button type="button" onClick={() => set({ cases: f.cases.length === all.length ? [] : all })} className="link text-[13px]">{f.cases.length === all.length ? 'Choose none' : 'Choose all'}</button>
            {byArea(data.cases).map(([area, tests]) => (
              <div key={area}>
                <p className="mb-1.5 text-[13px] text-ink-3">{area}</p>
                <ul className="space-y-1.5">{tests.map((t) => <li key={t._id}><label className="flex items-start gap-2.5"><input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0" checked={f.cases.includes(t._id)} onChange={(e) => set({ cases: e.target.checked ? [...f.cases, t._id] : f.cases.filter((c) => c !== t._id) })} /><span>{t.title}</span></label></li>)}</ul>
              </div>
            ))}
          </div>
        ) }] },
      ]}
    />
  );
}

function RunView({ id, project }) {
  const router = useRouter();
  const confirm = useConfirm();
  const { data: r, failed, busy, load, run } = useRecords(() => testingAPI.run(id));
  const [reporting, setReporting] = useState(null); // the test that failed
  if (failed) return <LoadError what="this test run" onRetry={load} />;
  if (!r) return <PageLoading />;
  const count = (what) => r.results.filter((t) => t.result === what).length;
  const left = count('open');
  const mark = async (t, result) => {
    let note = '';
    if (['fail', 'blocked'].includes(result)) {
      note = await confirm({ title: result === 'fail' ? 'What goes wrong?' : 'Why can it not be tested?', body: t.title, action: 'Save', danger: false, input: { label: result === 'fail' ? 'What you saw' : 'Reason', required: true } });
      if (!note) return;
    }
    run(() => testingAPI.saveResult(id, t._id, { result, note }));
  };
  const finish = async () => {
    const bugless = r.results.filter((t) => t.result === 'fail' && !t.bug).length;
    if (await confirm({ title: 'Finish this test run?', body: bugless ? `${plural(bugless, 'failed test')} without a bug report. Report the bugs first, or nobody will fix them.` : 'The results are fixed after this.', action: 'Finish', danger: false })) run(() => testingAPI.finishRun(id), 'Finished');
  };
  const remove = async () => {
    if ((await confirm({ title: 'Delete this test run?', body: 'Its results are gone. Bugs that were reported stay.' })) && (await run(() => testingAPI.deleteRun(id), 'Deleted'))) router.replace(`${devLink('testing')}&project=${project}`);
  };
  return (
    <>
      {reporting && (
        <BugForm
          bug={{ project: r.project, title: reporting.title.slice(0, 160), steps: reporting.steps, expected: reporting.expected, actual: reporting.note, where: r.where, foundBy: 'testing' }}
          data={{ manages: false, canFix: false, projects: [r.project], people: [] }}
          onClose={() => setReporting(null)}
          onSave={(form) => run(() => bugsAPI.create({ ...form, project: r.project._id, run: id, result: reporting._id }), 'Bug reported')}
        />
      )}
      <PageHeader
        back={{ href: `${devLink('testing')}&project=${project}`, label: 'Testing' }}
        title={r.title}
        description={[r.project.name, r.where, r.release && `for release ${r.release.version}`, `started ${shortDate(r.createdAt)}${r.createdBy ? ` by ${r.createdBy.name}` : ''}`].filter(Boolean).join(', ')}
        actions={<>{r.canDelete && <button type="button" disabled={busy} onClick={remove} className="btn-quiet">Delete</button>}{r.finishedAt ? <Badge tone="good" dot>Finished {shortDate(r.finishedAt)}</Badge> : r.canTest && <button type="button" disabled={busy || left > 0} onClick={finish} className="btn-primary">{left ? `${left} left to test` : 'Finish'}</button>}</>}
      />
      <div className="space-y-6">
        <Stats><Stat label="Tested" value={<Blocks value={Math.round(((r.results.length - left) / r.results.length) * 100)} label="Tested" />} /><Stat label="Works" value={count('pass')} /><Stat label="Fails" value={count('fail')} tone={count('fail') ? 'bad' : undefined} /><Stat label="Cannot be tested" value={count('blocked')} /></Stats>
        {byArea(r.results).map(([area, tests]) => (
          <Card key={area} title={area} flush>
            <ul className="divide-y divide-line border-t border-line">
              {tests.map((t) => (
                <li key={t._id} className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 px-5 py-4">
                  <div className="min-w-0 flex-1 basis-72">
                    <p className="break-words font-medium">{t.title}</p>
                    {t.steps && <p className="whitespace-pre-line break-words text-ink-2">{t.steps}</p>}
                    {t.expected && <p className="break-words text-ink-3">{t.expected}</p>}
                    {t.note && <p className={`mt-2 max-w-2xl break-words rounded-lg px-3 py-2 ${t.result === 'fail' ? 'bg-bad-tint text-bad' : 'bg-warn-tint text-warn'}`}>{t.note}</p>}
                    {t.bug ? <button type="button" onClick={() => router.push(devLink('bugs', t.bug._id))} className="link mt-1 text-[13px]">{t.bug.status === 'done' ? 'Bug fixed' : 'Open the bug'}</button> : t.result === 'fail' && r.canReport && <button type="button" onClick={() => setReporting(t)} className="btn-secondary btn-sm mt-2">Report the bug</button>}
                  </div>
                  {r.finishedAt || t.bug || !r.canTest ? <Badge tone={RESULT_TONES[t.result]} dot>{RESULTS[t.result]}</Badge> : (
                    <div role="group" aria-label={`Result of ${t.title}`} className="flex flex-wrap gap-1.5">
                      {['pass', 'fail', 'blocked'].map((k) => <button key={k} type="button" disabled={busy} aria-pressed={t.result === k} onClick={() => mark(t, t.result === k ? 'open' : k)} className={t.result === k ? `btn btn-sm ${{ pass: 'bg-brand-tint text-brand', fail: 'bg-bad-tint text-bad', blocked: 'bg-warn-tint text-warn' }[k]}` : 'btn-secondary btn-sm'}>{RESULTS[k]}</button>)}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
    </>
  );
}

function ProjectTests({ project }) {
  const router = useRouter();
  const confirm = useConfirm();
  const { data, failed, busy, load, run } = useRecords(() => testingAPI.list(project));
  const [editing, setEditing] = useState(null);
  const [starting, setStarting] = useState(false);
  if (failed) return <LoadError what="the tests" onRetry={load} />;
  if (!data) return <PageLoading />;
  const { cases, runs, kinds, canTest } = data;
  const remove = async (t) => {
    if (await confirm({ title: 'Delete this test?', body: `${t.title}. Earlier test runs keep it.` })) run(() => testingAPI.deleteCase(t._id), 'Deleted');
  };
  const start = async (form) => {
    const { data: res } = await testingAPI.createRun({ ...form, project });
    router.push(runLink(project, res.data._id));
  };
  return (
    <>
      {editing && <CaseForm test={editing} areas={[...new Set(cases.map((c) => c.area).filter(Boolean))]} onClose={() => setEditing(null)} onSave={(form) => run(() => (editing._id ? testingAPI.updateCase(editing._id, form) : testingAPI.createCase({ ...form, project })), 'Saved')} />}
      {starting && <RunForm data={data} onClose={() => setStarting(false)} onSave={start} />}
      <PageHeader title="Testing" description="Keep a list of tests for each project, and go through it before every release" actions={canTest && cases.length > 0 && <button type="button" onClick={() => setStarting(true)} className="btn-primary">Start a test run</button>} />
      <div className="space-y-6">
        <ProjectPicker tab="testing" projects={data.projects} value={project} />
        {runs.length > 0 && (
          <Card title="Test runs" flush>
            <ul className="divide-y divide-line border-t border-line">
              {runs.map((r) => (
                <li key={r._id} className="relative flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-3 transition-colors hover:bg-canvas">
                  <div className="min-w-0"><button type="button" onClick={() => router.push(runLink(project, r._id))} className="stretch break-words text-left font-medium">{r.title}</button><p className="text-[13px] text-ink-3">{[shortDate(r.createdAt), r.createdBy?.name, r.release && `release ${r.release.version}`].filter(Boolean).join(', ')}</p></div>
                  <div className="flex flex-wrap gap-1.5">{r.open > 0 && <Badge>{r.open} left</Badge>}<Badge tone="good">{r.pass} work</Badge>{r.fail > 0 && <Badge tone="bad">{r.fail} fail</Badge>}{r.blocked > 0 && <Badge tone="warn">{r.blocked} cannot be tested</Badge>}{!r.finishedAt && <Badge tone="info" dot>Going on</Badge>}</div>
                </li>
              ))}
            </ul>
          </Card>
        )}
        <Card title={cases.length ? `Tests, ${cases.length}` : 'Tests'} action={canTest && cases.length > 0 && <button type="button" onClick={() => setEditing({})} className="btn-secondary btn-sm"><Plus size={14} strokeWidth={1.5} /> Add test</button>} flush>
          {cases.length ? byArea(cases).map(([area, tests]) => (
            <section key={area} className="border-t border-line">
              <h3 className="px-5 pb-1 pt-4 text-[13px] font-normal text-ink-3">{area}</h3>
              <ul className="divide-y divide-line">
                {tests.map((t) => (
                  <li key={t._id} className="flex items-start justify-between gap-4 px-5 py-3">
                    <div className="min-w-0"><p className="break-words font-medium">{t.title}</p>{t.expected && <p className="break-words text-ink-3">{t.expected}</p>}</div>
                    {canTest && <div className="-my-1.5 flex shrink-0"><IconButton icon={Pencil} label={`Edit ${t.title}`} onClick={() => setEditing(t)} /><IconButton icon={Trash2} label={`Delete ${t.title}`} disabled={busy} onClick={() => remove(t)} /></div>}
                  </li>
                ))}
              </ul>
            </section>
          )) : (
            <Empty title="No tests yet" action={canTest && <div className="flex flex-wrap justify-center gap-2">{kinds.map((k) => <button key={k.key} type="button" disabled={busy} onClick={() => run(() => testingAPI.startCases(project, k.key), 'Tests added')} className="btn-secondary btn-sm">{k.label}, {k.count} tests</button>)}<button type="button" onClick={() => setEditing({})} className="btn-quiet btn-sm">Write my own</button></div>}>
              {canTest ? 'Start with a ready list, then change it to fit the project.' : 'Whoever tests this project writes them here.'}
            </Empty>
          )}
        </Card>
      </div>
    </>
  );
}

export default function TestingPanel() {
  const params = useSearchParams();
  const run = params.get('open');
  if (run) return <RunView key={run} id={run} project={params.get('project') || ''} />;
  return <OneProject tab="testing" title="Testing" fetcher={testingAPI.list} View={ProjectTests} />;
}
