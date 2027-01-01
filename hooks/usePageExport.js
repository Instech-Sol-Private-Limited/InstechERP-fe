'use client';

import toast from 'react-hot-toast';
import { useConfirm } from '../components/Confirm';
import { useAuth } from '../contexts/AuthContext';
import { dataAPI } from '../lib/api';
import { csvBlob } from '../lib/csv';
import { errorText } from '../lib/people';
import { hasFullAccess } from '../lib/roles';
import { saveBlob } from '../lib/sheets';

// The figures of one page as a CSV: at once for the Operations Manager and the Super Admin, after their yes for others.
export function usePageExport() {
  const { user } = useAuth();
  const confirm = useConfirm();
  return async (label, fileName, [first, ...rest]) => {
    const width = Math.max(first.length, ...rest.map((r) => r.length));
    const fill = (row) => Array.from({ length: width }, (_, i) => row[i] ?? '');
    const direct = hasFullAccess(user);
    const note = direct ? '' : await confirm({ title: `Ask to export ${label}?`, body: 'The Operations Manager or the Super Admin has to say yes. Then you can download it for 7 days.', action: 'Ask', danger: false, input: { label: 'What is it for?' } });
    if (note === null) return;
    try {
      await dataAPI.page({ label, fileName, note, headers: fill(first), rows: rest.map(fill) });
      if (direct) saveBlob(csvBlob([first, ...rest]), fileName);
      else toast.success('Asked. You get a message when it is ready.');
    } catch (err) {
      toast.error(errorText(err, 'Could not export. Please try again.'));
    }
  };
}
