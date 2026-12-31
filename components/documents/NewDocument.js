'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronRight, FilePlus2 } from 'lucide-react';
import { docTemplatesAPI, documentsAPI } from '../../lib/api';
import { useRecords } from '../../hooks/useRecords';
import { errorText } from '../../lib/people';
import SidePanel from '../SidePanel';
import { LoadError, Loading, SearchInput } from '../ui';

const ASK = { employee: 'Which employee?', candidate: 'Which candidate?', lead: 'Which client?', project: 'Which project?', invoice: 'Which invoice?' };
const MOST = 60;

function Row({ title, detail, disabled, onClick }) {
  return (
    <li><button type="button" disabled={disabled} onClick={onClick} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-canvas disabled:opacity-60"><span className="min-w-0"><span className="block truncate font-medium">{title}</span>{detail && <span className="block truncate text-[13px] text-ink-3">{detail}</span>}</span><ChevronRight size={16} strokeWidth={1.75} className="shrink-0 text-ink-3" /></button></li>
  );
}

function Records({ about, disabled, onPick }) {
  const { data, failed, load } = useRecords(() => documentsAPI.records(about));
  const [query, setQuery] = useState('');
  if (failed) return <LoadError what="the list" onRetry={load} />;
  if (!data) return <Loading />;
  const found = data.filter((r) => `${r.label} ${r.detail || ''}`.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <>
      <SearchInput value={query} onChange={setQuery} placeholder="Search" className="mb-3 sm:w-full" />
      {found.length ? <ul className="divide-y divide-line rounded-lg border border-line">{found.slice(0, MOST).map((r) => <Row key={r._id} title={r.label} detail={r.detail} disabled={disabled} onClick={() => onPick(r._id)} />)}</ul> : <p className="py-6 text-center text-ink-3">{data.length ? 'Nothing found' : about === 'invoice' ? 'There is no invoice yet that was marked as sent' : 'There is nothing here yet'}</p>}
      {found.length > MOST && <p className="mt-2 text-[13px] text-ink-3">Search to see the other {found.length - MOST}.</p>}
    </>
  );
}

// Two questions at most: which template, and whom or what it is about. Either can be known already.
export default function NewDocument({ about, record, template: wanted, request, onClose }) {
  const router = useRouter();
  const { data, failed, load } = useRecords(docTemplatesAPI.list);
  const [chosen, setChosen] = useState(wanted || null);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const template = data?.templates.find((t) => t._id === chosen || t.standard === chosen);

  const make = async (body) => {
    setBusy(true);
    setProblem('');
    try {
      router.push(`/documents/${(await documentsAPI.create({ ...body, request })).data.data._id}`);
    } catch (err) {
      setProblem(errorText(err, 'Could not make the document. Please try again.'));
      setBusy(false);
    }
  };
  const pick = (t) => {
    if (t.about === 'none') make({ template: t._id });
    else if (record && t.about === about) make({ template: t._id, record });
    else setChosen(t._id);
  };
  // A template that needs nothing else is made at once when it was chosen in the gallery.
  const ready = !!template && template.about === 'none' && !!wanted;
  useEffect(() => { if (ready) make({ template: template._id }); }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps

  const asking = template && template.about !== 'none' && !(record && template.about === about);
  const known = template && record && template.about === about;
  const fitting = (data?.templates || []).filter((t) => (!about || t.about === about) && `${t.name} ${t.note}`.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <SidePanel
      title={asking ? ASK[template.about] : known ? template.name : 'New document'}
      onClose={onClose}
      footer={chosen && data && !ready && <><button type="button" disabled={busy} onClick={() => setChosen(null)} className="btn-quiet mr-auto">Another template</button>{known && <button type="button" disabled={busy} onClick={() => make({ template: template._id, record })} className="btn-primary">{busy ? 'Making it…' : 'Make the document'}</button>}</>}
    >
      {problem && <p role="alert" className="mb-4 rounded-lg bg-bad-tint px-4 py-3 font-medium text-bad">{problem}</p>}
      {failed ? <LoadError what="the templates" onRetry={load} /> : !data || ready ? <Loading /> : asking ? (
        <><p className="mb-4 text-ink-2">{template.name}. Names, dates and other details are filled in for you.</p><Records key={template.about} about={template.about} disabled={busy} onPick={(id) => make({ template: template._id, record: id })} /></>
      ) : known ? (
        <p className="text-ink-2">{template.note || 'The details from the ERP are filled in for you.'}</p>
      ) : (
        <>
          <SearchInput value={query} onChange={setQuery} placeholder="Search templates" className="mb-4 sm:w-full" />
          {data.areas.map((a) => {
            const rows = fitting.filter((t) => t.area === a.key);
            return rows.length > 0 && <section key={a.key} className="mb-5"><h3 className="mb-2 font-semibold">{a.label}</h3><ul className="divide-y divide-line rounded-lg border border-line">{rows.map((t) => <Row key={t._id} title={t.name} detail={t.note} disabled={busy} onClick={() => pick(t)} />)}</ul></section>;
          })}
          {!fitting.length && <p className="py-6 text-center text-ink-3">No template fits</p>}
          {!about && <button type="button" disabled={busy} onClick={() => make({ template: 'blank', area: data.areas[0].key })} className="btn-secondary w-full"><FilePlus2 size={16} strokeWidth={1.5} /> Start with an empty page</button>}
        </>
      )}
    </SidePanel>
  );
}
