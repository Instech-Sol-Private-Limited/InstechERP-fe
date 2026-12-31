'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { documentsAPI, mailAPI } from '../../lib/api';
import { plural } from '../../lib/people';
import RecordForm from '../RecordForm';
import PeopleField from '../requests/PeopleField';

// Gives a document to employees: always in their portal, and by email when a mailbox is connected.
// `makeFile` makes the PDF of a written document; an uploaded one goes as it is.
export default function SendForm({ document: d, makeFile, onSent, onClose }) {
  const one = d.about === 'employee';
  const [people, setPeople] = useState(null);
  const [mail, setMail] = useState(null);
  useEffect(() => {
    documentsAPI.people().then((res) => setPeople(res.data.data)).catch(() => { toast.error('Could not load the employees'); onClose(); });
    mailAPI.get().then((res) => setMail(res.data.data)).catch(() => setMail({ boxes: [] }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!people || !mail) return null;
  const boxes = mail.secure ? mail.boxes.filter((b) => !b.needsPassword) : [];
  const person = one && people.find((p) => p._id === String(d.record));
  const canMail = boxes.length > 0 && (!one || !!person?.email);
  const save = async ({ employees, message, subject, email, box }) => {
    if (!employees.length) { toast.error('Choose at least one person'); return false; }
    const file = makeFile ? await makeFile() : undefined;
    const r = (await documentsAPI.send(d._id, { employees, message, subject, email: canMail && email, box, file })).data.data;
    if (r.problem) toast.error(`It is in the portal, but the email was not sent: ${r.problem}`, { duration: 9000 });
    else toast.success([one ? `Sent to ${d.recordName}` : `Sent to ${plural(r.sent, 'person', 'people')}`, r.emailed && 'also by email', r.finished && 'and their request is finished'].filter(Boolean).join(', '));
    if (r.without.length && !r.problem) toast(`No email address in the ERP: ${r.without.join(', ')}. They find it in their portal.`, { duration: 8000 });
    onSent();
    return true;
  };
  return (
    <RecordForm
      title={one ? `Send to ${d.recordName}` : 'Send to employees'}
      description={d.status === 'final' ? 'They can open it under My documents' : 'They can open it under My documents. It becomes final, so what they have and what you keep stay the same'}
      submitLabel="Send"
      initial={{ employees: one ? [String(d.record)] : [], message: '', email: canMail, box: boxes[0]?._id, subject: d.name }}
      onClose={onClose}
      onSave={save}
      sections={(form) => [{ fields: [
        !one && { name: 'employees', wide: true, render: (f, set) => <PeopleField people={people} chosen={f.employees} onChange={(employees) => set({ employees })} /> },
        { name: 'message', label: 'Message', type: 'textarea', wide: true, optional: true, maxLength: 1000, rows: 4 },
        { name: 'email', wide: true, render: (f, set) => (canMail
          ? <label className="flex items-center gap-2.5"><input type="checkbox" checked={f.email} onChange={(e) => set({ email: e.target.checked })} /> Email it too, with the document attached</label>
          : <p className="rounded-lg bg-canvas px-4 py-3 text-[13px] text-ink-2">{boxes.length ? `${d.recordName} has no email address in the ERP, so it only goes to the portal.` : <>It goes to the portal. To email it too, connect a mailbox under <Link href="/email?tab=mailboxes" className="link">Email</Link>.</>}</p>) },
        canMail && form.email && { name: 'subject', label: 'Subject', required: true, wide: true, maxLength: 200 },
        canMail && form.email && boxes.length > 1 && { name: 'box', label: 'From', wide: true, options: boxes.map((b) => [b._id, `${b.name} (${b.address})`]) },
      ] }]}
    />
  );
}
