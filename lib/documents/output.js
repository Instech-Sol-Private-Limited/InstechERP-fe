'use client';

import { documentsAPI, letterheadsAPI } from '../api';
import { saveBlob } from './files';

const safeName = (name) => name.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() || 'Document';

export async function downloadWord({ name, content, paper, labels }) {
  const { toWord } = await import('./word');
  const own = String(paper._id).match(/^(.+)\/own$/)?.[1];
  const file = paper.kind !== 'word' ? null : (await (own ? documentsAPI.paperFile(own) : letterheadsAPI.file(paper._id))).data;
  saveBlob(await toWord({ content, paper, file, labels }), `${safeName(name)}.docx`);
}
export { safeName };
