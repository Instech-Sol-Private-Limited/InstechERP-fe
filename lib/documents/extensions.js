import { Extension, Node, mergeAttributes } from '@tiptap/core';
import { Plugin, PluginKey, TextSelection } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import StarterKit from '@tiptap/starter-kit';
import { Table, TableCell, TableHeader, TableRow, TableView } from '@tiptap/extension-table';
import { Color, FontFamily, FontSize, TextStyle } from '@tiptap/extension-text-style';
import TextAlign from '@tiptap/extension-text-align';
import Highlight from '@tiptap/extension-highlight';
import Image from '@tiptap/extension-image';
import { MM, findBreaks, roomOf } from './pages';

// ── What is only in our documents. The backend keeps the same list (utils/documents/content.js). ─────────────

const keyAttr = { key: { default: '', parseHTML: (el) => el.getAttribute('data-key'), renderHTML: (a) => ({ 'data-key': a.key }) } };

// A detail that is filled in when somebody makes a document, such as the joining date.
const Field = Node.create({
  name: 'field',
  group: 'inline',
  inline: true,
  atom: true,
  marks: '_',
  addOptions: () => ({ labels: {} }),
  addAttributes: () => keyAttr,
  parseHTML: () => [{ tag: 'span[data-key]' }],
  renderHTML({ node, HTMLAttributes }) {
    return ['span', mergeAttributes({ class: 'doc-field' }, HTMLAttributes), this.options.labels[node.attrs.key] || node.attrs.key];
  },
  renderText({ node }) {
    return `[${this.options.labels[node.attrs.key] || node.attrs.key}]`;
  },
});
const FieldBlock = Node.create({
  name: 'fieldBlock',
  group: 'block',
  atom: true,
  addOptions: () => ({ labels: {} }),
  addAttributes: () => keyAttr,
  parseHTML: () => [{ tag: 'div[data-key]' }],
  renderHTML({ node, HTMLAttributes }) {
    return ['div', mergeAttributes({ class: 'doc-field-block' }, HTMLAttributes), this.options.labels[node.attrs.key] || node.attrs.key];
  },
});
const PageBreak = Node.create({
  name: 'pageBreak',
  group: 'block',
  atom: true,
  parseHTML: () => [{ tag: 'div.doc-break' }],
  renderHTML: () => ['div', { class: 'doc-break' }],
  addKeyboardShortcuts() {
    return { 'Mod-Enter': () => this.editor.chain().focus().insertContent({ type: 'pageBreak' }).run() };
  },
});

// Column widths are kept in pixels, but the text can be narrower than those on another letterhead or a phone.
// Shown as shares of the whole, a table always fits.
export function fitColumns(table) {
  const cols = [...table.querySelectorAll(':scope > colgroup > col')];
  const widths = cols.map((c) => (c.style.width.endsWith('px') ? parseFloat(c.style.width) : 0));
  if (!widths.length || widths.includes(0)) return;
  const all = widths.reduce((a, b) => a + b, 0);
  cols.forEach((c, i) => { c.style.width = `${((widths[i] / all) * 100).toFixed(3)}%`; });
}
class FittedTable extends TableView {
  constructor(...args) {
    super(...args);
    fitColumns(this.table);
  }

  update(node) {
    // Pixels first, because only then every column is counted again.
    const same = super.update(node);
    if (same) {
      const first = node.firstChild;
      const widths = [];
      first?.forEach((cell) => { for (let i = 0; i < cell.attrs.colspan; i += 1) widths.push(cell.attrs.colwidth?.[i] || 0); });
      if (!widths.includes(0)) [...this.colgroup.children].forEach((c, i) => { c.style.width = `${widths[i]}px`; });
      fitColumns(this.table);
    }
    return same;
  }
}
const DocTable = Table.extend({
  addAttributes() {
    return { ...this.parent?.(), look: { default: 'lines', parseHTML: (el) => (el.getAttribute('data-look') === 'plain' ? 'plain' : 'lines'), renderHTML: (a) => ({ 'data-look': a.look }) } };
  },
});
// The frame around a table in the editor does not know about our own setting, so the row above it is told with a decoration.
const TableLook = Extension.create({
  name: 'tableLook',
  addProseMirrorPlugins: () => [new Plugin({
    props: {
      decorations(state) {
        const list = [];
        state.doc.descendants((node, pos) => {
          if (node.type.name === 'table' && node.attrs.look === 'plain') list.push(Decoration.node(pos, pos + node.nodeSize, { class: 'doc-plain' }));
          return node.type.name !== 'paragraph';
        });
        return DecorationSet.create(state.doc, list);
      },
    },
  })],
});
const shade = { background: { default: null, parseHTML: (el) => el.style.backgroundColor || null, renderHTML: (a) => (a.background ? { style: `background-color:${a.background}` } : {}) } };
const Cell = TableCell.extend({ addAttributes() { return { ...this.parent?.(), ...shade }; } });
const HeadCell = TableHeader.extend({ addAttributes() { return { ...this.parent?.(), ...shade }; } });

const Picture = Image.extend({
  addAttributes() {
    return {
      src: { default: null },
      alt: { default: null },
      width: { default: null, parseHTML: (el) => Number(el.getAttribute('width')) || null, renderHTML: (a) => (a.width ? { width: a.width } : {}) },
      align: { default: 'left', parseHTML: (el) => el.getAttribute('data-align') || 'left', renderHTML: (a) => ({ 'data-align': a.align }) },
    };
  },
}).configure({ allowBase64: true });

// ── Blanks: [what still has to be written] ───────────────────────────────────
const BLANK = /\[[^[\]\n]{1,200}\]/g;
export function blanksIn(doc, withFields = true) {
  const found = [];
  doc.descendants((node, pos) => {
    if (withFields && ['field', 'fieldBlock'].includes(node.type.name)) found.push({ from: pos, to: pos + node.nodeSize, field: true });
    if (!node.isTextblock) return true;
    // Bold and other styles divide the text, so it is searched as a whole.
    const text = node.textBetween(0, node.content.size, '\n', '\ufffc');
    for (const m of text.matchAll(BLANK)) found.push({ from: pos + 1 + m.index, to: pos + 1 + m.index + m[0].length });
    return true;
  });
  return found.sort((a, b) => a.from - b.from);
}
const Blanks = Extension.create({
  name: 'blanks',
  addProseMirrorPlugins: () => [new Plugin({
    state: {
      init: (_, { doc }) => blanksIn(doc, false),
      apply: (tr, old) => (tr.docChanged ? blanksIn(tr.doc, false) : old),
    },
    props: {
      decorations(state) {
        return DecorationSet.create(state.doc, this.getState(state).map((b) => Decoration.inline(b.from, b.to, { class: 'doc-blank' })));
      },
      // One click chooses the whole blank, so typing takes its place.
      handleClick(view, pos) {
        const blank = view.editable && this.getState(view.state).find((b) => pos > b.from && pos < b.to);
        if (!blank) return false;
        view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, blank.from, blank.to)));
        return true;
      },
    },
  })],
});

// ── Pages while writing ──────────────────────────────────────────────────────
export const PAGE_GAP = 24; // px between two sheets
const pagesKey = new PluginKey('pages');
// The pieces of the document in the same order as piecesOf() finds them on the page.
const positions = (doc) => {
  const list = [];
  doc.forEach((node, at) => {
    if (['bulletList', 'orderedList', 'table'].includes(node.type.name)) node.forEach((_, inner) => list.push({ pos: at + 1 + inner, row: node.type.name === 'table' }));
    else list.push({ pos: at, row: false });
  });
  return list;
};
const gap = (height, row) => () => {
  const space = document.createElement(row ? 'tr' : 'div');
  space.className = 'doc-gap';
  space.contentEditable = 'false';
  space.setAttribute('aria-hidden', 'true');
  if (row) space.innerHTML = `<td colspan="100" style="height:${height}px"></td>`;
  else space.style.height = `${height}px`;
  return space;
};
// `getPaper` gives the sheet, or null to show the text without pages. `onPages` hears how many there are.
const Pages = Extension.create({
  name: 'pages',
  addOptions: () => ({ getPaper: () => null, onPages: () => {} }),
  addCommands: () => ({ measurePages: () => ({ tr, dispatch }) => { dispatch?.(tr.setMeta(pagesKey, { again: true })); return true; } }),
  addProseMirrorPlugins() {
    const { getPaper, onPages } = this.options;
    return [new Plugin({
      key: pagesKey,
      state: {
        init: () => ({ set: DecorationSet.empty, sign: '' }),
        apply(tr, old) {
          const next = tr.getMeta(pagesKey);
          if (next?.set) return next;
          return tr.docChanged ? { ...old, set: old.set.map(tr.mapping, tr.doc) } : old;
        },
      },
      props: { decorations: (state) => pagesKey.getState(state).set },
      view(view) {
        let frame = 0;
        const measure = () => {
          frame = 0;
          if (view.isDestroyed) return;
          const paper = getPaper();
          let sign = '';
          let list = [];
          let count = 1;
          if (paper) {
            const { breaks, pages } = findBreaks(view.dom, roomOf(paper));
            const between = (paper.margins.top + paper.margins.bottom) * MM + PAGE_GAP;
            const at = positions(view.state.doc);
            count = pages;
            list = breaks.filter((b) => at[b.index]).map((b) => ({ ...at[b.index], height: Math.round((b.rest + between) * 10) / 10 }));
            sign = list.map((b) => `${b.pos}:${b.height}`).join();
          }
          onPages(count);
          const now = pagesKey.getState(view.state);
          const there = now.set.find().map((d) => `${d.from}:${d.spec.height}`).join();
          if (sign === there) return;
          const set = DecorationSet.create(view.state.doc, list.map((b) => Decoration.widget(b.pos, gap(b.height, b.row), { side: -1, height: b.height, key: `${b.height}-${b.row}`, ignoreSelection: true })));
          view.dispatch(view.state.tr.setMeta(pagesKey, { set, sign }).setMeta('addToHistory', false));
        };
        const later = () => { if (!frame) frame = requestAnimationFrame(measure); };
        const watch = new ResizeObserver(later);
        watch.observe(view.dom);
        later();
        return {
          update: later,
          destroy() {
            watch.disconnect();
            cancelAnimationFrame(frame);
          },
        };
      },
    })];
  },
});

const base = (labels) => [
  StarterKit.configure({ heading: { levels: [1, 2, 3] }, code: false, codeBlock: false, trailingNode: false, link: { openOnClick: false, autolink: true, defaultProtocol: 'https', protocols: ['mailto', 'tel'] }, dropcursor: { color: '#1FA97A', width: 2 } }),
  TextStyle, Color, FontFamily, FontSize,
  Highlight.configure({ multicolor: true }),
  TextAlign.configure({ types: ['heading', 'paragraph'] }),
  DocTable.configure({ resizable: true, View: FittedTable, cellMinWidth: 40 }), TableRow, Cell, HeadCell,
  Picture, PageBreak, Field.configure({ labels }), FieldBlock.configure({ labels }),
];
// To show or read a text, without the editor.
export const textExtensions = (labels = {}) => base(labels);
export const editorExtensions = ({ labels, getPaper, onPages }) => [...base(labels), TableLook, Blanks, Pages.configure({ getPaper, onPages })];
