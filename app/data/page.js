'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Download, Upload } from 'lucide-react';
import toast from 'react-hot-toast';
import { useRecords } from '../../hooks/useRecords';
import { dataAPI } from '../../lib/api';
import ExportPanel from '../../components/data/ExportPanel';
import ImportView from '../../components/data/ImportView';
import RequestsView from '../../components/data/RequestsView';
import { Card, Empty, LoadError, PageHeader, PageLoading, SearchInput, Tabs } from '../../components/ui';

// One list with its two buttons.
function ListRow({ set, onExport, onImport }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-3">
      <div className="min-w-0 flex-1 basis-52">
        <p className="font-medium">{set.label}</p>
        {(set.why || set.about) && <p className="text-[13px] text-ink-3">{set.why ? `Only goes out. ${set.why}` : set.about}</p>}
      </div>
      <span className="flex gap-2">
        {set.canImport && <button type="button" aria-label={`Import ${set.label}`} onClick={onImport} className="btn-secondary btn-sm"><Upload size={15} strokeWidth={1.5} /> Import</button>}
        <button type="button" aria-label={`Export ${set.label}`} onClick={onExport} className="btn-secondary btn-sm"><Download size={15} strokeWidth={1.5} /> Export</button>
      </span>
    </li>
  );
}

function DataPage() {
  const router = useRouter();
  const params = useSearchParams();
  const { data, failed, load } = useRecords(dataAPI.lists);
  const requests = useRecords(dataAPI.requests);
  const [query, setQuery] = useState('');
  const [exporting, setExporting] = useState(null);
  if (failed) return <LoadError what="the lists" onRetry={load} />;
  if (!data) return <PageLoading />;

  const { direct, sets } = data;
  const go = (to) => router.push(to ? `/data?${to}` : '/data', { scroll: false });
  const tab = params.get('tab') === 'requests' ? 'requests' : 'lists';
  const wanted = (params.get('set') || '').split(',').filter(Boolean);
  const importing = sets.find((s) => s.canImport && s.key === params.get('import'));
  const asked = (saved) => {
    requests.load();
    if (saved) return;
    toast.success('Sent for approval. You get a message with the answer.');
    go('tab=requests');
  };
  const panel = exporting && <ExportPanel set={exporting} direct={direct} onClose={() => setExporting(null)} onAsked={asked} />;
  if (importing) return <>{panel}<ImportView key={importing.key} set={importing} direct={direct} onExport={() => setExporting(importing)} onAsked={() => asked(false)} /></>;

  const fits = (s) => `${s.label} ${s.group}`.toLowerCase().includes(query.trim().toLowerCase());
  const near = query ? [] : sets.filter((s) => wanted.includes(s.key));
  const groups = [...new Set(sets.map((s) => s.group))].map((name) => [name, sets.filter((s) => s.group === name && fits(s))]).filter(([, list]) => list.length);
  const card = (title, list) => (
    <Card key={title} flush title={title} className="self-start">
      <ul className="divide-y divide-line">{list.map((s) => <ListRow key={s.key} set={s} onExport={() => setExporting(s)} onImport={() => go(`import=${s.key}`)} />)}</ul>
    </Card>
  );
  const open = direct ? requests.data?.waiting.length : requests.data?.mine.filter((r) => r.status === 'waiting').length;
  return (
    <>
      {panel}
      <PageHeader title="Import and export" description={direct ? 'Take any list out as Excel or CSV, or bring one in. Others need your yes first.' : 'Take a list out as Excel or CSV, or bring one in. The Operations Manager has to approve it first.'} />
      <div className="toolbar mb-5 justify-between">
        <Tabs items={[['lists', 'Lists'], ['requests', direct ? 'Requests and history' : 'My requests', open || undefined]]} value={tab} onChange={(id) => go(id === 'lists' ? '' : 'tab=requests')} className="!mx-0 !px-0" />
        {tab === 'lists' && sets.length > 8 && <SearchInput value={query} onChange={setQuery} placeholder="Find a list" />}
      </div>
      {tab === 'requests' ? (
        <RequestsView records={requests} direct={direct} open={params.get('open')} onOpen={(id) => go(`tab=requests${id ? `&open=${id}` : ''}`)} />
      ) : near.length ? (
        <div className="max-w-3xl space-y-4">
          {card('From the page you came from', near)}
          <button type="button" onClick={() => go('')} className="link">Show all lists</button>
        </div>
      ) : groups.length ? (
        <div className="grid gap-6 xl:grid-cols-2">{groups.map(([name, list]) => card(name, list))}</div>
      ) : <Card><Empty title="No list matches">Try another word.</Empty></Card>}
    </>
  );
}

export default function Page() {
  return <Suspense fallback={<PageLoading />}><DataPage /></Suspense>;
}
