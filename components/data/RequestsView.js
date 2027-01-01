'use client';

import { useAuth } from '../../contexts/AuthContext';
import { formatMoment } from '../../lib/people';
import { Card, DataTable, Empty, LoadError, Loading } from '../ui';
import RequestPanel, { RequestBadge, requestTitle } from './RequestPanel';

export default function RequestsView({ records, direct, open, onOpen }) {
  const { user } = useAuth();
  const { data, failed, load, run } = records;
  if (failed) return <LoadError what="the requests" onRetry={load} />;
  if (!data) return <Card flush><Loading /></Card>;
  const { waiting, mine, others } = data;
  const request = open && [...waiting, ...mine, ...others].find((r) => r._id === open);
  const list = (title, rows, { who = true, empty } = {}) => (
    <Card flush title={title}>
      <DataTable
        label={title}
        rows={rows}
        onOpen={(r) => onOpen(r._id)}
        empty={empty}
        columns={[
          { label: 'Request', cell: (r) => <span className="block min-w-0 break-words font-medium">{requestTitle(r)}</span> },
          who && { label: 'By', cell: (r) => r.by?.name || '—' },
          { label: 'Rows', right: true, cell: (r) => r.count },
          { label: 'On', cell: (r) => <span className="whitespace-nowrap">{formatMoment(r.createdAt)}</span> },
          { label: 'Status', cell: (r) => <RequestBadge request={r} /> },
        ].filter(Boolean)}
      />
    </Card>
  );
  return (
    <div className="space-y-6">
      {request && <RequestPanel key={request._id} request={request} decides={direct} mine={request.by?._id === user._id} run={run} onClose={() => onOpen(null)} />}
      {direct && list('Waiting for your answer', waiting, { empty: <Empty title="Nothing is waiting">When somebody wants to import or export, it comes here first.</Empty> })}
      {list(direct ? 'Your own' : 'Your requests', mine, { who: false, empty: <Empty title="No requests yet">What you import or export is listed here.</Empty> })}
      {direct && others.length > 0 && list('Everybody else', others)}
    </div>
  );
}
