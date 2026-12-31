'use client';

import toast from 'react-hot-toast';
import { soldiersAPI } from '../../lib/api';
import RecordForm from '../RecordForm';

// `people` is the list to choose from; with `to` the colleague is already chosen.
export default function Thanks({ to, people = [], onClose, onSent }) {
  return (
    <RecordForm
      title={to ? `Thank ${to.name}` : 'Thank a colleague'}
      description="You can thank three colleagues a week, each of them once"
      initial={{ person: to?._id || '', text: '' }}
      submitLabel="Send thanks"
      onClose={onClose}
      onSave={async (form) => {
        await soldiersAPI.thank(form.person, form.text);
        toast.success('Thanks sent');
        onSent?.();
      }}
      sections={[{ fields: [
        !to && { name: 'person', label: 'Colleague', required: true, wide: true, options: [['', 'Choose'], ...people.map((p) => [p._id, p.name])] },
        { name: 'text', label: 'What did they do?', type: 'textarea', rows: 3, required: true, minLength: 5, maxLength: 200, wide: true, placeholder: 'For example: helped me find a bug before the launch' },
      ] }]}
    />
  );
}
