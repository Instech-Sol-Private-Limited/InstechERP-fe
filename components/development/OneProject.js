'use client';

import { useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useRecords } from '../../hooks/useRecords';
import { devLink } from '../../lib/development';
import { Card, Empty, LoadError, PageHeader, PageLoading } from '../ui';

const address = (tab, project) => `${devLink(tab)}&project=${project}`;

export function ProjectPicker({ tab, projects, value }) {
  const router = useRouter();
  return <select aria-label="Project" value={value} onChange={(e) => router.push(address(tab, e.target.value), { scroll: false })} className="input w-auto max-w-full">{projects.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}</select>;
}

function First({ tab, title, fetcher }) {
  const router = useRouter();
  const { data, failed, load } = useRecords(() => fetcher());
  const first = data && (data.projects.find((p) => p.status === 'active') || data.projects[0])?._id;
  useEffect(() => {
    if (first) router.replace(address(tab, first), { scroll: false });
  }, [first, tab, router]);
  if (failed) return <LoadError what="your projects" onRetry={load} />;
  if (!data || first) return <PageLoading />;
  return <><PageHeader title={title} /><Card flush><Empty title="No projects yet">It works per project. A project shows up here once you are on it.</Empty></Card></>;
}

// A page about one project at a time. The project is in the address; without one, the first is opened.
export default function OneProject({ View, ...props }) {
  const project = useSearchParams().get('project');
  return project ? <View key={project} project={project} /> : <First {...props} />;
}
