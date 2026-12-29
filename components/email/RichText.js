'use client';

import { useEffect, useRef, useState } from 'react';
import { Bold, Italic, Link as LinkIcon, List, ListOrdered } from 'lucide-react';
import { cleanWriting } from '../../lib/mail';
import { useConfirm } from '../Confirm';

const BUTTONS = [['bold', 'Bold', Bold], ['italic', 'Italic', Italic], ['insertUnorderedList', 'List', List], ['insertOrderedList', 'Numbered list', ListOrdered]];

// Writes simple formatted text. `value` is only read when `version` changes, so typing never moves the cursor.
export default function RichText({ value, version = 0, onChange, label, fields, autoFocus, className = 'min-h-[220px]' }) {
  const ref = useRef(null);
  const range = useRef(null);
  const confirm = useConfirm();
  const [on, setOn] = useState({});

  useEffect(() => {
    ref.current.innerHTML = cleanWriting(value);
    range.current = null;
  }, [version]); // eslint-disable-line react-hooks/exhaustive-deps

  // The buttons and the field list take the focus away, so the place of the cursor is remembered.
  useEffect(() => {
    document.execCommand('defaultParagraphSeparator', false, 'p');
    const remember = () => {
      if (document.activeElement !== ref.current) return;
      const selection = document.getSelection();
      if (!selection.rangeCount || !ref.current?.contains(selection.anchorNode)) return;
      range.current = selection.getRangeAt(0).cloneRange();
      setOn(Object.fromEntries(BUTTONS.map(([command]) => [command, document.queryCommandState(command)])));
    };
    document.addEventListener('selectionchange', remember);
    return () => document.removeEventListener('selectionchange', remember);
  }, []);

  const changed = () => onChange(cleanWriting(ref.current.innerHTML));
  const run = (command, argument) => {
    ref.current.focus();
    const selection = document.getSelection();
    if (!range.current) {
      // Nobody has clicked in the text yet, so it goes at the end.
      range.current = document.createRange();
      range.current.selectNodeContents(ref.current.lastElementChild || ref.current);
      range.current.collapse(false);
    }
    selection.removeAllRanges();
    selection.addRange(range.current);
    document.execCommand(command, false, argument);
    changed();
  };
  const addLink = async () => {
    const text = document.getSelection().toString();
    const answer = await confirm({ title: 'Add a link', action: 'Add link', danger: false, input: { label: 'Web address', required: true } });
    if (!answer) return;
    const href = /^(https?:|mailto:)/i.test(answer) ? answer : `https://${answer}`;
    // The dialog gives the focus back a moment after it closes.
    setTimeout(() => {
      if (text) return run('createLink', href);
      const a = document.createElement('a');
      a.href = href;
      a.textContent = answer;
      return run('insertHTML', a.outerHTML);
    }, 0);
  };
  const paste = (e) => {
    e.preventDefault();
    document.execCommand('insertText', false, e.clipboardData.getData('text/plain'));
  };

  return (
    <div className="overflow-hidden rounded-lg border border-line-2 bg-surface transition-colors focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/20">
      <div className="flex flex-wrap items-center gap-1 border-b border-line px-1.5 py-1">
        {BUTTONS.map(([command, name, Icon]) => (
          <button key={command} type="button" title={name} aria-label={name} aria-pressed={!!on[command]} onMouseDown={(e) => e.preventDefault()} onClick={() => run(command)} className={`btn-icon h-8 w-8 ${on[command] ? 'bg-ink/5 text-ink' : ''}`}><Icon size={16} strokeWidth={1.5} /></button>
        ))}
        <button type="button" title="Link" aria-label="Link" onMouseDown={(e) => e.preventDefault()} onClick={addLink} className="btn-icon h-8 w-8"><LinkIcon size={16} strokeWidth={1.5} /></button>
        {fields?.length > 0 && (
          <select aria-label="Add a field" value="" onChange={(e) => run('insertText', `{{${e.target.value}}}`)} className="input ml-auto h-8 w-auto max-w-[180px] text-[13px]">
            <option value="">Add a field</option>
            {fields.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
          </select>
        )}
      </div>
      <div ref={ref} contentEditable suppressContentEditableWarning role="textbox" aria-multiline="true" aria-label={label} data-autofocus={autoFocus || undefined} onInput={changed} onPaste={paste} className={`mail-text overflow-y-auto px-3 py-2.5 focus:outline-none ${className}`} />
    </div>
  );
}
