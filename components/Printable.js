'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

// Only what is inside this is printed; globals.css hides the rest of the page.
export default function Printable({ children }) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return ready ? createPortal(<div className="print-sheet">{children}</div>, document.body) : null;
}

// Browsers offer the page title as the name of the PDF.
export function printAs(name) {
  const title = document.title;
  document.title = name;
  window.print();
  document.title = title;
}
