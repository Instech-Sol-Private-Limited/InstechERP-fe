// The words and colours of the cards. The numbers come from the backend (utils/avatars/rules.js there).
export const RANKS = [
  { name: 'Trainee', who: 'Interns, trainees and probation' },
  { name: 'Associate', who: 'Associates' },
  { name: 'Senior', who: 'Seniors and leads' },
  { name: 'Manager', who: 'Managers' },
  { name: 'Leadership', who: 'Founder, C-suite and operations' },
];
// The card of the month, from the first to the highest.
export const TIERS = [
  { name: 'White', card: 'bg-white text-ink ring-1 ring-inset ring-line-2', face: 'bg-brand-tint text-brand' },
  { name: 'Silver', card: 'bg-gradient-to-br from-[#F2F4F5] to-[#D3D9DC] text-ink', face: 'bg-white/70' },
  { name: 'Gold', card: 'bg-gradient-to-br from-[#F7EBCB] to-[#DFC27F] text-ink', face: 'bg-white/70' },
  { name: 'Emerald', card: 'bg-gradient-to-br from-[#12805A] to-brand-dark text-white', face: 'bg-white/15', dark: true },
  { name: 'Black', card: 'bg-gradient-to-br from-[#2B2F36] to-[#101216] text-white', face: 'bg-white/15', dark: true },
];
// What this month's points are worth next: a better card, or keeping the one from last month.
export const nextCard = ({ total, card, cut }) => {
  const suit = cut.filter((c) => total >= c).length;
  if (suit < card) return `${cut[card - 1] - total} more to keep ${TIERS[card].name}`;
  return cut[suit] ? `${cut[suit] - total} more for ${TIERS[suit + 1].name}` : 'The highest card';
};
export const PARTS = [
  ['Productivity', 'Work finished, and handed in on time'],
  ['Quality', 'Accepted the first time, good reviews'],
  ['Skills', 'New skills and courses'],
  ['Teamwork', 'Helping, teaching and answering'],
  ['Attendance', 'On time on the days you work'],
];
export const RULES = {
  task: 'Work accepted, or a step of a process done',
  due: 'It was handed in by its date',
  lead: 'A client answered your proposal',
  deal: 'A deal won with a client',
  mile: 'A project milestone finished, for the manager',
  company: 'A month closed with every step done',
  quest: 'The goal of the week reached',
  first: 'Work accepted the first time',
  bug: 'A bug fixed, and closed by somebody else',
  found: 'A bug found before the client saw it',
  kpi: 'A monthly review of 80% or more',
  skill: 'A new skill, confirmed by the manager',
  course: 'A course or certificate finished',
  teach: 'Teaching a colleague',
  review: "A colleague's code reviewed, or a fix tested again",
  answer: 'A request answered within a day',
  thanks: 'Thanks from a colleague, with a reason',
  team: 'The team goal of the week reached together',
};
export const LEARNED = [['skill', 'A new skill'], ['course', 'A course or certificate'], ['teach', 'I taught a colleague something']];

// [name, what it takes, how much of it, how far somebody is]. Only what fits the job is shown.
const cardsHeld = (me) => new Set(me.past.map((m) => m.suit)).size;
export const achievements = (me) => {
  const n = me.counts;
  return [
    ['Accepted first time', '10 pieces of work accepted the first time', 10, n.first, true],
    ['Bug hunter', '25 bugs fixed', 25, n.bug],
    ['Sharp eyes', '25 bugs found before the client saw them', 25, n.found],
    ['Code reviews', '30 reviews for colleagues', 30, n.review],
    ['Deals won', '10 deals won', 10, n.deal],
    ['Milestones', '20 project milestones finished', 20, n.mile],
    ['Quick answers', '50 requests answered within a day', 50, n.answer],
    ['Good colleague', '20 thanks received', 20, n.thanks, true],
    ['Always learning', '5 new skills or courses confirmed', 5, (n.skill || 0) + (n.course || 0), true],
    ['Weekly goals', '25 weekly goals reached', 25, n.quest, true],
    ['On target', '3 monthly reviews of 80% or more', 3, n.kpi, true],
    ['Always on time', 'On time every day of a month', 1, n.steady, me.month.recorded],
    ['One year', 'Twelve months at the company', 12, me.months, true],
    ['All five cards', 'Finished a month with each card', 5, cardsHeld(me), true],
    ['Black year', 'Twelve months finished with the Black card', 12, me.past.filter((m) => m.suit === 4).length, true],
  ].filter(([, , , have, always]) => always || have).map(([name, about, goal, have]) => ({ name, about, goal, have: Math.min(goal, have || 0) }));
};
