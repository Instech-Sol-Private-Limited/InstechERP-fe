// The words of the cards. The numbers come from the backend (utils/avatars/rules.js there).
export const RANKS = [
  { name: 'Trainee', who: 'Interns, trainees and probation' },
  { name: 'Associate', who: 'Associates' },
  { name: 'Senior', who: 'Seniors and leads' },
  { name: 'Manager', who: 'Managers' },
  { name: 'Leadership', who: 'Founder, C-suite and operations' },
];
// How a card grows. [name, the level it starts at, what is new on it]
export const STAGES = [
  ['Starter', 1, 'A first sketch in ink'],
  ['Builder', 5, 'Colour arrives'],
  ['Specialist', 10, 'A sash and a rising sun'],
  ['Expert', 15, 'A cloak and your emblem'],
  ['Master', 20, 'Gold, columns and a collar'],
  ['Champion', 25, 'A laurel and a long cape'],
  ['Legend', 30, 'Wings'],
];
export const LEVEL = 100; // points for one level
export const stageOf = (level) => STAGES.filter(([, from]) => (level || 1) >= from).length - 1;
// What is missing for the next level, and the next look of the card.
export const growth = ({ level, lifetime }) => {
  const next = STAGES[stageOf(level) + 1];
  return { into: lifetime % LEVEL, missing: LEVEL - (lifetime % LEVEL), next: next && { name: next[0], level: next[1] } };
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
const STRONG = 75;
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
    ['Strong months', `Six finished months with ${STRONG} points or more`, 6, me.past.filter((m) => m.total >= STRONG).length, true],
    ['Specialist', 'Level 10 reached', 10, me.level, true],
  ].filter(([, , , have, always]) => always || have).map(([name, about, goal, have]) => ({ name, about, goal, have: Math.min(goal, have || 0) }));
};
