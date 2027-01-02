'use client';

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { ChevronDown } from 'lucide-react';
import { automationsAPI } from '../../lib/api';
import { errorText, formatMoment } from '../../lib/people';
import { useConfirm } from '../Confirm';
import { Badge, Empty, LoadError, Loading } from '../ui';

const STATUS = {
  queued: ['info', 'Starting'], running: ['info', 'Running'], waiting: ['warn', 'Waiting'], done: ['good', 'Finished'], stopped: ['plain', 'Stopped'], failed: ['bad', 'Failed'],
};
const lineTone = { failed: 'text-bad', rejected: 'text-bad', skipped: 'text-warn' };

function Run({ run, showName, onChanged }) {
  const confirm = useConfirm();
  const [open, setOpen] = useState(false);
  const [tone, text] = STATUS[run.status];
  const active = ['queued', 'running', 'waiting'].includes(run.status);
  const last = run.log[run.log.length - 1];
  const stop = async () => {
    if (!(await confirm({ title: 'Stop this run?', body: 'The steps that are left will not happen, and its open tasks are cancelled.', action: 'Stop it' }))) return;
    try {
      await automationsAPI.stopRun(run._id);
      toast.success('Run stopped');
    } catch (err) {
      toast.error(errorText(err, 'Could not stop the run'));
    }
    onChanged();
  };
  const [trying, setTrying] = useState(false);
  const retry = async () => {
    setTrying(true);
    try {
      await automationsAPI.retryRun(run._id);
      toast.success('It went on from the step that failed');
    } catch (err) {
      toast.error(errorText(err, 'Could not try it again'));
    }
    setTrying(false);
    onChanged();
  };
  return (
    <li className="px-5 py-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-w-0 flex-1 items-start gap-2 rounded-lg text-left">
          <ChevronDown size={16} strokeWidth={1.5} className={`mt-0.5 shrink-0 text-ink-3 transition-transform ${open ? '' : '-rotate-90'}`} />
          <span className="min-w-0">
            <span className="block break-words font-medium">{[showName && run.automationName, run.about].filter(Boolean).join(': ') || run.trigger}</span>
            <span className="block break-words text-[13px] text-ink-3">{formatMoment(run.createdAt)}{last ? `. ${last.message}` : ''}</span>
          </span>
        </button>
        <span className="flex items-center gap-2">
          {active && <button type="button" onClick={stop} className="btn-quiet btn-sm">Stop</button>}
          {run.status === 'failed' && <button type="button" onClick={retry} disabled={trying} className="btn-secondary btn-sm">{trying ? 'Trying…' : 'Try again'}</button>}
          <Badge tone={tone} dot>{text}</Badge>
        </span>
      </div>
      {open && (
        <ol className="ml-6 mt-3 space-y-2 border-l border-line pl-4 text-[13px]">
          {run.log.map((l, i) => (
            <li key={i} className={lineTone[l.status] || 'text-ink-2'}>
              <span className="text-ink-3">{formatMoment(l.at)}{l.step >= 0 ? `, step ${l.step + 1}` : ''}</span>
              <span className="block break-words">{l.message}</span>
            </li>
          ))}
          {run.status === 'waiting' && run.resumeAt && <li className="text-ink-3">Continues {formatMoment(run.resumeAt)}</li>}
          {!run.log.length && <li className="text-ink-3">Nothing has happened yet</li>}
        </ol>
      )}
    </li>
  );
}

// What automations did, newest first. All of them, or one.
export default function Runs({ automation }) {
  const [runs, setRuns] = useState(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    setFailed(false);
    try {
      setRuns((await automationsAPI.runs(automation ? { automation } : {})).data.data);
    } catch {
      setFailed(true);
    }
  }, [automation]);
  useEffect(() => {
    load();
  }, [load]);
  if (failed) return <LoadError what="the history" onRetry={load} />;
  if (!runs) return <Loading />;
  if (!runs.length) return <Empty title="Nothing has run yet">Each time an automation starts, you can follow its steps here.</Empty>;
  return <ul className="divide-y divide-line">{runs.map((r) => <Run key={r._id} run={r} showName={!automation} onChanged={load} />)}</ul>;
}
