import { ExternalLink } from 'lucide-react';
import { kindName, trainingState } from '../../lib/growth';
import { shortDate } from '../../lib/people';
import { Badge } from '../ui';

export function TrainingState({ training }) {
  const [tone, label] = trainingState(training);
  return <Badge tone={tone} dot>{label}</Badge>;
}

export const Out = ({ href, children }) => /^https?:/.test(href || '') && <a href={href} target="_blank" rel="noreferrer" className="link inline-flex items-center gap-1">{children} <ExternalLink size={13} strokeWidth={1.75} aria-hidden="true" /></a>;

// What it is and until when, in one line.
export const aboutTraining = (t) => [kindName(t.kind), t.provider, t.startOn && ['planned', 'asked'].includes(t.status) && `from ${shortDate(t.startOn)}`, t.dueOn && ['planned', 'started'].includes(t.status) && `finish by ${shortDate(t.dueOn)}`, t.status === 'finished' && `finished ${shortDate(t.finishedOn)}`, t.status === 'confirmed' && `confirmed ${shortDate(t.confirmedOn)}`, t.certificateExpiresOn && `certificate until ${shortDate(t.certificateExpiresOn)}`].filter(Boolean).join(', ');

export const certificateFields = [
  { name: 'certificateLink', label: 'Link to the certificate', type: 'url', optional: true, wide: true, maxLength: 500, placeholder: 'https://' },
  { name: 'certificateExpiresOn', label: 'Certificate expires on', type: 'date', optional: true, hint: 'The ERP reminds you 30 days before' },
];
