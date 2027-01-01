'use client';

import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Camera, Lock } from 'lucide-react';
import { usePictures } from '../../contexts/PicturesContext';
import { cardsAPI } from '../../lib/api';
import { errorText } from '../../lib/people';
import { useConfirm } from '../Confirm';
import SidePanel from '../SidePanel';
import { Segmented } from '../ui';
import MemberCard from './MemberCard';

const PROBLEMS = {
  none: 'No face was found. Try a photo where your whole face is visible.',
  many: 'There is more than one person in this photo. Use one with only you in it.',
  small: 'Your face is too small in this photo. Use one taken closer.',
  side: 'Your face is turned too far to the side. Look at the camera.',
  type: 'This file could not be opened. Use a JPG or PNG photo.',
  kit: 'The photo could not be read in this browser. You can still choose a ready face.',
};
const TIPS = {
  turned: 'Your face is a little to the side. A straight photo gives a closer match.',
  dark: 'The photo is a little dark. Check the skin colour below, or use better light.',
};
const READY = ['m1', 'f1', 's1', 'm2', 'f2', 's2', 'm3', 'f3', 'm4', 'f4', 'm5', 'm6'];
const HAIR = [['Black', [30, 25, 23]], ['Dark brown', [86, 64, 50]], ['Brown', [118, 98, 59]], ['Blond', [205, 165, 100]], ['Grey', [105, 103, 100]], ['White', [185, 183, 178]]];
const SKIN = [[255, 228, 202], [254, 207, 170], [240, 183, 138], [221, 157, 112], [189, 126, 85], [149, 91, 62], [111, 66, 46]];
const css = (c) => `rgb(${c.join()})`;
const same = (a, b) => String(a) === String(b);

const Choice = ({ label, children }) => <div><h3 className="mb-2 text-[13px] text-ink-2">{label}</h3>{children}</div>;
function Swatches({ label, value, items, auto, onChange }) {
  return (
    <Choice label={label}>
      <div role="group" aria-label={label} className="flex flex-wrap items-center gap-2">
        <button type="button" aria-pressed={!value} onClick={() => onChange(undefined)} className={`h-10 rounded-lg border px-3 text-[13px] font-medium ${value ? 'border-line-2 hover:bg-canvas' : 'border-brand bg-brand-tint text-brand'}`}>{auto}</button>
        {items.map(([name, c]) => <button key={name} type="button" title={name} aria-label={name} aria-pressed={same(value, c)} onClick={() => onChange(c)} className={`h-10 w-10 rounded-lg border border-ink/10 ${same(value, c) ? 'ring-2 ring-brand ring-offset-2' : ''}`} style={{ backgroundColor: css(c) }} />)}
      </div>
    </Choice>
  );
}

// Puts its owner on the card. The photo is read here and never sent; only the lines of the drawn face are saved.
export default function FaceDialog({ me, onClose, onSaved }) {
  const [art, setArt] = useState(me.art);
  const [from, setFrom] = useState(me.art?.look ? 'ready' : 'photo');
  const [busy, setBusy] = useState('');
  const [problem, setProblem] = useState('');
  const [tip, setTip] = useState('');
  const picture = usePictures()[me.name];
  const confirm = useConfirm();
  const shown = (from === 'photo' ? art?.face : art?.look) ? art : null;
  const person = useMemo(() => ({ ...me, art: shown }), [me, shown]);
  const set = (patch) => setArt((a) => JSON.parse(JSON.stringify({ ...a, ...patch })));
  const read = async (get) => {
    setProblem('');
    setTip('');
    setBusy('Reading your photo. The first time this takes a little longer.');
    try {
      const file = await get();
      const { readFace } = await import('../../lib/portrait/photo');
      const { tip: advice, ...found } = await readFace(file);
      // What was chosen by hand stays when another photo is tried.
      setArt((a) => JSON.parse(JSON.stringify({ ...found, ...(a?.face && { scarf: a.scarf, glasses: a.glasses, lashes: a.lashes, build: a.build }) })));
      setTip(advice);
    } catch (err) { setProblem(PROBLEMS[err.code] || PROBLEMS.none); }
    setBusy('');
  };
  const choose = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) read(() => file);
  };
  const store = async (value, text, leave) => {
    setBusy('Saving');
    setProblem('');
    try {
      await cardsAPI.saveArt(value);
      toast.success(text);
      onSaved();
      leave();
    } catch (err) { setProblem(errorText(err, 'Your card could not be saved. Please try again.')); setBusy(''); }
  };
  const remove = async (leave) => {
    if (await confirm({ title: 'Remove your face?', body: 'Your card shows a plain shadow again. The drawn face is deleted from the ERP.', action: 'Remove', danger: true })) store(null, 'Your face was removed', leave);
  };
  return (
    <SidePanel
      title="The face on your card"
      onClose={busy ? () => {} : onClose}
      footer={(leave) => (
        <>
          {me.art && <button type="button" disabled={!!busy} onClick={() => remove(leave)} className="btn-quiet mr-auto text-bad">Remove</button>}
          <button type="button" disabled={!!busy} onClick={leave} className="btn-secondary">Cancel</button>
          <button type="button" disabled={!!busy || !shown} onClick={() => store(shown, 'Your card is ready', leave)} className="btn-primary">Use this card</button>
        </>
      )}
    >
      <div className="space-y-6">
        <div className="mx-auto max-w-[270px]"><MemberCard person={person} trying /></div>
        <div className="text-center"><Segmented label="Where the face comes from" value={from} onChange={setFrom} items={[['photo', 'From my photo'], ['ready', 'Ready faces']]} /></div>
        {from === 'photo' && (
          <div className={art?.face ? '' : 'rounded-xl border border-dashed border-line-2 px-5 py-6 text-center'}>
            <div className={`flex flex-wrap gap-2 ${art?.face ? '' : 'justify-center'}`}>
              <label className={`${art?.face ? 'btn-secondary' : 'btn-primary'} ${busy ? 'pointer-events-none opacity-60' : 'cursor-pointer'} focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand`}>
                <Camera size={17} strokeWidth={1.75} /> {art?.face ? 'Another photo' : 'Choose a photo'}
                <input type="file" accept="image/jpeg,image/png,image/webp" disabled={!!busy} onChange={choose} className="sr-only" />
              </label>
              {picture && !art?.face && <button type="button" disabled={!!busy} onClick={() => read(async () => (await fetch(picture)).blob())} className="btn-secondary">Use my profile picture</button>}
            </div>
            <p className="mt-3 text-[13px] text-ink-3">Look at the camera, with light from the front and some space above your hair.</p>
          </div>
        )}
        {busy && <p role="status" className="rounded-lg bg-info-tint px-3 py-2.5 font-medium text-info">{busy}</p>}
        {problem && <p role="alert" className="rounded-lg bg-bad-tint px-3 py-2.5 font-medium text-bad">{problem}</p>}
        {from === 'photo' && !busy && !problem && TIPS[tip] && <p className="rounded-lg bg-warn-tint px-3 py-2.5 text-warn">{TIPS[tip]}</p>}
        {from === 'ready' && (
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {READY.map((look, i) => (
              <li key={look}><button type="button" aria-label={`Ready face ${i + 1}`} aria-pressed={art?.look === look} onClick={() => setArt((a) => JSON.parse(JSON.stringify({ look, skin: a?.look ? a.skin : undefined, hairCol: a?.look ? a.hairCol : undefined, build: a?.build })))} className={`block w-full rounded-lg p-1 transition-colors hover:bg-canvas ${art?.look === look ? 'bg-brand-tint ring-2 ring-brand' : ''}`}><MemberCard person={{ ...me, art: { look } }} stage={1} plain /></button></li>
            ))}
          </ul>
        )}
        {shown && (
          <fieldset disabled={!!busy} className="space-y-5">
            {from === 'photo' && (
              <>
                <Choice label="Headscarf"><Segmented label="Headscarf" value={art.scarf ? 1 : 0} onChange={(v) => set({ scarf: v ? true : undefined })} items={[[0, 'No'], [1, 'Yes']]} /></Choice>
                {!art.scarf && <Choice label="Hair"><Segmented label="Hair" value={art.bald ? 1 : 0} onChange={(v) => set({ bald: v ? true : undefined })} items={[[0, 'As in the photo'], [1, 'No hair']]} /></Choice>}
                <Choice label="Beard"><Segmented label="Beard" value={art.beard || ''} onChange={(v) => set({ beard: v || undefined })} items={[['', 'None'], ['stubble', 'Short'], ['moustache', 'Moustache'], ['full', 'Full']]} /></Choice>
                <Choice label="Glasses"><Segmented label="Glasses" value={art.glasses || ''} onChange={(v) => set({ glasses: v || undefined })} items={[['', 'None'], ['square', 'Square'], ['round', 'Round']]} /></Choice>
                <Choice label="Eyelashes"><Segmented label="Eyelashes" value={art.lashes ? 1 : 0} onChange={(v) => set({ lashes: v ? true : undefined })} items={[[0, 'Plain'], [1, 'Long']]} /></Choice>
              </>
            )}
            <Swatches label="Hair colour" value={art.hairCol} items={HAIR} auto={from === 'photo' ? 'From the photo' : 'As drawn'} onChange={(hairCol) => set({ hairCol })} />
            <Swatches label="Skin colour" value={art.skin} items={SKIN.map((c, i) => [`Skin colour ${i + 1}`, c])} auto={from === 'photo' ? 'From the photo' : 'As drawn'} onChange={(skin) => set({ skin })} />
            <Choice label="Shoulders"><Segmented label="Shoulders" value={art.build || ''} onChange={(v) => set({ build: v || undefined })} items={[['slim', 'Slim'], ['', 'Medium'], ['broad', 'Broad']]} /></Choice>
          </fieldset>
        )}
        <p className="flex items-start gap-2 text-[13px] text-ink-3"><Lock size={15} strokeWidth={1.75} className="mt-0.5 shrink-0" /> Your photo is read on this device and is never sent. Only the drawn face is saved, so that your colleagues can see your card.</p>
      </div>
    </SidePanel>
  );
}
