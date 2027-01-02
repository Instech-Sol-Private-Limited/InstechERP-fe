'use client';

import { ALL_SOURCES, MONEY_UNITS, SOURCES_OF, inDays, namesFor, teamOf } from '../../lib/bd';
import { BD_TEAMS } from '../../lib/roles';
import RecordForm from '../RecordForm';

const FIELDS = { clientName: '', gig: '', country: '', profile: '', source: '', niche: '', title: '', link: '', scopeLink: '', clientBudget: '', offer: '', value: '', currency: 'USD', repliedOn: '', followUpOn: '' };

export default function LeadForm({ lead, data, onClose, onSave }) {
  const edit = !!lead._id;
  const profilesOf = (team) => ({ upwork: data.profiles, fiverr: data.fiverrProfiles, outreach: [] })[team];
  const first = edit ? teamOf(lead) : data.teams[0];
  const teams = BD_TEAMS.filter(([id]) => id === first || data.teams.includes(id));
  // An order is logged on the Fiverr page, because it is won at once.
  const sourcesOf = (team, current) => {
    const list = SOURCES_OF[team].filter(([id]) => id !== 'order' || id === current);
    return !current || list.some(([id]) => id === current) ? list : [ALL_SOURCES.find(([id]) => id === current), ...list];
  };
  const only = (team) => (profilesOf(team).length === 1 ? profilesOf(team)[0] : '');
  const initial = {
    team: first,
    ...Object.fromEntries(Object.entries(FIELDS).map(([k, empty]) => [k, lead[k] ?? empty])),
    ...(!edit && { repliedOn: data.today, followUpOn: inDays(data.today, data.followUpDays), note: '', source: sourcesOf(first)[0][0], profile: only(first) }),
    bd: lead.bd?._id || '',
  };
  // An empty day means "leave it", except for the follow-up of a closed lead.
  const save = (form) => onSave({ ...form, ...(edit && !['new', 'engaging', 'meeting', 'ghosting'].includes(lead.status) && { followUpOn: null }) });
  return (
    <RecordForm
      title={edit ? `Edit ${lead.clientName}` : 'Add a client'}
      description={edit ? undefined : 'For somebody who came without a proposal. Otherwise press "Client answered" next to the proposal'}
      submitLabel={edit ? 'Save changes' : 'Add to the leads'}
      initial={initial}
      onClose={onClose}
      onSave={save}
      derive={(patch) => (patch.team ? { source: sourcesOf(patch.team)[0][0], profile: only(patch.team) } : {})}
      sections={(f) => [
        { fields: [
          { name: 'clientName', label: "Client's name", required: true, maxLength: 120 },
          teams.length > 1 && { name: 'team', label: 'Team', options: teams },
          { name: 'source', label: 'Came from', options: sourcesOf(f.team, f.team === first ? lead.source : undefined) },
          f.team !== 'outreach' && (profilesOf(f.team).length ? { name: 'profile', label: 'Our profile', options: namesFor(profilesOf(f.team), f.team === first ? initial.profile : '', 'None, came directly') } : { name: 'profile', label: 'Our profile', optional: true, maxLength: 60 }),
          f.team === 'fiverr' && { name: 'gig', label: 'Gig', ...(data.gigs.length ? { options: namesFor(data.gigs, initial.gig, 'Not chosen') } : { optional: true, maxLength: 60 }) },
          { name: 'niche', label: 'Niche', options: namesFor(data.niches, initial.niche, 'Not chosen') },
          { name: 'title', label: 'What they need', wide: true, optional: true, maxLength: 300 },
          { name: 'repliedOn', label: edit ? 'Answered on' : 'First contact', type: 'date', required: true, max: data.today },
          (!edit || !['won', 'dead'].includes(lead.status)) && { name: 'followUpOn', label: 'Follow up on', type: 'date', required: true },
          { name: 'country', label: 'Country', optional: true, maxLength: 80 },
        ] },
        { title: 'The offer', fields: [
          { name: 'clientBudget', label: "Client's budget", optional: true, maxLength: 120 },
          { name: 'offer', label: 'What we offered', optional: true, maxLength: 120 },
          { name: 'value', label: 'What it could be worth', type: 'number', optional: lead.status !== 'won', required: lead.status === 'won' },
          { name: 'currency', label: 'Currency', options: MONEY_UNITS },
          { name: 'link', label: 'Link to the job', type: 'url', wide: true, optional: true, maxLength: 500 },
          { name: 'scopeLink', label: 'Link to the scope', type: 'url', wide: true, optional: true, maxLength: 500 },
          !edit && { name: 'note', label: 'What they said', type: 'textarea', wide: true, optional: true, maxLength: 2000 },
        ] },
        data.manages && { title: 'Handled by', fields: [{ name: 'bd', label: 'Person', wide: true, options: [['', edit ? lead.bdName || 'Nobody' : 'Me'], ...data.people.map((p) => [p._id, p.name])] }] },
      ].filter(Boolean)}
    />
  );
}
