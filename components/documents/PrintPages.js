'use client';

import { useEffect, useMemo, useRef } from 'react';
import { splitPages } from '../../lib/documents/pages';
import { safeName } from '../../lib/documents/output';
import Printable, { printAs } from '../Printable';
import { PaperLook, htmlOf } from './Paper';

// Puts the document on separate sheets, opens the print window of the browser, and is gone again.
export default function PrintPages({ name, content, labels, paper, onDone }) {
  const pages = useMemo(() => splitPages(htmlOf(content, labels), paper), [content, labels, paper]);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    let current = true;
    (async () => {
      // Two frames for the sheets to be there, and every picture has to be read before it can be printed.
      await new Promise((resolve) => { requestAnimationFrame(() => requestAnimationFrame(resolve)); });
      const roots = [...document.querySelectorAll('.doc-sheet')];
      const pictures = roots.flatMap((r) => [...r.querySelectorAll('img'), ...[...r.querySelectorAll('*')].flatMap((el) => (el.shadowRoot ? [...el.shadowRoot.querySelectorAll('img')] : []))]);
      await Promise.all(pictures.map((img) => img.decode().catch(() => {})));
      if (!current) return;
      printAs(safeName(name));
      done.current();
    })();
    return () => { current = false; };
  }, [name]);
  const { width, height, margins: m } = paper;
  return (
    <Printable>
      <style>{`@media print { @page { size: ${width}mm ${height}mm; margin: 0; } }`}</style>
      <div className="doc-sheets">
        {pages.map((html, i) => (
          // eslint-disable-next-line react/no-array-index-key
          <div key={i} className="doc-sheet" style={{ width: `${width}mm`, height: `${height - 0.1}mm` }}>
            <PaperLook paper={paper} page={i} />
            <div className="doc-text absolute" style={{ left: `${m.left}mm`, right: `${m.right}mm`, top: `${m.top}mm` }} dangerouslySetInnerHTML={{ __html: html }} />
          </div>
        ))}
      </div>
    </Printable>
  );
}
