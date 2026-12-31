'use client';

import { useEffect, useState } from 'react';
import { deliveryAPI } from '../../lib/api';
import { WORK } from '../../lib/designations';
import { TASK_KINDS, TASK_STATUSES, hoursText } from '../../lib/delivery';
import { PRIORITIES } from '../../lib/projects';
import RecordForm from '../RecordForm';

const FIELDS = { title: '', details: '', kind: 'task', work: '', milestone: '', assignee: '', priority: 'medium', estimateHours: '', due: '', status: 'todo', blocked: '', link: '' };
const formOf = (t = {}) => ({ ...Object.fromEntries(Object.entries(FIELDS).map(([k, empty]) => [k, t[k] ?? empty])), assignee: t.assignee?._id || '' });

// `dataOf(project)` gives the `milestones` and the `team` (ids) of the project. With `projects` the project is chosen in the form.
export default function TaskForm({ task, dataOf, projects, onClose, onSave, onDelete }) {
  const [people, setPeople] = useState([]);
  useEffect(() => {
    deliveryAPI.people().then((res) => setPeople(res.data.data)).catch(() => {});
  }, []);
  const known = [...people.map((p) => ({ _id: p._id, name: p.employeeName, detail: p.designation, work: p.work || [] })), ...(task.assignee && !people.some((p) => p._id === task.assignee._id) ? [{ _id: task.assignee._id, name: task.assignee.employeeName, work: [] }] : [])];
  // People on the project come first, and among them whoever does this kind of work.
  const inOrder = (work, team) => [...known].sort((a, b) => team.has(b._id) - team.has(a._id) || (work ? b.work.includes(work) - a.work.includes(work) : 0));
  return (
    <RecordForm
      title={task._id ? 'Edit task' : 'Add task'}
      description={task._id && `${hoursText(task.hours)} logged`}
      submitLabel={task._id ? 'Save changes' : 'Add task'}
      initial={{ ...formOf(task), project: task.project || '' }}
      onClose={onClose}
      onSave={onSave}
      derive={(patch) => (patch.project !== undefined ? { milestone: '' } : {})}
      sections={(form) => {
        const { milestones, team: ids } = dataOf(form.project);
        const team = new Set(ids);
        return [
        {
          fields: [
            projects && { name: 'project', label: 'Project', wide: true, required: true, options: [['', 'Choose a project'], ...projects.map((p) => [p._id, p.name])] },
            { name: 'title', label: 'What has to be done', required: true, wide: true, maxLength: 160 },
            { name: 'details', label: 'Details', type: 'textarea', wide: true, optional: true, maxLength: 4000, placeholder: 'What it should do, and when it is finished' },
            { name: 'work', label: 'Kind of work', wide: true, options: [['', 'Any'], ...WORK], hint: 'People whose designation does this come first below' },
            { name: 'assignee', label: 'Who does it', options: [['', 'Nobody yet'], ...inOrder(form.work, team).map((p) => [p._id, `${p.name}${p.detail ? `, ${p.detail}` : ''}${team.has(p._id) ? '' : ' (not on this project)'}`])] },
            { name: 'due', label: 'Due', type: 'date', optional: true },
            { name: 'estimateHours', label: 'Estimated hours', type: 'number', max: 1000, optional: true, hint: 'Ask whoever does it' },
            { name: 'priority', label: 'Priority', options: PRIORITIES },
            { name: 'milestone', label: 'Milestone', options: [['', 'None'], ...milestones.map((m) => [m._id, m.title])] },
            { name: 'kind', label: 'Kind', options: TASK_KINDS, hint: 'A bug breaks what was agreed. Something new is a scope change.' },
          ],
        },
        task._id && {
          title: 'Where it stands',
          fields: [
            { name: 'status', label: 'Status', options: TASK_STATUSES },
            { name: 'link', label: 'Link to the work', optional: true, placeholder: 'https://' },
            { name: 'blocked', label: 'What it is waiting for', wide: true, optional: true, maxLength: 300, hint: 'Leave empty when nothing is in the way' },
            { name: 'delete', wide: true, render: () => <button type="button" onClick={onDelete} className="btn-quiet btn-sm text-bad">Delete this task</button> },
          ],
        },
        ].filter(Boolean);
      }}
    />
  );
}
