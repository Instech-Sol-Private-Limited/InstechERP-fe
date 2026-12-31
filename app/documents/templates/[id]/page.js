'use client';

import dynamic from 'next/dynamic';
import { PageLoading } from '../../../../components/ui';

// The editor is large, so it is only loaded where somebody writes.
const TemplateEditor = dynamic(() => import('../../../../components/documents/TemplateEditor'), { ssr: false, loading: PageLoading });

export default function TemplatePage({ params }) {
  return <TemplateEditor id={params.id} />;
}
