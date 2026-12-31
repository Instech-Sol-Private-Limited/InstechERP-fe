'use client';

import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Camera, Lock } from 'lucide-react';
import { soldiersAPI } from '../../lib/api';
import { errorText } from '../../lib/people';
import { GLASSES, HAIR, HAIR_COLOURS, readFace, specOf, takePictures } from '../../lib/soldierKit';
import { useConfirm } from '../Confirm';
import SidePanel from '../SidePanel';
import { Segmented } from '../ui';
import LiveSoldier from './LiveSoldier';

const PROBLEMS = {
  none: 'No face was found. Try a photo where your whole face is visible.',
  many: 'There is more than one person in this photo. Use one with only you in it.',
  small: 'Your face is too small in this photo. Use one taken closer.',
  side: 'Your face is turned too far to the side. Look straight at the camera.',
  type: 'This file could not be opened. Use a JPG or PNG photo.',
  kit: 'The photo reader could not start in this browser. You can still choose a ready soldier.',
};
const TIPS = {
  smile: 'You are smiling in this photo. A closed mouth gives a closer match.',
  turned: 'Your face is a little to the side. A straight photo gives a closer match.',
  dark: 'The photo is a little dark. Better light gives a closer match.',
};

const Choice = ({ label, children }) => <div><h3 className="mb-2 text-[13px] text-ink-2">{label}</h3><div className="-mx-5 overflow-x-auto px-5 [scrollbar-width:none]">{children}</div></div>;

// Makes the soldier look like its owner. The photo is read here and never sent; the drawn face is saved.
export default function FaceDialog({ me, onClose, onSaved }) {
  const [draft, setDraft] = useState(me.own?.face || { f: ['iris', 'noor', 'sage', 'amal'].includes(me.look) ? 1 : 0, glasses: '', beard: '' });
  const [busy, setBusy] = useState('');
  const [problem, setProblem] = useState('');
  const confirm = useConfirm();
  const person = useMemo(() => (draft.face ? specOf(draft) : null), [draft]);
  const set = (patch) => setDraft((d) => {
    const next = { ...d, ...patch };
    const styles = HAIR[next.f ? 'f' : 'm'];
    if ('f' in patch && next.face && !styles.some(([id]) => id === next.hair)) next.hair = styles[0][0];
    return next;
  });
  const read = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setProblem('');
    setBusy('Reading your photo. The first time this can take a while.');
    try {
      setDraft(await readFace(file, draft));
    } catch (err) {
      setProblem(PROBLEMS[err.code] || PROBLEMS.none);
    }
    setBusy('');
  };
  const save = async (leave) => {
    setProblem('');
    setBusy('Drawing your soldier in all five suits');
    try {
      const shots = await takePictures(person, me.rank, (suit) => setBusy(`Drawing suit ${suit + 1} of 5`));
      setBusy('Saving');
      await soldiersAPI.saveFace({ face: draft, shots });
      toast.success('Your soldier now looks like you');
      onSaved();
      leave();
    } catch (err) {
      setProblem(errorText(err, 'Your soldier could not be saved. Please try again.'));
      setBusy('');
    }
  };
  const remove = async (leave) => {
    if (!(await confirm({ title: 'Remove your face?', body: 'Your soldier goes back to a ready one. The drawn face is deleted from the ERP.', action: 'Remove', danger: true }))) return;
    try {
      await soldiersAPI.removeFace();
      toast.success('Your face was removed');
      onSaved();
      leave();
    } catch (err) {
      setProblem(errorText(err, 'Could not remove it. Please try again.'));
    }
  };
  const colours = draft.photoCol && !HAIR_COLOURS.some(([c]) => c === draft.photoCol) ? [[draft.photoCol, 'From the photo'], ...HAIR_COLOURS] : HAIR_COLOURS;
  const hairShows = (draft.hair && draft.hair !== 'scarf') || (draft.beard && !draft.f);
  return (
    <SidePanel
      title="Your own face"
      onClose={busy ? () => {} : onClose}
      footer={(leave) => (
        <>
          {me.own && <button type="button" disabled={!!busy} onClick={() => remove(leave)} className="btn-quiet mr-auto text-bad">Remove my face</button>}
          <button type="button" disabled={!!busy} onClick={leave} className="btn-secondary">Cancel</button>
          <button type="button" disabled={!!busy || !person} onClick={() => save(leave)} className="btn-primary">{busy && person ? 'Please wait…' : 'Use this soldier'}</button>
        </>
      )}
    >
      <div className="space-y-6">
        {person && <LiveSoldier person={person} look={me.look} rank={me.rank} suit={me.month.suit} close live3d tools={false} className="h-[320px]" />}
        <div className={person ? 'flex flex-wrap items-center gap-x-4 gap-y-3' : 'rounded-xl border border-dashed border-line-2 px-6 py-8 text-center'}>
          <div className={person ? 'min-w-0 flex-1 basis-56' : ''}>
            {!person && <p className="font-semibold">Add a photo of yourself</p>}
            <p className="text-[13px] text-ink-3">Look straight ahead with your mouth closed, without glasses, with light from the front.</p>
          </div>
          <label className={`${person ? 'btn-secondary' : 'btn-primary mt-4'} ${busy ? 'pointer-events-none opacity-60' : 'cursor-pointer'} focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand`}>
            <Camera size={17} strokeWidth={1.75} /> {person ? 'Another photo' : 'Choose a photo'}
            <input type="file" accept="image/jpeg,image/png,image/webp" disabled={!!busy} onChange={read} className="sr-only" />
          </label>
        </div>
        {busy && <p role="status" className="rounded-lg bg-info-tint px-3 py-2.5 font-medium text-info">{busy}</p>}
        {problem && <p role="alert" className="rounded-lg bg-bad-tint px-3 py-2.5 font-medium text-bad">{problem}</p>}
        {!busy && !problem && TIPS[draft.tip] && <p className="rounded-lg bg-warn-tint px-3 py-2.5 text-warn">{TIPS[draft.tip]}</p>}
        <fieldset disabled={!!busy} className="space-y-5">
          <Choice label="Body"><Segmented label="Body" value={draft.f ? 1 : 0} onChange={(f) => set({ f })} items={[[0, 'Man'], [1, 'Woman']]} /></Choice>
          {person && <Choice label="Hair"><Segmented label="Hair" value={draft.hair} onChange={(hair) => set({ hair })} items={HAIR[draft.f ? 'f' : 'm']} /></Choice>}
          {person && !draft.f && <Choice label="Beard"><Segmented label="Beard" value={draft.beard ? 1 : ''} onChange={(beard) => set({ beard })} items={[['', 'No'], [1, 'Yes']]} /></Choice>}
          {person && hairShows && (
            <Choice label="Hair colour">
              <div role="group" aria-label="Hair colour" className="flex gap-2 p-1">
                {colours.map(([colour, name]) => <button key={colour} type="button" title={name} aria-label={name} aria-pressed={draft.hairCol === colour} onClick={() => set({ hairCol: colour })} className={`h-10 w-10 shrink-0 rounded-lg ${draft.hairCol === colour ? 'ring-2 ring-brand ring-offset-2' : ''}`} style={{ backgroundColor: colour }} />)}
              </div>
            </Choice>
          )}
          {person && <Choice label="Glasses"><Segmented label="Glasses" value={draft.glasses || ''} onChange={(glasses) => set({ glasses })} items={GLASSES} /></Choice>}
        </fieldset>
        <p className="flex items-start gap-2 text-[13px] text-ink-3"><Lock size={15} strokeWidth={1.75} className="mt-0.5 shrink-0" /> Your photo is read on this device and is never sent. Only the drawn face is saved in the ERP, so your colleagues can see your soldier.</p>
      </div>
    </SidePanel>
  );
}
