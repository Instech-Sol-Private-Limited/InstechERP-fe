'use client';

import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { aiAPI } from '../../lib/api';
import { textToHtml } from '../../lib/ai';
import { useAi } from '../../hooks/useAi';
import AiHelp from '../ai/AiHelp';

const selected = (e) => { const { from, to, empty } = e.state.selection; return empty ? '' : e.state.doc.textBetween(from, to, '\n', '').trim(); };

// Help with a document. A selected part is rewritten; without one the AI writes at the cursor, or reads all of it for a check.
export default function DocumentAi({ editor, ready, id, pay }) {
  const ai = useAi();
  const [chosen, setChosen] = useState('');
  const asked = useRef(null); // the part the answer is about, because the cursor can move while they read it
  useEffect(() => {
    const e = ready;
    if (!e || e.isDestroyed || !ai?.document) return undefined;
    const look = () => setChosen(selected(e));
    look();
    e.on('selectionUpdate', look);
    return () => e.off('selectionUpdate', look);
  }, [ai, ready]);
  if (!ai?.document) return null;
  const use = (text, draft) => {
    const e = editor.current;
    const { doc, selection } = e.state;
    const part = draft.action !== 'write' && asked.current;
    if (part && (part.to > doc.content.size || doc.textBetween(part.from, part.to, '\n', '').trim() !== part.text)) {
      toast.error('The text has changed since. Select the part again.');
      return null;
    }
    const { from, to } = part || { from: selection.to, to: selection.to };
    const $from = doc.resolve(from);
    const $to = doc.resolve(to);
    // Inside one paragraph it stays one, so its style is kept.
    const inline = !text.includes('\n') && $from.sameParent($to) && $from.parent.content.size > 0;
    e.chain().focus().insertContentAt({ from, to }, inline ? { type: 'text', text, marks: $from.marksAcross($to)?.map((m) => m.toJSON()) } : textToHtml(text)).run();
    aiAPI.use(draft.id, { used: true }).catch(() => {});
    return () => editor.current?.commands.undo();
  };
  const take = (asking) => {
    if (asking) asked.current = { from: editor.current.state.selection.from, to: editor.current.state.selection.to, text: chosen };
    return chosen;
  };
  return (
    <div className="border-b border-line px-5 py-3">
      <AiHelp feature="document" document={id} text={take} chosen={chosen || null} checks={() => editor.current.getText({ blockSeparator: '\n' })} blocked={pay && !ai.salaries ? 'This document has a salary in it, so it is not sent to the AI. The Super Admin can allow that under Admin, AI use and settings.' : null} onUse={use} className="" />
    </div>
  );
}
