'use client';

import { useRef } from 'react';
import { myDocumentsAPI } from '../../lib/api';
import { WANTED } from '../../lib/requests';
import FilePick from '../documents/FilePick';
import RecordForm from '../RecordForm';

// Uploads what an employee chose, and gives the numbers for their message. A file that arrived is not sent
// again when the message after it fails. `where` is { request } or { desk }.
export function useUploads(where) {
  const done = useRef(new Map());
  return async (chosen) => {
    for (const [category, files] of chosen) {
      for (const f of files) if (!done.current.has(f)) done.current.set(f, (await myDocumentsAPI.give({ ...where, category, file: { name: f.name, data: f.data } })).data.data._id); // eslint-disable-line no-await-in-loop
    }
    return chosen.flatMap(([, files]) => files.map((f) => done.current.get(f)));
  };
}

// What is about money in somebody's name is not sent to the AI.
const PRIVATE = ['salary_certificate', 'tax_certificate', 'bank_details', 'advance'];
const aiFor = (r) => (!r || PRIVATE.includes(r.topic) ? null : { original: [r.title, ...r.messages.map((m) => `${m.side === 'staff' ? 'Office' : 'Employee'}: ${m.text}`)].join('\n') });

// An answer with words, a link, files, or all of them. `uploads` is the request an employee answers, with what it `wants`,
// and `about` the one that anybody answers.
export default function ReplyForm({ title, description, submitLabel = 'Send', needed = true, uploads, about, onSave, onClose }) {
  const upload = useUploads({ request: uploads?._id });
  const wants = uploads?.wants || [];
  const chosen = (form) => [...wants.map((key) => [key, form.wanted[key] || []]), ['other', form.files]];
  const count = (form) => chosen(form).reduce((s, [, f]) => s + f.length, 0);
  return (
    <RecordForm
      title={title}
      description={description}
      submitLabel={submitLabel}
      initial={{ text: '', link: '', files: [], wanted: {} }}
      onClose={onClose}
      onSave={async ({ text, link, ...form }) => onSave({ text, link, ...(uploads && { files: await upload(chosen(form)) }) })}
      sections={(form) => [{ fields: [
        ...wants.map((key) => ({ name: key, wide: true, render: (f, set) => <div><p className="mb-1.5 font-medium">{WANTED.find(([k]) => k === key)?.[1] || 'Document'}</p><FilePick compact multiple={key === 'education'} value={f.wanted[key] || []} onChange={(files) => set({ wanted: { ...f.wanted, [key]: files } })} /></div> })),
        { name: 'text', label: 'Message', type: 'textarea', wide: true, maxLength: 1000, rows: wants.length ? 3 : 5, ai: aiFor(about), ...(needed && !form.link && !count(form) ? { required: true } : { optional: true }) },
        uploads && { name: 'files', wide: true, render: (f, set) => <FilePick compact multiple value={f.files} onChange={(files) => set({ files })} label={wants.length ? 'Add another file' : 'Add a file'} /> },
        { name: 'link', label: 'Link', type: 'url', wide: true, optional: true, maxLength: 500, placeholder: 'https://', hint: uploads ? undefined : 'To give them a document, press Send on the document itself' },
      ].filter(Boolean) }]}
    />
  );
}
