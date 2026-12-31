'use client';

import { useEffect, useRef, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import { PAGE_GAP, editorExtensions } from '../../lib/documents/extensions';
import { MM } from '../../lib/documents/pages';
import { PaperLook } from './Paper';
import Toolbar from './Toolbar';

// The sheets with the text on them. On a narrow screen the text is shown without pages, so it stays readable.
export default function Writer({ content, labels, paper, editable = true, filling = false, onReady, onChange, side }) {
  const area = useRef(null);
  const [wide, setWide] = useState(true);
  const [pages, setPages] = useState(1);
  const sheet = useRef(null);
  const changed = useRef(onChange);
  changed.current = onChange;
  sheet.current = wide ? paper : null;

  const editor = useEditor({
    immediatelyRender: false,
    extensions: editorExtensions({ labels, getPaper: () => sheet.current, onPages: setPages }),
    content,
    editable,
    editorProps: { attributes: { class: `doc-text doc-edit ${filling ? 'filling' : ''}`, 'aria-label': 'Text of the document', spellcheck: 'true' } },
    onUpdate: ({ editor: e, transaction }) => { if (transaction.docChanged) changed.current?.(e); },
  }, [labels]);

  useEffect(() => { if (editor) onReady?.(editor); }, [editor]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { editor?.setEditable(editable, false); }, [editor, editable]);
  useEffect(() => { editor?.commands.measurePages(); }, [editor, paper, wide]);
  useEffect(() => {
    const watch = new ResizeObserver(([entry]) => setWide(entry.contentRect.width >= paper.width * MM));
    watch.observe(area.current);
    return () => watch.disconnect();
  }, [paper.width]);

  // A click below the text puts the cursor at the end, also when the text ends with a table.
  const toEnd = (e) => {
    if (!editable || !editor || e.target.closest('.doc-edit')) return;
    const last = editor.state.doc.lastChild;
    const chain = editor.chain();
    if (last && last.type.name !== 'paragraph') chain.insertContentAt(editor.state.doc.content.size, { type: 'paragraph' });
    chain.focus('end').run();
  };

  const { top, right, bottom, left } = paper.margins;
  const pitch = paper.height * MM + PAGE_GAP;
  return (
    <>
      {editable && editor && <div className="sticky top-16 z-20 -mx-5 md:-mx-8"><Toolbar editor={editor} /></div>}
      <div className="-mx-5 flex flex-col bg-[#E3E8E5] md:-mx-8 xl:flex-row xl:items-start">
        <div ref={area} className="min-w-0 flex-1 xl:order-1" onMouseUp={toEnd}>
          {wide ? (
            <div className="relative mx-auto my-6" style={{ width: `${paper.width}mm`, height: pages * pitch - PAGE_GAP }}>
              {Array.from({ length: pages }, (_, i) => (
                <div key={i} className="absolute inset-x-0 bg-white shadow-[0_1px_4px_rgba(11,26,20,.18)]" style={{ top: i * pitch, height: `${paper.height}mm` }}>
                  <PaperLook paper={paper} page={i} />
                  <span className="absolute -bottom-0 right-full mr-3 whitespace-nowrap text-[12px] text-ink-3 max-2xl:hidden">{i + 1} of {pages}</span>
                </div>
              ))}
              <div className="absolute" style={{ top: `${top}mm`, left: `${left}mm`, right: `${right}mm`, minHeight: `${paper.height - top - bottom}mm` }}><EditorContent editor={editor} /></div>
            </div>
          ) : (
            <div className="doc-narrow m-3 min-h-[50vh] rounded-lg bg-white p-4 shadow-card sm:p-8"><EditorContent editor={editor} /></div>
          )}
        </div>
        {side && <aside className="w-full shrink-0 bg-surface max-xl:border-b max-xl:border-line xl:sticky xl:top-[108px] xl:order-2 xl:max-h-[calc(100vh-108px)] xl:min-h-[calc(100vh-108px)] xl:w-[300px] xl:overflow-y-auto xl:border-l xl:border-line">{side}</aside>}
      </div>
    </>
  );
}
