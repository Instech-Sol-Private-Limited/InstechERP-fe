'use client';

import { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useEditorState } from '@tiptap/react';
import {
  AlignCenter, AlignJustify, AlignLeft, AlignRight, Baseline, Bold, Highlighter, Image as ImageIcon, Italic, Link as LinkIcon, List, ListOrdered, Minus, Redo2, SeparatorHorizontal, Strikethrough, Table as TableIcon, Trash2, Underline, Undo2,
} from 'lucide-react';
import { readPicture } from '../../lib/documents/read';
import { useConfirm } from '../Confirm';

const STYLES = [['0', 'Text'], ['1', 'Title'], ['2', 'Heading'], ['3', 'Small heading']];
const FONTS = ['Arial', 'Calibri', 'Cambria', 'Georgia', 'Tahoma', 'Times New Roman', 'Verdana'];
const SIZES = ['8', '9', '10', '11', '12', '14', '16', '18', '20', '24', '28', '36'];
const INKS = [['#15171B', 'Black'], ['#5F646D', 'Grey'], ['#0F6B47', 'Green'], ['#2F56A6', 'Blue'], ['#A9301F', 'Red'], ['#80500A', 'Brown']];
const MARKERS = [[null, 'None'], ['#FFF3B0', 'Yellow'], ['#CFEFDD', 'Green'], ['#D6E4FA', 'Blue'], ['#F8D5CF', 'Red']];
const SHADES = [[null, 'No colour'], ['#F1F4F3', 'Light grey'], ['#E6F4ED', 'Light green'], ['#E9EDF6', 'Light blue'], ['#FBF0DA', 'Light yellow']];

const keep = (e) => e.preventDefault(); // the text keeps the cursor
function Tool({ icon: Icon, label, on, ...props }) {
  return <button type="button" title={label} aria-label={label} aria-pressed={on === undefined ? undefined : !!on} onMouseDown={keep} className={`btn-icon h-10 w-10 shrink-0 sm:h-8 sm:w-8 ${on ? 'bg-brand-tint text-brand hover:bg-brand-tint hover:text-brand' : ''}`} {...props}><Icon size={16} strokeWidth={1.75} /></button>;
}
const Line = () => <span aria-hidden="true" className="mx-1 h-5 w-px shrink-0 bg-line-2" />;

function Colors({ icon: Icon, label, items, value, onPick }) {
  const [place, setPlace] = useState(null);
  return (
    <span className="shrink-0" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setPlace(null)} onKeyDown={(e) => { if (e.key === 'Escape') setPlace(null); }}>
      <button
        type="button" title={label} aria-label={label} aria-expanded={!!place} onMouseDown={keep}
        onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setPlace(place ? null : { left: Math.min(r.left, window.innerWidth - 250), top: r.bottom + 6 }); }}
        className="btn-icon relative h-10 w-10 sm:h-8 sm:w-8"
      >
        <Icon size={16} strokeWidth={1.75} /><span aria-hidden="true" className="absolute inset-x-2 bottom-1 h-[3px] rounded-sm" style={{ background: value || 'transparent' }} />
      </button>
      {place && (
        <span className="menu fixed flex gap-1 p-2" style={place}>
          {items.map(([color, name]) => <button key={name} type="button" title={name} aria-label={name} onMouseDown={keep} onClick={() => { onPick(color); setPlace(null); }} className="h-8 w-8 rounded-md border border-line-2 text-[11px] text-ink-3" style={{ background: color || '#fff' }}>{color ? '' : 'x'}</button>)}
        </span>
      )}
    </span>
  );
}

export default function Toolbar({ editor }) {
  const confirm = useConfirm();
  const picker = useRef(null);
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      style: String([1, 2, 3].find((level) => e.isActive('heading', { level })) || 0),
      font: (e.getAttributes('textStyle').fontFamily || 'Arial').split(',')[0].replace(/['"]/g, ''),
      size: String(parseFloat(e.getAttributes('textStyle').fontSize) || { 1: 20, 2: 14, 3: 11.5 }[[1, 2, 3].find((level) => e.isActive('heading', { level }))] || 11),
      color: e.getAttributes('textStyle').color || '#15171B', marker: e.getAttributes('highlight').color,
      bold: e.isActive('bold'), italic: e.isActive('italic'), underline: e.isActive('underline'), strike: e.isActive('strike'), link: e.isActive('link'),
      bullets: e.isActive('bulletList'), numbers: e.isActive('orderedList'), quote: e.isActive('blockquote'),
      align: ['center', 'right', 'justify'].find((a) => e.isActive({ textAlign: a })) || 'left',
      table: e.isActive('table'), plain: e.getAttributes('table').look === 'plain', image: e.isActive('image'), imageAttrs: e.getAttributes('image'),
      undo: e.can().undo(), redo: e.can().redo(),
    }),
  });
  const do_ = (work) => () => work(editor.chain().focus()).run();
  const addLink = async () => {
    if (s.link) return editor.chain().focus().extendMarkRange('link').unsetLink().run();
    const { from, to, empty } = editor.state.selection;
    const answer = await confirm({ title: 'Add a link', action: 'Add link', danger: false, input: { label: 'Web address or email', required: true } });
    if (!answer) return null;
    const href = /^(https?:\/\/|mailto:|tel:)/i.test(answer) ? answer : /^\S+@\S+$/.test(answer) ? `mailto:${answer}` : `https://${answer}`;
    // The dialog gives the focus back a moment after it closes.
    setTimeout(() => (empty ? editor.chain().focus().insertContentAt(from, { type: 'text', text: answer, marks: [{ type: 'link', attrs: { href } }] }) : editor.chain().focus().setTextSelection({ from, to }).setLink({ href })).run(), 0);
    return null;
  };
  const addPicture = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const { src, width } = await readPicture(file);
      editor.chain().focus().insertContent({ type: 'image', attrs: { src, width: Math.min(width, 320), align: 'left' } }).run();
    } catch (err) {
      toast.error(err.message);
    }
  };
  const small = 'input h-10 w-auto shrink-0 sm:h-8 text-[13px] sm:text-[13px] pr-8 pl-2.5';
  const word = 'btn-quiet h-10 shrink-0 px-2.5 text-[13px] sm:h-8';
  return (
    <div role="toolbar" aria-label="Formatting" className="border-b border-line bg-surface">
      <div className="flex items-center gap-0.5 overflow-x-auto px-3 py-1.5 [scrollbar-width:none] 2xl:justify-center">
        <Tool icon={Undo2} label="Undo" disabled={!s.undo} onClick={do_((c) => c.undo())} />
        <Tool icon={Redo2} label="Redo" disabled={!s.redo} onClick={do_((c) => c.redo())} />
        <Line />
        <select aria-label="Style" value={s.style} onChange={(e) => (e.target.value === '0' ? editor.chain().focus().setParagraph() : editor.chain().focus().setHeading({ level: Number(e.target.value) })).run()} className={small}>{STYLES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
        <select aria-label="Font" value={FONTS.includes(s.font) ? s.font : ''} onChange={(e) => editor.chain().focus().setFontFamily(e.target.value).run()} className={`${small} max-w-[132px]`}>{!FONTS.includes(s.font) && <option value="">{s.font}</option>}{FONTS.map((f) => <option key={f} value={f}>{f}</option>)}</select>
        <select aria-label="Size" value={s.size} onChange={(e) => editor.chain().focus().setFontSize(`${e.target.value}pt`).run()} className={small}>{!SIZES.includes(s.size) && <option value={s.size}>{s.size}</option>}{SIZES.map((f) => <option key={f} value={f}>{f}</option>)}</select>
        <Line />
        <Tool icon={Bold} label="Bold" on={s.bold} onClick={do_((c) => c.toggleBold())} />
        <Tool icon={Italic} label="Italic" on={s.italic} onClick={do_((c) => c.toggleItalic())} />
        <Tool icon={Underline} label="Underline" on={s.underline} onClick={do_((c) => c.toggleUnderline())} />
        <Tool icon={Strikethrough} label="Strike through" on={s.strike} onClick={do_((c) => c.toggleStrike())} />
        <Colors icon={Baseline} label="Text colour" items={INKS} value={s.color} onPick={(c) => editor.chain().focus().setColor(c).run()} />
        <Colors icon={Highlighter} label="Marker" items={MARKERS} value={s.marker} onPick={(c) => (c ? editor.chain().focus().setHighlight({ color: c }) : editor.chain().focus().unsetHighlight()).run()} />
        <Line />
        <Tool icon={AlignLeft} label="Left" on={s.align === 'left'} onClick={do_((c) => c.setTextAlign('left'))} />
        <Tool icon={AlignCenter} label="Centre" on={s.align === 'center'} onClick={do_((c) => c.setTextAlign('center'))} />
        <Tool icon={AlignRight} label="Right" on={s.align === 'right'} onClick={do_((c) => c.setTextAlign('right'))} />
        <Tool icon={AlignJustify} label="Both sides" on={s.align === 'justify'} onClick={do_((c) => c.setTextAlign('justify'))} />
        <Line />
        <Tool icon={List} label="List" on={s.bullets} onClick={do_((c) => c.toggleBulletList())} />
        <Tool icon={ListOrdered} label="Numbered list" on={s.numbers} onClick={do_((c) => c.toggleOrderedList())} />
        <Line />
        <Tool icon={LinkIcon} label={s.link ? 'Remove the link' : 'Link'} on={s.link} onClick={addLink} />
        <Tool icon={ImageIcon} label="Picture, such as a signature" onClick={() => picker.current.click()} />
        <Tool icon={TableIcon} label="Table" disabled={s.table} onClick={do_((c) => c.insertTable({ rows: 3, cols: 3, withHeaderRow: true }))} />
        <Tool icon={Minus} label="Line" onClick={do_((c) => c.setHorizontalRule())} />
        <Tool icon={SeparatorHorizontal} label="Start a new page (Ctrl Enter)" onClick={do_((c) => c.insertContent({ type: 'pageBreak' }))} />
        <input ref={picker} type="file" accept="image/*" className="hidden" onChange={addPicture} />
      </div>
      {s.table && (
        <div className="flex items-center gap-0.5 overflow-x-auto border-t border-line bg-canvas px-3 py-1 [scrollbar-width:none] 2xl:justify-center" aria-label="Table" role="group">
          <button type="button" onMouseDown={keep} onClick={do_((c) => c.addRowAfter())} className={word}>Add row</button>
          <button type="button" onMouseDown={keep} onClick={do_((c) => c.addColumnAfter())} className={word}>Add column</button>
          <button type="button" onMouseDown={keep} onClick={do_((c) => c.deleteRow())} className={word}>Delete row</button>
          <button type="button" onMouseDown={keep} onClick={do_((c) => c.deleteColumn())} className={word}>Delete column</button>
          <Line />
          <button type="button" onMouseDown={keep} onClick={do_((c) => c.mergeOrSplit())} className={word}>Merge or split cells</button>
          <button type="button" onMouseDown={keep} onClick={do_((c) => c.toggleHeaderRow())} className={word}>Heading row</button>
          <button type="button" onMouseDown={keep} onClick={do_((c) => c.updateAttributes('table', { look: s.plain ? 'lines' : 'plain' }))} className={word}>{s.plain ? 'Show lines' : 'Hide lines'}</button>
          <Colors icon={Highlighter} label="Colour of the cell" items={SHADES} onPick={(c) => editor.chain().focus().setCellAttribute('background', c).run()} />
          <Tool icon={Trash2} label="Delete the table" onClick={do_((c) => c.deleteTable())} />
        </div>
      )}
      {s.image && (
        <div className="flex items-center gap-0.5 overflow-x-auto border-t border-line bg-canvas px-3 py-1 2xl:justify-center" aria-label="Picture" role="group">
          {[['Small', 120], ['Medium', 240], ['Large', 420], ['Full width', 2000]].map(([name, width]) => <button key={name} type="button" onMouseDown={keep} onClick={do_((c) => c.updateAttributes('image', { width }))} className={word}>{name}</button>)}
          <Line />
          {[['left', AlignLeft, 'Left'], ['center', AlignCenter, 'Centre'], ['right', AlignRight, 'Right']].map(([align, icon, label]) => <Tool key={align} icon={icon} label={`Picture: ${label}`} on={s.imageAttrs.align === align} onClick={do_((c) => c.updateAttributes('image', { align }))} />)}
          <Tool icon={Trash2} label="Delete the picture" onClick={do_((c) => c.deleteSelection())} />
        </div>
      )}
    </div>
  );
}
