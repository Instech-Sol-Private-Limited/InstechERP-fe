import { statusLabel, statusTone } from '../lib/people';

export default function StatusBadge({ status }) {
  return <span className={`badge capitalize ${statusTone(status)}`}>{statusLabel(status)}</span>;
}
