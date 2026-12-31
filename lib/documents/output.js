'use client';

import { letterheadsAPI } from '../api';

const safeName = (name) => name.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() || 'Document';

export async function downloadWord({ name, content, paper, labels }) {
  const { toWord } = await import('./word');
  const file = paper.kind === 'word' ? (await letterheadsAPI.file(paper._id)).data : null;
  const url = URL.createObjectURL(await toWord({ content, paper, file, labels }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${safeName(name)}.docx`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
export { safeName };
