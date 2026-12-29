// Names for the Development department's lists. The backend keeps the same keys.
export const REVIEW_LABELS = { waiting: 'Waiting for a review', changes: 'Changes asked', approved: 'Approved', cancelled: 'Cancelled' };
export const REVIEW_TONES = { waiting: 'warn', changes: 'bad', approved: 'good', cancelled: 'plain' };
// What a reviewer looks at.
export const REVIEW_GUIDE = ['It does what the task asks, also in unusual cases', 'It is as simple as it can be', 'It was tested, and says how', 'Input is checked, and there are no passwords or keys in the code', 'Names are clear, and comments say why'];

export const SEVERITIES = [['critical', 'Critical'], ['major', 'Major'], ['minor', 'Minor'], ['trivial', 'Trivial']];
export const SEVERITY_CHOICES = [['critical', 'Critical: nothing works, and there is no way around it'], ['major', 'Major: something important does not work'], ['minor', 'Minor: annoying, but there is a way around it'], ['trivial', 'Trivial: it only looks wrong']];
export const SEVERITY_TONES = { critical: 'bad', major: 'warn', minor: 'info', trivial: 'plain' };
export const FOUND_BY = [['testing', 'Testing'], ['team', 'Somebody on the team'], ['client', 'The client'], ['live', 'Visitors of the live site']];
// A bug is a task, with words that fit a bug.
export const BUG_LABELS = { todo: 'Open', in_progress: 'Being fixed', review: 'Test again', done: 'Closed' };
export const BUG_TONES = { todo: 'bad', in_progress: 'info', review: 'warn', done: 'good' };

export const RESULTS = { open: 'Not tested', pass: 'Works', fail: 'Fails', blocked: 'Cannot be tested' };
export const RESULT_TONES = { open: 'plain', pass: 'good', fail: 'bad', blocked: 'warn' };

export const RELEASE_LABELS = { draft: 'Being prepared', waiting: 'Needs approval', approved: 'Ready to go live', live: 'Live' };
export const RELEASE_TONES = { draft: 'info', waiting: 'warn', approved: 'info', live: 'good' };
export const RELEASE_KINDS = [['planned', 'Planned release'], ['hotfix', 'Hotfix, something is broken']];

export const NOTE_KINDS = [['how_to', 'How to'], ['decision', 'Decision'], ['integration', 'Integration'], ['problem', 'Problem and solution'], ['other', 'Other']];
export const SKILL_LEVELS = [[1, 'With help'], [2, 'On their own'], [3, 'Can teach it'], [0, 'Wants to learn it']];

export const devLink = (tab, open) => `/development?tab=${tab}${open ? `&open=${open}` : ''}`;
