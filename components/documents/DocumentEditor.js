'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { ArrowLeft, Check, Copy, FileDown, Lock, Unlock, Printer, Trash2 } from 'lucide-react';
import { documentsAPI } from '../../lib/api';
import { blanksIn } from '../../lib/documents/extensions';
import { downloadWord } from '../../lib/documents/output';
import { errorText, plural, shortDate } from '../../lib/people';
import { usePaper } from '../../hooks/usePaper';
import { useConfirm } from '../Confirm';
import { Badge, IconButton, LoadError, PageLoading } from '../ui';
import PaperSelect from './PaperSelect';
import PrintPages from './PrintPages';
import Side from './Side';
import Writer from './Writer';

const STATES = { saved: 'Saved', waiting: 'Saving…', failed: 'Not saved' };

export default function DocumentEditor({ id }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [name, setName] = useState('');
  const [letterhead, setLetterhead] = useState('');
  const [state, setState] = useState('saved');
  const [blanks, setBlanks] = useState([]);
  const [printing, setPrinting] = useState(null);
  const [busy, setBusy] = useState(false);
  const editor = useRef(null);
  const pending = useRef({}); // what the server does not have yet
  const seen = useRef(null);
  const timer = useRef();
  const saving = useRef(null);
  const stuck = useRef(false); // somebody else's version is newer, so nothing may be sent any more
  const { paper, list } = usePaper(letterhead);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const { data: { data: d } } = await documentsAPI.get(id);
      seen.current = d.document.updatedAt;
      pending.current = {};
      stuck.current = false;
      setData(d);
      setName(d.document.name);
      setLetterhead(d.document.letterhead);
      setState('saved');
    } catch {
      setFailed(true);
    }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  // One save at a time, each with the time of the one before, so the server notices when somebody else was in between.
  const save = useCallback(async () => {
    clearTimeout(timer.current);
    if (saving.current) await saving.current;
    const change = pending.current;
    if (stuck.current) return false;
    if (!Object.keys(change).length) return true;
    pending.current = {};
    const body = { ...change, seen: seen.current };
    if (change.content) body.content = change.content.getJSON();
    if (body.name !== undefined && !body.name.trim()) delete body.name;
    saving.current = documentsAPI.save(id, body).then((res) => {
      seen.current = res.data.data.updatedAt;
      if (!Object.keys(pending.current).length) setState('saved');
      return true;
    }).catch((err) => {
      pending.current = { ...change, ...pending.current };
      setState('failed');
      if (err.response?.status === 409) stuck.current = true;
      toast.error(errorText(err, 'Not saved. Check your connection; the ERP tries again when you type.'), { id: 'document-save' });
      return false;
    });
    const done = await saving.current;
    saving.current = null;
    return done;
  }, [id]);
  const change = useCallback((patch) => {
    pending.current = { ...pending.current, ...patch };
    if (stuck.current) return;
    setState('waiting');
    clearTimeout(timer.current);
    timer.current = setTimeout(save, 900);
  }, [save]);

  // Nothing is lost when somebody leaves in the middle of a sentence.
  useEffect(() => {
    const warn = (e) => {
      if (!Object.keys(pending.current).length) return;
      save();
      e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => {
      window.removeEventListener('beforeunload', warn);
      save();
    };
  }, [save]);

  const document_ = data?.document;
  const final = document_?.status === 'final';
  const editable = !!document_?.canEdit && !final;

  const complete = useCallback(async (what) => {
    if (!blanksIn(editor.current.state.doc).length) return true;
    return confirm({ title: `${plural(blanksIn(editor.current.state.doc).length, 'blank is', 'blanks are')} still open`, body: 'They are marked in yellow, and would be in the document as they are.', action: what, danger: false });
  }, [confirm]);
  const print = useCallback(async () => {
    if (!editor.current || !paper || !(await complete('Print anyway'))) return;
    setPrinting(editor.current.getJSON());
  }, [complete, paper]);
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        print();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [print]);

  if (failed) return <LoadError what="this document" onRetry={load} />;
  if (!data || !paper) return <PageLoading />;

  const run = async (work, message) => {
    setBusy(true);
    try {
      await work();
      if (message) toast.success(message);
    } catch (err) {
      toast.error(errorText(err, err.response ? 'That did not work. Please try again.' : err.message || 'That did not work. Please try again.'));
    }
    setBusy(false);
  };
  const word = async () => {
    if (await complete('Download anyway')) run(() => downloadWord({ name, content: editor.current.getJSON(), paper, labels: data.labels }));
  };
  const finish = async () => {
    if (!(await complete('Make it final anyway'))) return;
    run(async () => {
      if (!(await save())) throw new Error('The last changes are not saved yet, so it cannot be made final.');
      await documentsAPI.final(id);
      await load();
    }, 'The document is final');
  };
  const remove = async () => {
    if (!(await confirm({ title: `Delete ${name}?`, body: 'This cannot be undone.' }))) return;
    run(async () => {
      clearTimeout(timer.current);
      pending.current = {};
      await documentsAPI.delete(id);
      router.push('/documents');
    }, 'Deleted');
  };
  const nextBlank = () => {
    const all = blanksIn(editor.current.state.doc);
    const at = editor.current.state.selection.to;
    const next = all.find((b) => b.from >= at) || all[0];
    if (!next) return;
    const chain = editor.current.chain().focus();
    (next.field ? chain.setNodeSelection(next.from) : chain.setTextSelection(next)).scrollIntoView().run();
  };
  const insert = (d) => {
    const lines = d.value.split('\n').flatMap((text, i) => [...(i ? [{ type: 'hardBreak' }] : []), ...(text ? [{ type: 'text', text }] : [])]);
    editor.current.chain().focus().insertContent(lines).run();
    if (d.pay) change({ pay: true });
  };

  return (
    <div className="-mt-6">
      {printing && <PrintPages name={name} content={printing} labels={data.labels} paper={paper} onDone={() => setPrinting(null)} />}
      <div className="-mx-5 flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line bg-surface px-3 py-2.5 md:-mx-8 md:px-5">
        <Link href="/documents" aria-label="All documents" title="All documents" className="btn-icon"><ArrowLeft size={18} strokeWidth={1.75} /></Link>
        <div className="min-w-0 flex-1 basis-60">
          <input aria-label="Name of the document" value={name} disabled={!editable} maxLength={140} onChange={(e) => { setName(e.target.value); change({ name: e.target.value }); }} className="h-8 w-full min-w-0 truncate rounded-md bg-transparent px-1.5 text-[16px] font-semibold hover:bg-canvas focus:bg-canvas focus:outline-none disabled:hover:bg-transparent" />
          <p className="flex items-center gap-2 px-1.5 text-[13px] text-ink-3">
            {document_.number}
            {final ? <Badge tone="good" dot>Final</Badge> : editable ? <span role="status" className={state === 'failed' ? 'font-medium text-bad' : ''}>{STATES[state]}</span> : <span>You can read this, not change it</span>}
            {state === 'failed' && <button type="button" onClick={() => (stuck.current ? load() : save())} className="link">{stuck.current ? 'Load the newer version' : 'Try again'}</button>}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {final && document_.canEdit && <button type="button" disabled={busy} onClick={() => run(async () => { await documentsAPI.reopen(id); await load(); }, 'You can change it again')} className="btn-quiet"><Unlock size={16} strokeWidth={1.5} /> Open for changes</button>}
          {editable && <button type="button" disabled={busy} onClick={finish} className="btn-quiet"><Check size={16} strokeWidth={1.5} /> Mark as final</button>}
          <button type="button" disabled={busy} onClick={word} className="btn-secondary"><FileDown size={16} strokeWidth={1.5} /> Word</button>
          <button type="button" disabled={busy || !!printing} onClick={print} className="btn-primary"><Printer size={16} strokeWidth={1.5} /> Print or save as PDF</button>
        </div>
      </div>
      <Writer
        key={`${id}-${document_.updatedAt}-${document_.status}`}
        content={document_.content}
        labels={data.labels}
        paper={paper}
        editable={editable}
        filling={editable}
        onReady={(e) => { editor.current = e; setBlanks(blanksIn(e.state.doc)); }}
        onChange={(e) => { setBlanks(blanksIn(e.state.doc)); change({ content: e }); }}
        side={(
          <>
            {editable && (
              <div className="border-b border-line p-5">
                {blanks.length ? (
                  <div className="rounded-lg bg-warn-tint p-4">
                    <p className="font-semibold text-warn">{plural(blanks.length, 'blank')} to fill in</p>
                    <p className="mt-0.5 text-[13px] text-ink-2">Marked in yellow. Click one and type.</p>
                    <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={nextBlank} className="btn-secondary btn-sm mt-3">Next blank</button>
                  </div>
                ) : <p className="flex items-center gap-2 rounded-lg bg-brand-tint p-4 font-medium text-brand"><Check size={16} strokeWidth={2} /> No blanks left</p>}
              </div>
            )}
            <Side title="Document">
              <div className="space-y-4">
                <PaperSelect value={letterhead} list={list} disabled={!editable} onChange={(v) => { setLetterhead(v); change({ letterhead: v }); }} />
                <dl className="space-y-1.5 text-[13px]">
                  {[['About', document_.recordName], ['Template', document_.templateName], ['Made by', document_.createdBy?.name], ['Made on', shortDate(document_.createdAt)], final && ['Final since', `${shortDate(document_.finalAt)}${document_.finalBy ? `, ${document_.finalBy.name}` : ''}`]].filter((row) => row && row[1]).map(([k, v]) => <div key={k} className="flex gap-3"><dt className="w-20 shrink-0 text-ink-3">{k}</dt><dd className="min-w-0 break-words">{v}</dd></div>)}
                </dl>
                {document_.pay && <p className="flex gap-2 text-[13px] text-ink-2"><Lock size={14} strokeWidth={1.75} className="mt-0.5 shrink-0" /> Holds a salary, so only people who may see salaries can open it.</p>}
                <div className="flex items-center gap-1">
                  <IconButton icon={Copy} label="Make a copy" disabled={busy} onClick={() => run(async () => { await save(); router.push(`/documents/${(await documentsAPI.copy(id)).data.data._id}`); }, 'This is the copy')} />
                  {editable && <IconButton icon={Trash2} label="Delete this document" disabled={busy} onClick={remove} />}
                </div>
              </div>
            </Side>
            {editable && data.details.length > 0 && (
              <Side title="Details from the ERP" note="Click one to put it in the text">
                <ul className="-mx-2">
                  {data.details.map((d) => <li key={d.key}><button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => insert(d)} className="w-full rounded-md px-2 py-1.5 text-left hover:bg-canvas"><span className="block text-[13px] text-ink-3">{d.label}</span><span className="block truncate">{d.value}</span></button></li>)}
                </ul>
              </Side>
            )}
          </>
        )}
      />
    </div>
  );
}
