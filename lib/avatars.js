// The words and colours of the avatars. The numbers come from the backend (utils/avatars/rules.js there).
import { RIVALS } from './avatarStory';

export const RANKS = [
  { name: 'Explorer', who: 'Interns, trainees and probation', wears: 'A light suit and a first tool.', counts: 'Learning counts most.' },
  { name: 'Builder', who: 'Associates', wears: 'A strong suit and a tablet with your work on it.', counts: 'Finished work counts most.' },
  { name: 'Expert', who: 'Senior associates', wears: 'More plates, and a bigger tool.', counts: 'Quality and helping others count more.' },
  { name: 'Leader', who: 'Managers', wears: 'The full suit and a cape.', counts: 'Finished projects and helping the team count most.' },
  { name: 'Visionary', who: 'C-suite', wears: 'The full suit, a headband of light and the grandest tool.', counts: 'Company goals count most.' },
];
export const SUITS = [
  { name: 'Standard', about: 'Everybody starts the month here', colour: '#39424E' },
  { name: 'Rare', about: 'Blue enamel', colour: '#17345F' },
  { name: 'Epic', about: 'Violet steel', colour: '#2F2156' },
  { name: 'Legendary', about: 'Gold and ivory', colour: '#3B2B10' },
  { name: 'Mythic', about: 'Black steel with burning lines', colour: '#2B0B10' },
];
export const PARTS = [
  ['Productivity', 'Work finished, and handed in on time'],
  ['Quality', 'Accepted the first time, good reviews'],
  ['Skills learned', 'New skills and courses'],
  ['Team contribution', 'Helping, teaching and answering'],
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
  team: 'The rival of the week beaten together',
};
export const LOOKS = [['smith', 'Dark hair and a beard'], ['rafe', 'Short hair and a beard'], ['theo', 'Light brown hair'], ['omar', 'Very short hair'], ['iris', 'Red hair, tied back'], ['noor', 'Long black hair'], ['sage', 'Black hair, tied back'], ['amal', 'Headscarf']];
export const LEARNED = [['skill', 'A new skill'], ['course', 'A course or certificate'], ['teach', 'I taught a colleague something']];

export const KIT = '/avatar-kit/';
export const pictureOf = (look, rank, suit) => `${KIT}pics/${look}-${rank}-${suit}.webp`;
// The work tool is a picture of its own, laid exactly over the avatar. It fits everybody of the same build.
export const gearOf = (craft, woman, rank, suit) => `${KIT}gear/${craft}-${woman ? 'f' : 'm'}-${rank}-${suit}.webp`;
export const isWoman = (look) => ['iris', 'noor', 'sage', 'amal'].includes(look);
export const rivalPicture = (id, beaten) => `${KIT}rivals/${id}${beaten ? '-out' : ''}.webp`;
// A new rival every Monday. 5 January 1970 was one.
export const rivalOf = (day) => RIVALS[Math.floor((Date.parse(`${day}T00:00:00Z`) / 864e5 - 4) / 7) % RIVALS.length];
export const headOf = (look) => `${KIT}pics/${look}-h.webp`;
export const suitFor = (total, cut) => cut.filter((c) => total >= c).length;

// [name, what it takes, how much of it, how far somebody is]. Only what fits the job is shown.
const suitsWorn = (me) => new Set(me.past.map((m) => m.suit)).size;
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
    ['All five suits', 'Finished a month in each suit', 5, suitsWorn(me), true],
    ['Mythic year', 'Twelve months finished in the Mythic suit', 12, me.past.filter((m) => m.suit === 4).length, true],
  ].filter(([, , , have, always]) => always || have).map(([name, about, goal, have]) => ({ name, about, goal, have: Math.min(goal, have || 0) }));
};
