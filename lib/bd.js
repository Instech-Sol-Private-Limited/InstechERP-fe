// Names for the Business Development lists. The backend keeps the same keys.
export const LEAD_STATUSES = [['new', 'New'], ['engaging', 'Engaging'], ['meeting', 'Meeting booked'], ['ghosting', 'Ghosting'], ['won', 'Won'], ['dead', 'Dead']];
export const LEAD_TONES = { new: 'info', engaging: 'info', meeting: 'good', ghosting: 'warn', won: 'good', dead: 'plain' };
export const OPEN_STATUSES = LEAD_STATUSES.slice(0, 4);
export const isOpen = (lead) => OPEN_STATUSES.some(([id]) => id === lead.status);
// Where a client came from, by team. 'proposal' is set by the log itself.
export const SOURCES_OF = {
  upwork: [['invite', 'Invite'], ['direct', 'Direct message'], ['returning', 'Returning client'], ['referral', 'Referral']],
  fiverr: [['message', 'Wrote to us'], ['order', 'Ordered a gig'], ['returning', 'Returning client'], ['referral', 'Referral']],
  outreach: [['linkedin', 'LinkedIn'], ['call', 'Phone call'], ['email', 'Email'], ['returning', 'Returning client'], ['referral', 'Referral']],
};
export const SOURCES = [['invite', 'Invite'], ['direct', 'Direct message'], ['returning', 'Returning client'], ['referral', 'Referral']];
export const ALL_SOURCES = [['proposal', 'Proposal or offer'], ...SOURCES, ['message', 'Wrote to us on Fiverr'], ['order', 'Ordered a gig'], ['linkedin', 'LinkedIn'], ['call', 'Phone call'], ['email', 'Email']];
export const LOST = [['hired_other', 'Hired somebody else'], ['budget', 'Budget too low'], ['no_answer', 'Stopped answering'], ['not_real', 'Not a real client'], ['not_a_fit', 'Not a fit for us'], ['job_cancelled', 'Job was cancelled'], ['other', 'Something else']];
export const PLACES = [['', 'Not noted'], ['1-5', '1 to 5'], ['5-10', '5 to 10'], ['10-15', '10 to 15'], ['15-20', '15 to 20'], ['20-50', '20 to 50'], ['50+', 'More than 50']];
export const STRATEGIES = [['quality', 'Quality'], ['quick', 'Quick'], ['', 'Not noted']];
export const EXTRAS = [['portfolio', 'Portfolio'], ['prototype', 'Prototype'], ['video', 'Video'], ['audit', 'Audit']];
export const CLOSED = [['', 'Still open'], ['job_cancelled', 'Job was cancelled'], ['hired_other', 'Hired somebody else'], ['no_answer', 'No answer'], ['withdrawn', 'We withdrew it']];
export const PAYMENT_STATES = { planned: ['Work not finished', 'plain'], ready: ['Ask the client now', 'warn'], requested: ['Asked', 'info'], clearing: ['Accounts confirms', 'info'], paid: ['Paid', 'good'] };
export const teamOf = (record) => record?.team || 'upwork'; // records from before there were teams
export const CHANNELS = [['linkedin', 'LinkedIn'], ['call', 'Phone call'], ['email', 'Email']];
export const OUTCOMES = [['sent', 'Sent, no answer yet'], ['accepted', 'Accepted our request'], ['no_answer', 'Did not pick up'], ['later', 'Answered, try later'], ['interested', 'Interested'], ['not_interested', 'Not interested'], ['stop', 'Asked us to stop'], ['wrong', 'Wrong number or address']];
const HAPPENS = { linkedin: ['sent', 'accepted', 'later'], call: ['no_answer', 'later'], email: ['sent', 'later'] };
const ENDS = ['interested', 'not_interested', 'stop', 'wrong'];
export const outcomesOf = (channel) => OUTCOMES.filter(([id]) => [...HAPPENS[channel], ...ENDS].includes(id));
export const goesOn = (outcome) => !ENDS.includes(outcome);
export const WHY_CLOSED = [['no_answer', 'Never answered'], ['not_interested', 'Not interested'], ['not_a_fit', 'Not a fit for us'], ['wrong', 'Wrong number or address'], ['stop', 'Asked us to stop']];
export const handoverLink = (lead) => `/dashboard/projects/new?lead=${lead}`;
export const MONEY_UNITS = [['USD', 'USD'], ['PKR', 'PKR']];

// A choice of names that people add to in BD settings. Keeps a name that was removed later.
export const namesFor = (list, current, empty = 'Choose') => [['', empty], ...[...new Set([...list, current].filter(Boolean))].map((n) => [n, n])];

export const inDays = (key, by) => {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + by);
  return d.toISOString().slice(0, 10);
};
