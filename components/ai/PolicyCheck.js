'use client';

import { approvalsAPI } from '../../lib/api';
import { Badge } from '../ui';
import Ask from './Ask';

const VERDICTS = { fits: ['good', 'Fits the policy'], breaks: ['bad', 'Goes against the policy'], look: ['warn', 'Needs a look'], none: ['plain', 'No policy covers this'] };

// A request next to the written rules, with the sentence that counts. The person still decides.
export default function PolicyCheck({ kind, id }) {
  return (
    <Ask label="Check with the policies" call={() => approvalsAPI.check(kind, id)} className="mt-2">
      {(a) => (
        <>
          <Badge tone={VERDICTS[a.verdict][0]} dot>{VERDICTS[a.verdict][1]}</Badge>
          <p className="mt-2 break-words">{a.reason}</p>
          {a.quote && <blockquote className="mt-2 border-l-2 border-line-2 pl-3 text-ink-2">{a.quote}</blockquote>}
          {a.policy && <p className="mt-1 text-[13px] text-ink-3">Policy: {a.policy}</p>}
          <p className="mt-2 text-[13px] text-ink-3">The AI can be wrong. The answer is yours.</p>
        </>
      )}
    </Ask>
  );
}
