'use client';

import dynamic from 'next/dynamic';
import { PageLoading } from '../../../components/ui';

// The editor is large, so it is only loaded where somebody writes.
const DocumentEditor = dynamic(() => import('../../../components/documents/DocumentEditor'), { ssr: false, loading: PageLoading });

export default function DocumentPage({ params }) {
  return <DocumentEditor key={params.id} id={params.id} />;
}
