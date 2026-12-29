import RecordForm from '../RecordForm';

// An answer with words, a link, or both.
export default function ReplyForm({ title, description, submitLabel = 'Send', needed = true, onSave, onClose }) {
  return (
    <RecordForm
      title={title}
      description={description}
      submitLabel={submitLabel}
      initial={{ text: '', link: '' }}
      onClose={onClose}
      onSave={onSave}
      sections={(form) => [{ fields: [
        { name: 'text', label: 'Message', type: 'textarea', wide: true, maxLength: 1000, rows: 5, required: needed && !form.link, optional: !needed },
        { name: 'link', label: 'Link to a file', type: 'url', wide: true, optional: true, maxLength: 500, placeholder: 'https://', hint: 'The ERP does not store files. Put it on Google Drive, share it only with the person who needs it, and paste the link' },
      ] }]}
    />
  );
}
