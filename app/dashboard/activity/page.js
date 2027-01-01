'use client';

import { Suspense } from 'react';
import ActivityList from '../../../components/activity/ActivityList';
import SystemLog from '../../../components/activity/SystemLog';
import { PageHeader, PageLoading, Tabs } from '../../../components/ui';
import { useTab } from '../../../hooks/useTab';

const TABS = [['activity', 'Activity'], ['deleted', 'Deleted records'], ['system', 'System log']];
const ABOUT = {
  activity: 'Who added, changed or deleted what, and who signed in.',
  deleted: 'Nothing is ever really deleted. It is hidden from everybody, kept here, and can be restored.',
  system: 'What the program itself reports: requests, warnings and errors.',
};

function ActivityPage() {
  const [tab, setTab] = useTab(TABS.map(([id]) => id), 'activity');
  return (
    <>
      <PageHeader title="Activity and logs" description={ABOUT[tab]} />
      <div className="toolbar mb-5"><Tabs items={TABS} value={tab} onChange={setTab} className="!mx-0 !px-0" /></div>
      {tab === 'system' ? <SystemLog /> : <ActivityList key={tab} deleted={tab === 'deleted'} />}
    </>
  );
}

export default function Page() {
  return <Suspense fallback={<PageLoading />}><ActivityPage /></Suspense>;
}
