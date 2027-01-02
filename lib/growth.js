// Names for training and staff surveys. The backend keeps the same keys.
import { localToday } from './people';

export const TRAINING_KINDS = [['course', 'Course'], ['workshop', 'Workshop'], ['certificate', 'Certificate'], ['reading', 'Reading']];
export const kindName = (kind) => Object.fromEntries(TRAINING_KINDS)[kind] || kind;

export const isLate = (t) => ['planned', 'started'].includes(t.status) && !!t.dueOn && t.dueOn < localToday();
// [tone, label] of training
export const trainingState = (t) => (isLate(t) ? ['bad', 'Overdue'] : {
  asked: ['warn', 'Asked for'], declined: ['plain', 'Turned down'], planned: ['info', 'Not started'], started: ['info', 'Started'], finished: ['warn', 'To confirm'], confirmed: ['good', 'Learned'],
}[t.status]);

export const QUESTION_KINDS = [['scale', 'Agree or disagree, 1 to 5'], ['recommend', 'Recommend us, 0 to 10'], ['choice', 'Choose one answer'], ['text', 'Write something']];
export const SCALE = ['Strongly disagree', 'Disagree', 'Neither', 'Agree', 'Strongly agree'];
