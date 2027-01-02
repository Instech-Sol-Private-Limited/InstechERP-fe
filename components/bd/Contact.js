// The ways to reach somebody, one press away.
export default function Contact({ person }) {
  return (
    <span className="flex flex-wrap gap-x-4 gap-y-1">
      {person.linkedin && <a href={person.linkedin} target="_blank" rel="noopener noreferrer" className="link relative">LinkedIn</a>}
      {person.phone && <a href={`tel:${person.phone.replace(/[^\d+]/g, '')}`} className="link relative whitespace-nowrap">{person.phone}</a>}
      {person.email && <a href={`mailto:${person.email}`} className="link relative break-all">{person.email}</a>}
      {person.website && <a href={person.website} target="_blank" rel="noopener noreferrer" className="link relative">Website</a>}
    </span>
  );
}
