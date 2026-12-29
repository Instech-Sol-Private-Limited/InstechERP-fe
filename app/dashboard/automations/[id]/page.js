'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { automationsAPI } from '../../../../lib/api';
import Builder from '../../../../components/automations/Builder';
import Runs from '../../../../components/automations/Runs';
import { Card, LoadError, PageLoading } from '../../../../components/ui';

export default function AutomationPage({ params }) {
  const template = useSearchParams().get('template');
  const isNew = params.id === 'new';
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    setFailed(false);
    try {
      const [catalog, saved] = await Promise.all([automationsAPI.catalog(), isNew ? null : automationsAPI.get(params.id)]);
      const ready = catalog.data.data;
      setData({ catalog: ready, initial: saved ? saved.data.data : ready.templates.find((t) => t.key === template) });
    } catch {
      setFailed(true);
    }
  }, [isNew, params.id, template]);
  useEffect(() => {
    load();
  }, [load]);

  if (failed) return <LoadError what="this automation" onRetry={load} />;
  if (!data) return <PageLoading />;
  return (
    <>
      <Builder initial={data.initial} catalog={data.catalog} />
      {!isNew && <Card title="History" description="The last runs of this automation" flush className="mt-8"><div className="border-t border-line"><Runs automation={params.id} /></div></Card>}
    </>
  );
}
