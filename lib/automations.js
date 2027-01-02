// Messages are stored with {{employee.name}}, and shown and typed as [Employee name].
export const showDetails = (text, fields) => String(text || '').replace(/\{\{\s*([\w.]+)\s*\}\}/g, (all, key) => {
  const field = fields.find((f) => f.key === key);
  return field ? `[${field.label}]` : all;
});
export const storeDetails = (text, fields) => String(text || '').replace(/\[([^[\]]+)\]/g, (all, label) => {
  const field = fields.find((f) => f.label === label);
  return field ? `{{${field.key}}}` : all;
});

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const DAY_OPTIONS = [1, 2, 3, 4, 5, 6, 0].map((day) => [day, DAYS[day]]);
const lowerFirst = (text) => (/^[A-Z][a-z ]/.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text);

// "When an employee is added", "3 days before a project deadline, at 09:00"
export function startText(trigger, config = {}) {
  if (!trigger) return 'It started from something the ERP no longer has';
  if (trigger.kind === 'event') return `When ${lowerFirst(trigger.label)}`;
  if (trigger.kind === 'date') {
    const days = `${config.days} ${Number(config.days) === 1 ? 'day' : 'days'}`;
    return `${config.when === 'before' ? `${days} before` : config.when === 'after' ? `${days} after` : 'On the day of'}: ${lowerFirst(trigger.label)}, at ${config.time}`;
  }
  const every = { day: 'Every day', weekday: 'Monday to Friday', week: `Every ${DAYS[config.weekday]}`, month: `On day ${config.monthDay} of every month` }[config.every];
  return `${every} at ${config.time}`;
}

export const blankTiming = { date: { when: 'on', days: 1, time: '09:00' }, schedule: { every: 'week', weekday: 1, monthDay: 1, time: '09:00' }, event: {} };
// Email templates are about one kind of record, so only those that the start knows about can be used.
export const optionsFor = (field, trigger) => field.options.filter((o) => !o.about || o.about === trigger?.mailAbout);
export const fits = (action, trigger) => !!action && (!action.schedule || trigger.kind === 'schedule') && (!action.contact || optionsFor(action.fields[0], trigger).length > 0);
export const blankStep = (action, trigger) => ({
  action: action.key,
  config: Object.fromEntries(action.fields.map((f) => [f.key, f.type === 'people' ? [] : f.type === 'boolean' ? false : f.type === 'choice' ? String(optionsFor(f, trigger)[0]?.value ?? '') : f.type === 'condition' ? { field: '', op: '', value: '' } : ''])),
});
