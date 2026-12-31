'use client';

import { useState } from 'react';
import { deliveryAPI } from '../../lib/api';
import { LEVELS, dayText } from '../../lib/delivery';
import { labelOf } from '../../lib/projects';
import RecordForm from '../RecordForm';
import { Badge, Card, Empty } from '../ui';
import PlanItems from './PlanItems';

function StartPlan({ data, onClose, onSave }) {
  const { standard, projects } = data.starters;
  return (
    <RecordForm
      title="Start with a ready plan"
      description="Milestones, their usual tasks and a launch checklist. You can change all of it afterwards."
      submitLabel="Create the plan"
      initial={{ from: standard[0].key, start: data.today, end: data.project.deadline && data.project.deadline > data.today ? data.project.deadline : '' }}
      onClose={onClose}
      onSave={onSave}
      sections={[{
        fields: [
          { name: 'from', label: 'Based on', wide: true, options: [...standard.map((s) => [s.key, `${s.label}: ${s.hint}`]), ...projects.map((p) => [p.key, `Copy the plan of ${p.label}`])] },
          { name: 'start', label: 'Work starts', type: 'date', required: true },
          { name: 'end', label: 'Launch', type: 'date', required: true, hint: 'The milestones are spread between these days' },
        ],
      }]}
    />
  );
}

export default function PlanView(props) {
  const { id, data, run } = props;
  const [starting, setStarting] = useState(false);
  const { plan, tasks, can } = data;
  const progress = (m) => {
    const own = tasks.filter((t) => t.milestone === m._id);
    const before = m.startOn ? `Starts ${dayText(m.startOn)}, due ` : '';
    const moved = m.planned && m.planned !== m.due ? `, first planned for ${dayText(m.planned)}` : '';
    return `${before}${dayText(m.due)}${moved}${own.length ? `. ${own.filter((t) => t.status === 'done').length} of ${own.length} tasks done` : ''}${m.blocker ? `. Held up: ${m.blocker}` : ''}${m.note ? `. ${m.note}` : ''}`;
  };
  return (
    <>
      {starting && <StartPlan data={data} onClose={() => setStarting(false)} onSave={(form) => run(() => deliveryAPI.startPlan(id, form), 'The plan is ready. Now give the tasks to people')} />}
      {can.run && !plan.milestones.length && (
        <Card flush><Empty title="No plan yet" action={<button type="button" onClick={() => setStarting(true)} className="btn-primary">Start with a ready plan</button>}>For a website, an online store, a web app, or copied from another project. Or add your own milestones below.</Empty></Card>
      )}
      {can.run && plan.milestones.length > 0 && !tasks.some((t) => t.milestone) && (
        <Card flush><Empty title="These milestones have no tasks yet" action={<button type="button" onClick={() => setStarting(true)} className="btn-primary">Add a ready plan</button>}>Add the usual steps, tasks and launch checklist around them, or add your own tasks.</Empty></Card>
      )}
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <PlanItems
          {...props}
          list="milestones"
          noun="milestone"
          title="Milestones"
          description={can.run ? 'Tick one when it is reached. BD is then told to ask for the payment' : can.sheet ? 'You can change them until the project manager accepts the project' : undefined}
          edits={can.sheet}
          ticks={can.run}
          badge={(m) => !m.doneOn && data.paymentWaits?.includes(m._id) && <Badge tone="info">Payment waits</Badge>}
          tick="Reached"
          doneText="Reached"
          blank={{ title: '', startOn: '', due: '', revisedOn: '', blocker: '', note: '' }}
          fields={[{ name: 'title', label: 'Milestone', required: true, wide: true, maxLength: 200 }, { name: 'due', label: 'Date', type: 'date', required: true, hint: plan.agreedOn ? 'The first date stays on record' : undefined },
            { name: 'startOn', label: 'Work starts', type: 'date', optional: true },
            { name: 'revisedOn', label: 'Last revision by the client', type: 'date', optional: true },
            { name: 'blocker', label: 'What holds it up', wide: true, optional: true, maxLength: 300, placeholder: 'Waiting for the client\'s texts', hint: 'BD sees this, so they can ask the client' },
            { name: 'note', label: 'Note', type: 'textarea', wide: true, optional: true, maxLength: 500 }]}
          detail={progress}
          empty="Add the points where the client sees or approves something."
        />
        <PlanItems
          {...props}
          list="risks"
          noun="risk"
          title="Risks"
          description="What could go wrong, and what you do about it"
          edits={can.run}
          ticks={can.run}
          tick="Settled"
          doneText="Settled"
          blank={{ title: '', likelihood: 'medium', impact: 'medium', response: '' }}
          fields={[
            { name: 'title', label: 'What could go wrong', required: true, wide: true, maxLength: 200, placeholder: 'The client sends the texts late' },
            { name: 'likelihood', label: 'How likely', options: LEVELS },
            { name: 'impact', label: 'How bad', options: LEVELS },
            { name: 'response', label: 'What you do about it', type: 'textarea', wide: true, optional: true, maxLength: 500 },
          ]}
          detail={(r) => `Likely: ${labelOf(LEVELS, r.likelihood).toLowerCase()}, impact: ${labelOf(LEVELS, r.impact).toLowerCase()}${r.response ? `. ${r.response}` : ''}`}
          empty="Nothing noted. Think of late content, unclear wishes, and logins you do not have yet."
        />
      </div>
    </>
  );
}
