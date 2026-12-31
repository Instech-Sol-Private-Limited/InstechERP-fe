'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import DOMPurify from 'dompurify';
import { getSchema } from '@tiptap/core';
import { DOMSerializer, Node } from '@tiptap/pm/model';
import { fitColumns, textExtensions } from '../../lib/documents/extensions';
import { BLANK_PAPER, MM } from '../../lib/documents/pages';

// The header and footer of a Word file. It is somebody's upload, so it is cleaned, may load nothing from elsewhere,
// and is closed off from the styles of the ERP.
const cleanLook = (html) =>
  DOMPurify.sanitize(html, { FORCE_BODY: true, ADD_TAGS: ['style'], FORBID_TAGS: ['a', 'form', 'input', 'iframe', 'object', 'embed', 'video', 'audio'], ALLOWED_URI_REGEXP: /^data:image\//i })
    .replace(/@import[^;]*;?/gi, '')
    .replace(/url\((?!\s*['"]?data:)[^)]*\)/gi, 'none');

export const lookHtml = (html, width, height) => `${cleanLook(html)}<style>section.docx{box-sizing:border-box!important;width:${width}mm!important;height:${height}mm!important;min-height:0!important;margin:0!important;box-shadow:none!important;background:none!important}</style>`;

function WordLook({ html, width, height }) {
  const ref = useRef(null);
  useEffect(() => {
    const root = ref.current.shadowRoot || ref.current.attachShadow({ mode: 'open' });
    root.innerHTML = `${lookHtml(html, width, height)}<style>:host{all:initial;display:block}</style>`;
  }, [html, width, height]);
  return <div ref={ref} />;
}

// What is printed on the paper before anybody writes on it. `page` counts from 0.
export function PaperLook({ paper, page = 0 }) {
  const look = paper?.first && ((page > 0 && paper.next) || paper.first);
  if (!look) return null;
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 select-none overflow-hidden">
      {paper.kind === 'pdf' ? <img src={look} alt="" className="block h-full w-full" /> : <WordLook html={look} width={paper.width} height={paper.height} />}{/* eslint-disable-line @next/next/no-img-element */}
    </div>
  );
}

const schemas = new WeakMap();
const schemaFor = (labels) => {
  if (!schemas.has(labels)) schemas.set(labels, getSchema(textExtensions(labels)));
  return schemas.get(labels);
};
const NONE = {};
// The HTML of a stored text. It goes through the schema of the editor, so nothing else can be in it.
export function htmlOf(content, labels = NONE) {
  const schema = schemaFor(labels);
  const box = document.createElement('div');
  box.appendChild(DOMSerializer.fromSchema(schema).serializeFragment(Node.fromJSON(schema, content).content));
  box.querySelectorAll('table').forEach(fitColumns);
  return box.innerHTML;
}

// The first page, small. It fills the width it is given.
export function SheetPicture({ content, labels, paper = BLANK_PAPER, className = '' }) {
  const ref = useRef(null);
  const [scale, setScale] = useState(0);
  const html = useMemo(() => {
    if (!content || typeof document === 'undefined') return '';
    try {
      return htmlOf(content, labels);
    } catch {
      return '';
    }
  }, [content, labels]);
  const width = paper.width * MM;
  useEffect(() => {
    const watch = new ResizeObserver(([entry]) => setScale(entry.contentRect.width / width));
    watch.observe(ref.current);
    return () => watch.disconnect();
  }, [width]);
  const { top, right, bottom, left } = paper.margins;
  return (
    <div ref={ref} aria-hidden="true" className={`relative overflow-hidden bg-white ${className}`} style={{ aspectRatio: `${paper.width} / ${paper.height}` }}>
      <div className="absolute left-0 top-0 origin-top-left" style={{ width, height: paper.height * MM, transform: `scale(${scale})`, visibility: scale ? 'visible' : 'hidden' }}>
        <PaperLook paper={paper} />
        <div className="doc-text pointer-events-none absolute overflow-hidden" style={{ inset: `${top}mm ${right}mm ${bottom}mm ${left}mm` }} dangerouslySetInnerHTML={{ __html: html }} />
      </div>
    </div>
  );
}
